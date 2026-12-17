module Evidence
open FStarC.Effect
open FStarC.Json
open Runtime
open Host
open LiveJudge
open Text
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util

let scalar (n:int) : ML Domain.scalar =
  if n>=0 && n<=1114111 && (n<55296 || n>57343) then n else failwith "Invalid Unicode scalar"
let spelling (s:string) : ML Domain.text = M.map (fun c -> scalar (code c)) (chars_of s)
let string_of_text (s:Domain.text) = pack (L.map FStar.Char.char_of_int s)

let notice s =
  if starts "Confirmed: " s then Success (spelling (drop 11 s)) else
  match s with
  | "" -> Idle | "Pending" -> Waiting | "Validation error" -> Rejected
  | "Submission failed" -> Failed | _ -> Unknown

let call_of j : ML call =
  {raw=spelling (label j "raw");returned=spelling (label j "text");
   repeated=spelling (label j "second");allowed=bool_field j "eligible"}

let body_of b =
  try Submission.Decoded (spelling (label (parse (un64 b)) "text"))
  with | _ -> Submission.Malformed

let samples rows : ML (list sample) =
  let keys = mk_ref [("",0)] in
  let identity key =
    let old = U.read keys in
    match lookup key old with
    | Some i -> i
    | None -> let i = L.length old in U.write keys ((key,i)::old); i in
  let receive j : ML request =
    {verb=label j "method";path=label j "path";mime=label j "mime";
     replay_id=identity (label j "key");body=body_of (label j "body")} in
  M.map (fun j ->
    let v = field j "view" in
    {instruction=M.map (fun x -> scalar (num x)) (array j "command");
     draft=spelling (label v "draft"); submit=bool_field v "submit";
     retry=bool_field v "retry"; status=notice (label v "status");
     posts=M.map receive (array j "requests")}) rows

let decode capture =
  M.map call_of (array capture "calls"), samples (array capture "trace")
