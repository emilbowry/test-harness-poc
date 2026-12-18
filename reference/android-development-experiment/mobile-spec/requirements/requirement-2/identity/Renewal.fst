module Renewal
open Conformance
module L = FStar.List.Tot

(* Seconds are relative to a request. Expiry is exclusive at both boundaries.
   Restoring an account and reading its record are different decisions. *)
type request = { active:bool; owner:string; identity_until:int; session_until:nat;
                 status:nat; reply_at:nat; subject:string }
type refusal = | Authorized | Missing | WrongOwner | Rejected | Interrupted
type result = { supplied:string; failure:refusal; calls:nat; refresh:bool; retained:string; deadline:int;
                workspace:bool; reusable:bool }
let owns (x:request) = x.active && x.owner = "first"
let current (x:request) = owns x && x.session_until > 0
let renew (x:request) = current x && x.identity_until <= 0
let valid_reply (x:request) = x.status = 200 && x.reply_at < x.session_until && x.subject = "first"
let invalidated (x:request) = (owns x && x.session_until = 0) ||
  (renew x && x.status <> 0 && not (valid_reply x))
let other_expired (x:request) = x.active && x.owner <> "" && x.owner <> "first" && x.session_until = 0
let reason (x:request) =
  if not x.active || x.owner = "" then Missing
  else if x.owner <> "first" then WrongOwner
  else if x.session_until = 0 then Missing
  else if not (renew x) then Authorized
  else if x.status = 0 then Interrupted
  else if x.status <> 200 then Rejected
  else if x.reply_at >= x.session_until then Missing
  else if x.subject <> x.owner then WrongOwner
  else Authorized
let rejection = function
  | Authorized -> "" | Missing -> "missing" | WrongOwner -> "different-account"
  | Rejected -> "rejected" | Interrupted -> "interrupted"
let visible (x:request) (o:result) =
  o.failure = reason x && o.calls = (if renew x then 1 else 0) && o.refresh &&
  o.supplied = (if not (current x) then "" else if x.identity_until > 0 then "saved"
                else if valid_reply x then "new" else "")
let kept (x:request) (o:result) =
  o.retained = (if invalidated x then "" else x.owner) &&
  o.deadline = (if o.retained = "" then -1 else x.session_until) &&
  o.workspace = (o.retained <> "") && o.reusable = (o.retained <> "")
(* Both 2.11.1 (wrong owner) and 2.11.2 (expired session) require refusal when
   another owner's already-expired credentials are substituted behind a live
   actor. Error precedence and whether to preserve or clear that expired record
   are not fixed by 2.11.1–2, so both refusal orders are accepted there while
   live foreign sessions must still be preserved with WrongOwner. *)
let expiry_first_response : result =
  {supplied=""; failure=Missing; calls=0; refresh=true; retained=""; deadline=(-1);
   workspace=false; reusable=false}
let conforms_ownership_first (x:request) (o:result) = visible x o && kept x o
let conforms (x:request) (o:result) =
  conforms_ownership_first x o || (other_expired x && o = expiry_first_response)
let response (x:request) : o:result{conforms x o} =
  let present = not (invalidated x) && x.owner <> "" in
  let token = if renew x then (if valid_reply x then "new" else "")
              else if current x then "saved" else "" in
  {supplied=token;failure=reason x;calls=(if renew x then 1 else 0);refresh=true;
   retained=(if present then x.owner else "");deadline=(if present then x.session_until else -1);
   workspace=present;reusable=present}
let finite_solutions (x:request) (o:result)
  : Lemma (conforms x o <==> (o == response x \/ (other_expired x /\ o == expiry_first_response))) = ()
let base = {active=true;owner="first";identity_until=0;session_until=60;status=200;reply_at=1;subject="first"}
let success (x:request) = renew x && valid_reply x
let matrix = L.concatMap (fun (key,x) -> [(key ^ "/fresh",{x with identity_until=1});
      (key ^ "/at-expiry",x);(key ^ "/past",{x with identity_until=(-1)})])
  [("active",base);("other",{base with owner="second"});("other-expired",{base with owner="second";session_until=0});("missing",{base with owner=""});
   ("inactive",{base with active=false});("session-end",{base with session_until=0})]
let fixtures = matrix @ [("other-subject",{base with subject="second"});("rejected",{base with status=400});
  ("interrupted",{base with status=0});("last-second",{base with reply_at=59});
  ("deadline",{base with reply_at=60});("late",{base with reply_at=61})]

let input_codec : codec request = {
  shape=record_of [("active",boolean.shape);("owner",text.shape);("identityUntil",integer.shape);
     ("sessionUntil",integer.shape);("status",integer.shape);("replyAt",integer.shape);("subject",text.shape)] [];
  encode=(fun x -> JObj [("active",JBool x.active);("owner",JStr x.owner);("identityUntil",JInt x.identity_until);
     ("sessionUntil",JInt x.session_until);("status",JInt x.status);("replyAt",JInt x.reply_at);("subject",JStr x.subject)])}
let output_codec : codec result = {
  shape=record_of [("supplied",text.shape);("failure",text.shape);("calls",integer.shape);("refresh",boolean.shape);
     ("retained",text.shape);("deadline",integer.shape);("workspace",boolean.shape);("reusable",boolean.shape)] [];
  encode=(fun o -> JObj [("supplied",JStr o.supplied);("failure",JStr (rejection o.failure));("calls",JInt o.calls);("refresh",JBool o.refresh);
     ("retained",JStr o.retained);("deadline",JInt o.deadline);("workspace",JBool o.workspace);("reusable",JBool o.reusable)])}

let access (x:request) (o:result) =
  o.failure = reason x && o.supplied = (if valid_reply x then "new" else "")
let withheld (x:request) (o:result) = kept x o && access x o
let no_access (_:request) (o:result) = {o with supplied="foreign"}
let corrupt (_:request) (o:result) = {o with reusable=not o.reusable}
let laws : list (clause request result) = [
  {requirement=Ears.r_2_11_1;enabled=(fun x -> x.active && x.owner <> "" && x.owner <> "first");
   holds=conforms;violate=no_access};
  {requirement=Ears.r_2_11_2;enabled=(fun x -> (owns x || other_expired x) && x.session_until = 0);
   holds=conforms;violate=no_access};
  {requirement=Ears.r_2_11_3;enabled=(fun x -> current x && x.identity_until > 0);
   holds=conforms;violate=no_access};
  {requirement=Ears.r_2_11_4;enabled=renew;holds=(fun _ o -> o.calls = 1 && o.refresh);
   violate=(fun _ o -> {o with refresh=false})};
  {requirement=Ears.r_2_11_6;enabled=(fun x -> renew x && x.status = 200 && x.reply_at < x.session_until && x.subject <> "first");
   holds=withheld;violate=corrupt};
  {requirement=Ears.r_2_11_7;enabled=(fun x -> renew x && x.status <> 0 && x.status <> 200);
   holds=withheld;violate=corrupt};
  {requirement=Ears.r_2_11_8;enabled=(fun x -> renew x && x.status = 0);
   holds=withheld;violate=corrupt};
  {requirement=Ears.r_2_11_9;enabled=success;holds=kept;violate=corrupt};
  {requirement=Ears.r_2_11_10;enabled=(fun x -> not x.active || x.owner = "");holds=conforms;violate=no_access};
  {requirement=Ears.r_2_11_11;enabled=(fun x -> renew x && x.status = 200 && x.reply_at >= x.session_until);
   holds=withheld;violate=no_access};
  {requirement=Ears.r_2_11_12;enabled=success;holds=access;violate=no_access}]

module T = FStar.Tactics
let complete (x:request) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (conforms x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> conforms x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%success;`%conforms;`%conforms_ownership_first;
       `%withheld;`%visible;`%access;`%valid_reply;`%other_expired]];
     T.smt ()); ()

let consistent (x:request) (o:result) : Lemma (requires (conforms x o)) (ensures (clauses_hold laws x o)) =
  expand_tests laws x o;
  assert (conforms x o ==> each_test laws x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%success;`%conforms;`%conforms_ownership_first;
       `%withheld;`%visible;`%access;`%valid_reply;`%other_expired]];
     T.smt ())

let operation : projection =
  let active (x:request) = L.filter (fun (c:clause request result) -> c.enabled x) laws in
  let select (x:request) = L.map (fun (c:clause request result) -> c.requirement) (active x) in
  let cases = L.map (fun (key, x) ->
    let first = response x in
    let also = if other_expired x then [expiry_first_response] else [] in
    let alternatives =
      if other_expired x then [no_access x first]
      else L.map (fun (c:clause request result) -> c.violate x first) (active x) in
    {label=key; stimulus=x; first; also; alternatives}) fixtures in
  let op : operation request result = {
    name="authorize";
    coverage="One restored or inactive worker, saved record at request time, identity lifetime and a controlled renewal response at a supplied time";
    domain=input_codec; codomain=output_codec;
    clauses=clause_tests laws;
    checks=[
      ("an expired identity cannot be returned", not (conforms base {(response base) with supplied="saved"}));
      ("a request cannot clear another worker's live session",
         (let other = {base with owner="second"} in
          not (conforms other {(response other) with retained="";deadline=(-1);workspace=false;reusable=false})));
      ("an expired foreign record must still be refused",
         (let other_exp = {base with owner="second"; session_until=0} in
          not (conforms other_exp {(response other_exp) with supplied="saved"}) &&
          not (conforms other_exp {(response other_exp) with calls=1})));
      ("renewal cannot extend access", not (conforms base {(response base) with deadline=61}))];
    cases
  } in
  let distinct_paths = L.noRepeats (L.map (fun (c:clause request result) -> c.requirement.path) laws) in
  let non_empty_active = L.for_all (fun (c:obligation request result) -> Cons? (active c.stimulus)) cases in
  let all_allowed_hold = L.for_all (fun (c:obligation request result) ->
    L.for_all (accepts op c.stimulus) (c.first::c.also)) cases in
  let probes_fail = L.for_all (fun (c:obligation request result) ->
    L.for_all (fun v -> not (conforms c.stimulus v) && not (accepts op c.stimulus v)) c.alternatives) cases in
  if distinct_paths && non_empty_active && all_allowed_hold && probes_fail
  then project_measured_active unmeasured select op
  else rejected
