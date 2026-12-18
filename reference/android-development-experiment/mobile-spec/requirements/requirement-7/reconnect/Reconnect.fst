module Reconnect

(* Each attempt ends in an interruption. A non-200 response can carry
   exactly the same well-formed body as a successful response. *)
type incident =
  | Eof | Lost | Blank | Broken | WrongShape | Frame : status:int -> incident

let admitted (e:incident) = match e with Frame status -> status = 200 | _ -> false
type seconds = d:int{1 <= d /\ d <= 30}
let advance (d:seconds) : seconds = if d < 15 then d + d else 30

(* One delay per interruption. A valid frame starts a new sequence at
   this interruption, not at the next failed retry. *)
let rec scheduled (d:seconds) (es:list incident) (ds:list int) : Tot bool (decreases es) =
  match es, ds with
  | [], [] -> true
  | e::rest, n::tail ->
    (if e = Frame 200 then n = 1 else n = d) &&
    scheduled (if e = Frame 200 then 2 else if d + d > 30 then 30 else d + d) rest tail
  | _ -> false

let rec waits (d:seconds) (es:list incident) : Tot (ds:list int{scheduled d es ds}) (decreases es) =
  match es with
  | [] -> []
  | e::rest ->
    let n = if admitted e then 1 else d in
    n :: waits (advance n) rest

let rec unique (d:seconds) (es:list incident) (v w:list int)
  : Lemma (requires (scheduled d es v /\ scheduled d es w))
          (ensures (v == w)) (decreases es) =
  match es, v, w with
  | e::rest, a::xs, b::ys ->
    unique (if e = Frame 200 then 2 else if d + d > 30 then 30 else d + d) rest xs ys
  | _ -> ()

let ceiling (d:seconds) : Lemma
  (ensures (advance d <= 30 /\ (d >= 15 ==> advance d == 30))) = ()

let after_success (d:seconds) (es:list incident)
  : Lemma (ensures (waits d (Frame 200::es) == 1::waits 2 es)) = ()

let malformed (d:seconds) (es:list incident)
  : Lemma (ensures (waits d (Broken::es) == waits d (Eof::es))) = ()
