module Fixture
open FStarC.Effect
open FStarC.Json
open FStar.List.Tot
open Text
open Runtime
open Host
module U = FStarC.Util
module P = FStarC.Filepath
module M = FStarC.List

// The socket forwarder starts one copy of the same F* executable per connection.
// Each reception has its own directory. The controller releases that exchange by ID.
let root () = env "POCKET_FIXTURE"
let file name = path (root ()) name
let fresh prefix =
  let d = output "mktemp" ["-d";prefix ^ ".XXXXXXXX"] in
  demand (starts prefix d && P.is_directory d) "Cannot create capture directory"; d
let take_file p n =
  await p n (fun () -> P.file_exists p);
  let s = read p in U.delete_file p; s
let driver_command op value =
  atomic (file "command") (encode (JsonAssoc ["op",JsonStr op;"value",JsonStr value]))
let driver_response n = parse (take_file (file "observation") n)
let driver op value = driver_command op value; driver_response 1000

let rec headers (r:U.stream_reader) (acc:list (string & string)) : ML (list (string & string)) =
  let h = trim (expect "Truncated headers" (U.read_line r)) in
  if h="" then acc else
  let k,v = split ":" h in headers r ((FStarC.String.lowercase k, trim v)::acc)

let rec bytes (r:U.stream_reader) (n:nat) : ML string =
  if n=0 then "" else
  let s = expect "Truncated HTTP body" (U.nread r n) in
  let len = FStarC.SmallInt.to_int (FStarC.String.byte_length s) in
  if len<=0 || len>n then failwith "Invalid body size" else s ^ bytes r (n-len)

let reply status mime body =
  FStarC.Format.print_string ("HTTP/1.1 " ^ status ^ "\r\nContent-Type: " ^ mime ^
    "\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Length: " ^
    show (FStarC.SmallInt.to_int (FStarC.String.byte_length body)) ^ "\r\n\r\n" ^ body)

let respond answer =
  let status,body = match answer with
    | "ok" -> "200 OK","{\"accepted\":true}"
    | "fail" -> "503 Service Unavailable","{}"
    | "reject" -> "422 Unprocessable Entity","{}"
    | "broken" -> "200 OK","{"
    | "wrong" -> "200 OK","{\"ok\":true}"
    | _ -> failwith "Unexpected reply" in
  reply status "application/json" body

let handle () : ML unit =
  let r = U.open_stdin () in
  let line = expect "No request" (U.read_line r) in
  let meth,url = match words line with | m::p::_ -> m,p | _ -> failwith "Malformed HTTP command" in
  let hs = headers r [] in
  let header k = or_else "" (lookup k hs) in
  let n = natural (or_else "0" (lookup "content-length" hs)) in
  demand (n<=1048576 && header "transfer-encoding"="") "Unsupported body framing";
  let body = bytes r n in
  match meth,url with
  | "GET","/ready" -> reply "200 OK" "text/plain" (base (root ()))
  | "GET","/" -> reply "200 OK" "text/html" (read "targets/react/build/web/index.html")
  | "GET","/app.js" -> reply "200 OK" "text/javascript" (read "targets/react/build/web/app.js")
  | "GET","/style.css" -> reply "200 OK" "text/css" (read "targets/react/build/web/style.css")
  | "POST","/driver" ->
    atomic (file "observation") body;
    reply "200 OK" "application/json" (take_file (file "command") 1200)
  | _ ->
    let folder = fresh (file "exchange") in
    let mime = trim (first (FStar.String.split [';'] (header "content-type") @ [""])) in
    let j = JsonAssoc ["method",JsonStr meth;"path",JsonStr url;"mime",JsonStr (FStarC.String.lowercase mime);
                       "key",JsonStr (header "idempotency-key");"body",JsonStr (b64 body)] in
    atomic (path folder "received") (encode j);
    if setting "POCKET_DEMO" "0"="1" then respond "ok"
    else respond (trim (take_file (path folder "reply") 1150))

let incoming () =
  let dir = root () in
  M.filter_map (fun name ->
    let d = path dir name in
    if starts "exchange." name && P.file_exists (path d "received") && not (P.file_exists (path d "sampled"))
    then Some d else None) (OperatingSystem.names dir)

let collect () =
  M.map (fun d ->
    let record = parse (read (path d "received")) in
    write (path d "sampled") "";
    d,record) (incoming ())

let release d answer =
  let key = match answer with
    | LivePlan.Ok -> "ok" | LivePlan.Unavailable -> "fail" | LivePlan.Reject -> "reject"
    | LivePlan.Broken -> "broken" | LivePlan.WrongShape -> "wrong" in
  atomic (path d "reply") key

let serve (#a:Type0) (demo:bool) (body:unit -> ML a) : ML a =
  let d = fresh ".cache/fixture" in
  U.putenv "POCKET_FIXTURE" d;
  U.putenv "POCKET_DEMO" (if demo then "1" else "0");
  let listen port =
    let addr = "TCP4-LISTEN:" ^ port ^ ",bind=127.0.0.1,reuseaddr,fork" in
    let pid = detached "socat" ["-T";"60";addr;"EXEC:" ^ U.exec_name ^ " http"] in
    try (
      await ("listener " ^ port) 60 (fun () ->
        output "curl" ["-s";"--noproxy";"*";"--max-time";"2";"http://127.0.0.1:" ^ port ^ "/ready"] = base d);
      pid)
    with | e -> stop pid; raise e in
  let app = listen "18761" in
  finally_do (fun () ->
    if demo then body () else
    let probe = listen "18762" in finally_do body (fun () -> stop probe)) (fun () -> stop app)
