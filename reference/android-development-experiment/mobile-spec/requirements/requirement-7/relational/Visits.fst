module Visits
open Conformance
module L = FStar.List.Tot
module P = Policy

(* A visit is supplied by position within an immutable role list. The
   position is independent of its grants and of the number of successors. *)
type visit = { policy:P.pinned; index:nat; neutral:bool }
let stage (key:string) (propagate:bool) : P.stage =
  { key; grants={commit=true;propagate} }
let default_policy : P.pinned = {
  identity="blue"; stages=[stage "opening" true; stage "service" false; stage "checking" true]
}
let extended : P.pinned = {
  identity="expanded"; stages=[stage "alpha" true; stage "beta" false;
    stage "gamma" false; stage "delta" true; stage "epsilon" false]
}
let fresh = {policy=default_policy;index=0;neutral=false}
let neutral = {fresh with neutral=true}
let repair = {fresh with index=1}
let review = {fresh with index=2}
let later_review = {policy=extended;index=3;neutral=false}
let later_repair = {policy=extended;index=4;neutral=false}
let established (v:visit) = v.index > 0 || v.neutral
let authority (v:visit) = P.grants_of (P.locate v.policy.stages v.index)
let eligible (v:visit) (verdict:bool) =
  match authority v with
  | None -> false
  | Some grants ->
    let requires_verdict = grants.propagate && v.index > 0 in
    if verdict then requires_verdict else grants.commit && not requires_verdict

let stages : codec P.pinned = {
  shape=array_of (record_of [("key",text.shape);("commit",boolean.shape);("propagate",boolean.shape)] []);
  encode=(fun (pin:P.pinned) -> arr (fun (s:P.stage) ->
    JObj [("key",JStr s.key);("commit",JBool s.grants.commit);("propagate",JBool s.grants.propagate)]) pin.stages)
}

(* The opening and every earlier contribution appear explicitly on the
   wire. Each row is one witness, even when held at several findings. *)
type entry = { actor:string; instant_ms:int; note:option string; credit:option int; at_root:bool }
let event : codec entry = {
  shape=record_of [("author",text.shape);("at",integer.shape);("note",one_of [text.shape;JStr "null"]);
    ("delta",one_of [integer.shape;JStr "null"]);("root",boolean.shape)] [];
  encode=(fun e -> JObj [("author",JStr e.actor);("at",JInt e.instant_ms);
    ("note",(match e.note with None -> JNull | Some n -> JStr n));
    ("delta",(match e.credit with None -> JNull | Some d -> JInt d));("root",JBool e.at_root)])
}
let boundary (ms:int) (credit:int) = {actor="workflow";instant_ms=ms;note=None;credit=Some credit;at_root=true}
let prior (ms:int) (credit:int) = {actor="peer";instant_ms=ms;note=Some "Earlier work";credit=Some credit;at_root=false}
(* Follow the settlement transition algebra: each settled stage advances its
   opening boundary to +1 alongside that stage's finding contribution, and the
   active stage opens with a trailing zero-weight root boundary ([+1, ..., 0]). *)
let rec advancement (n:nat) (ms:int) : Tot (list entry) (decreases n) =
  if n = 0 then [] else prior (ms-1) 1 :: boundary (ms-2) 1 :: advancement (n-1) (ms-2)
let opening_ms = 1794988800000
let preceding (v:visit) =
  if v.index = 0 then (if v.neutral then [prior (opening_ms+1000) 0] else [])
  else L.append (L.rev (advancement v.index opening_ms)) [boundary opening_ms 0]

(* A later verdict reverses the previous advance. Each settled boundary adjusts
   the previous opening and the reopened stage carries a fresh zero-weight root. *)
let returned (ms:int) = [
  { (prior ms 1) with actor="worker-b";note=Some "Responded" };
  boundary (ms+1) 1;
  { (prior (ms+2) (-1)) with actor="reviewer";note=Some "Further work" };
  boundary (ms+3) (-1);
  boundary (ms+4) 0]
