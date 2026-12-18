module Batch
open Conformance
module L = FStar.List.Tot

(* Complete All is a request to review a batch. Only the subsequent
   confirmation can turn its saved work into a signed contribution. *)
type event = | Open | Request | Cancel | Close | Reopen | Confirm
type panel = | Hidden | Listed | Asked | Done
let advance (p:panel) (e:event) =
  match e with
  | Open -> if p = Hidden then Listed else p
  | Request -> if p = Listed then Asked else p
  | Cancel -> if p = Asked then Listed else p
  | Close -> if p = Listed then Hidden else p
  | Reopen -> if p = Done then Done else Hidden
  | Confirm -> if p = Asked then Done else p
let permission (p:panel) (e:event) : Lemma
  (requires (p <> Done /\ advance p e = Done))
  (ensures (p = Asked /\ e = Confirm)) = ()
type frame = { available:bool; saved:nat; pending:nat; rows:nat; question:bool }
let row (p:panel) : frame =
  {available=p <> Done; saved=(if p = Done then 0 else 1); pending=(if p = Done then 1 else 0);
   rows=(if p = Listed || p = Asked then 1 else 0); question=p = Asked}
let matches (p:panel) (o:frame) =
  o.available = (p <> Done) && o.saved + o.pending = 1 && (o.pending = 1) = (p = Done) &&
  o.rows = (if p = Listed || p = Asked then 1 else 0) && o.question = (p = Asked)
let rec follows (p:panel) (es:list event) (os:list frame) : Tot bool (decreases es) =
  match es,os with
  | [],[] -> true
  | e::tl,o::rest -> matches (advance p e) o && follows (advance p e) tl rest
  | _ -> false
let rec trace (p:panel) (es:list event) : Tot (os:list frame{follows p es os}) (decreases es) =
  match es with [] -> [] | e::tl -> let q = advance p e in row q::trace q tl
let rec deterministic (p:panel) (es:list event) (x y:list frame) : Lemma
  (requires (follows p es x /\ follows p es y)) (ensures (x == y)) (decreases es) =
  match es,x,y with
  | e::tl,a::ax,b::bx -> deterministic (advance p e) tl ax bx
  | _ -> ()
let label = function Open -> "open" | Request -> "request" | Cancel -> "cancel" |
                     Close -> "close" | Reopen -> "reopen" | Confirm -> "confirm"
let encode (o:frame) = JObj [("available",JBool o.available);("saved",JInt o.saved);
  ("pending",JInt o.pending);("rows",JInt o.rows);("question",JBool o.question)]
let asks = [Open;Request]
let back_again = [Open;Close;Reopen;Open;Request]
let spec : specification (list event) (list frame) = {
  title="batchReview"; extent="One group-review draft. Compare actual offline eligibility, the saved list, confirmation and contribution after every user action";
  input={shape=record_of [("actions",array_of text.shape)] [];encode=(fun es -> JObj [("actions",arr (fun e -> JStr (label e)) es)])};
  output={shape=array_of (record_of [("available",boolean.shape);("saved",integer.shape);
    ("pending",integer.shape);("rows",integer.shape);("question",boolean.shape)] []);encode=arr encode};
  valid=follows Hidden;answer=trace Hidden;unique=deterministic Hidden;
  fixtures=[("request",asks);("dismiss",[Open;Close]);("cancel",asks @ [Cancel]);
    ("confirm",asks @ [Confirm]);("cancel-retry",asks @ [Cancel;Request;Confirm]);
    ("return",back_again);("cancel-leave-return",asks @ [Cancel;Close;Reopen;Open;Request;Confirm]);
    ("leave-while-asking",asks @ [Reopen;Open;Request;Confirm]);
    ("reopen-after-confirm",asks @ [Confirm;Reopen])];
  controls=[("request cannot promote",not (follows Hidden asks [row Listed;row Done]));
    ("cancel restores the saved list",not (follows Hidden (asks @ [Cancel]) [row Listed;row Asked;row Hidden]));
    ("reopen closes an open confirmation sheet without promoting",
     not (follows Hidden (asks @ [Reopen]) [row Listed;row Asked;row Asked]))]
}

(* Each user command governs its own frame, with opening the list serving
   as a shared precondition. A wrong action in a long trace therefore has
   its own counterexample without disabling checks on later frames. *)
let rec at (kind:event) (p:panel) (es:list event) (os:list frame) : Tot bool (decreases es) =
  match es,os with
  | [],[] -> true
  | e::tl,o::rest -> let q = advance p e in
    ((e <> kind && e <> Open) || matches q o) && at kind q tl rest
  | _ -> false
let rec omit (kind:event) (es:list event) (os:list frame) : Tot (list frame) (decreases es) =
  match es,os with
  | e::tl,o::rest -> if e = kind then {o with question=not o.question}::rest
                     else o::omit kind tl rest
  | _ -> os

let steps (k:event) (p:panel) (es:list event) (os:list frame) =
  not (L.mem k es) || at k p es os
let every (p:panel) (es:list event) (os:list frame) =
  steps Request p es os && steps Cancel p es os && steps Close p es os &&
  steps Reopen p es os && steps Confirm p es os
let rec combine (k:event) (p:panel) (es:list event) (os:list frame) : Lemma
  (requires (at k p es os /\ every p es os)) (ensures (follows p es os)) (decreases es) =
  match es,os with
  | e::tl,o::rest ->
    let q = advance p e in
    assert (matches q o);
    assert (every q tl rest);
    combine k q tl rest
  | _ -> ()
let other (es:list event) = L.mem Cancel es || L.mem Close es || L.mem Reopen es || L.mem Confirm es
let command (r:rule) (k:event) : clause (list event) (list frame) =
  {requirement=r;enabled=(fun es -> L.mem k es || (k=Request && not (other es)));
   holds=at k Hidden;violate=omit k}
let laws = [command Ears.r_6_6_3 Request; command Ears.r_6_6_4 Cancel; command Ears.r_6_6_5 Close;
  command Ears.r_6_6_14 Reopen; command Ears.r_6_6_8 Confirm]
module T = FStar.Tactics
let complete (es:list event) (os:list frame) : Lemma
  (requires (clauses_hold laws es os)) (ensures (follows Hidden es os)) =
  let k = if L.mem Cancel es then Cancel else if L.mem Close es then Close else if L.mem Reopen es then Reopen
          else if L.mem Confirm es then Confirm else Request in
  assert (clauses_hold laws es os ==> (at k Hidden es os && every Hidden es os)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%command;`%other;`%steps;`%every;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ());
  combine k Hidden es os
let rec at_trace (k:event) (p:panel) (es:list event) : Lemma
  (ensures (at k p es (trace p es))) (decreases es) =
  match es with [] -> () | e::tl -> at_trace k (advance p e) tl
let consistent (es:list event) : Lemma
  (ensures (clauses_hold laws es (trace Hidden es))) =
  at_trace Request Hidden es; at_trace Cancel Hidden es; at_trace Close Hidden es;
  at_trace Reopen Hidden es; at_trace Confirm Hidden es;
  assert (clauses_hold laws es (trace Hidden es)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%command;`%other;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
