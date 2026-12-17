module Host
open FStarC.Effect
open Text
open Runtime
open FStarC.Json
module L = FStar.List.Tot
module M = FStarC.List
module U = FStarC.Util
module P = FStarC.Filepath
module S = FStar.String

let env key = expect ("Missing environment variable " ^ key) (U.expand_environment_variable key)
let setting key fallback = or_else fallback (U.expand_environment_variable key)
let first (#a:Type0) (xs:list a) : ML a =
  match xs with | h::_ -> h | _ -> failwith "Empty sequence"
let last (#a:Type0) (xs:list a) : ML a = first (L.rev xs)
let rec lookup (#a:Type0) (k:string) (pairs:list (string & a)) : Tot (option a) =
  match pairs with | [] -> None | (n,v)::t -> if k=n then Some v else lookup k t
let find (#a:Type0) (k:string) (pairs:list (string & a)) : ML a =
  expect ("Missing " ^ k) (lookup k pairs)
let rec enumerate (#a:Type0) (i:nat) (xs:list a) : Tot (list (nat & a)) (decreases xs) =
  match xs with | [] -> [] | x::tail -> (i,x)::enumerate (i+1) tail
let words s = L.filter nonempty (S.split [' ';'\t';'\r';'\n'] s)
let split p s = expect ("Expected " ^ p ^ " in " ^ take 200 s) (split_once p s)
let rec replace (p by_ s:string) : ML string =
  match split_once p s with | None -> s | Some (a,b) -> a ^ by_ ^ replace p by_ b
let quoted s = encode (JsonStr s)
let literal xs = "[" ^ join "; " xs ^ "]"
let strings xs = literal (L.map quoted xs)
let run (prog:string) (args:list string) (seconds:pos) : ML unit =
  let rc = OperatingSystem.spawn "." [] (prog::args) seconds in
  demand (rc=0) (prog ^ " failed with exit " ^ show rc)
let output prog args = OperatingSystem.output prog args
let detached (prog:string) (args:list string) =
  U.create_process prog (prog::args)
let stop (pid:int) : ML unit =
  (try run "kill" [show pid] 5 with | _ -> ());
  let _ = U.waitpid pid in ()
let finally_do (#a:Type0) (body:unit -> ML a) (cleanup:unit -> ML unit) : ML a =
  let r = try body () with | e -> cleanup (); raise e in
  cleanup (); r
let rec await (reason:string) (n:int) (ready:unit -> ML bool) : ML unit =
  if ready () then ()
  else if n<=0 then failwith ("Timed out: " ^ reason)
  else (U.sleep 40; await reason (n-1) ready)
let mkdir p = run "mkdir" ["-p";p] 10
let atomic path contents =
  let tmp = path ^ ".tmp" in
  write tmp contents; run "mv" [tmp;path] 10
let rec padded (s:string) : ML string =
  if S.length s % 4 = 0 then s else padded (s ^ "=")
let b64 s = padded (U.base64_encode s)
let un64 s =
  let data = U.base64_decode (fst (or_else (s,"") (split_once "=" s))) in
  demand (b64 data=s) "Invalid Base64"; data
let bool_field j k =
  match field j k with | JsonBool v -> v | _ -> failwith ("Expected boolean " ^ k)
