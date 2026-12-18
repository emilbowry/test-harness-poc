module Decision
open Conformance

(* A worker was offered Complete for a saved repair. A roster or a new
   opening can arrive before the operation commits. A witness is supplied
   separately and can carry different credit than the provisional zero. *)
type authority = | Present | Removed | LaterVisit
type input = { initial:bool; roster:authority; receipt:option int }
type request = x:input{(x.roster <> Present ==> x.receipt = None) /\ (x.roster = LaterVisit ==> not x.initial)}
type observation = { drafts:nat; pending:nat; shared:nat; offered:nat; intact:bool; credit:int; status:string }
let accepted (x:request) = x.roster = Present
let witness (x:request) = x.receipt <> None
let suspended (x:request) = accepted x && not (witness x)
let n (b:bool) = if b then 1 else 0
let evidence (x:request) (o:observation) =
  o.intact && o.pending = n (suspended x) && o.drafts = n (not (accepted x)) &&
  o.shared = n (witness x) && o.offered = o.pending &&
  o.credit = (match x.receipt with Some v -> v | None -> if accepted x then (if x.initial then 1 else 0) else 0)
let conforms (x:request) (o:observation) =
  evidence x o && o.status = (if not (accepted x) then "Saved" else if witness x then "Completed" else "Pending Sync")
let observe (x:request) : o:observation{conforms x o} =
  let p = n (suspended x) in
  {drafts=n (not (accepted x));shared=n (witness x);pending=p;offered=p;intact=true;
   credit=(match x.receipt with None -> if x.initial && accepted x then 1 else 0 | Some v -> v);
   status=if witness x then "Completed" else if accepted x then "Pending Sync" else "Saved"}
let only (x:request) (a b:observation) : Lemma (requires (conforms x a /\ conforms x b)) (ensures (a == b)) = ()
let repair : request = {initial=false;roster=Present;receipt=None}
let removed : request = {repair with roster=Removed}
let confirmed : request = {repair with receipt=Some 1}
let original : request = {repair with initial=true}
let spec : specification request observation = {
  title="decisionAtCommit";extent="Effect of a roster update, return to the same role or a service witness on one offered decision and its original evidence";
  input={shape=record_of [("roleIndex",integer.shape);("member",boolean.shape);("history",array_of Visits.event.shape);
     ("later",array_of Visits.event.shape);("stages",Visits.stages.shape);
     ("witnessed",boolean.shape);("credit",integer.shape)] [];
    encode=(fun x -> JObj [("roleIndex",JInt (if x.initial then 0 else 1));("member",JBool (x.roster <> Removed));
      ("history",arr Visits.event.encode (if x.initial then [] else Visits.preceding Visits.repair));
      ("stages",Visits.stages.encode Visits.default_policy);
      ("later",arr Visits.event.encode (if x.roster = LaterVisit then Visits.returned (Visits.opening_ms+420000) else []));("witnessed",JBool (witness x));
      ("credit",JInt (match x.receipt with None -> 0 | Some v -> v))])};
  output={shape=record_of [("drafts",integer.shape);("pending",integer.shape);("shared",integer.shape);
    ("offered",integer.shape);("intact",boolean.shape);("credit",integer.shape);("status",text.shape)] [];
    encode=(fun o -> JObj [("drafts",JInt o.drafts);("pending",JInt o.pending);("shared",JInt o.shared);
      ("offered",JInt o.offered);("intact",JBool o.intact);("credit",JInt o.credit);("status",JStr o.status)])};
  valid=conforms;answer=observe;unique=only;
  fixtures=[("initial",original);("inherited",repair);("removed",removed);
    ("removed-initial",{original with roster=Removed});("reopened",{repair with roster=LaterVisit});
    ("observed",confirmed);("initial-observed",{original with receipt=Some 1})];
  controls=[
    ("a provisional zero is still in flight",(observe repair).pending = 1 && (observe repair).credit = 0 &&
      (observe repair).status = "Pending Sync");
    ("credit can change without changing identity",(observe confirmed).credit = 1 && (observe confirmed).intact &&
      (observe confirmed).status = "Completed");
    ("loss of membership cannot promote a draft",not (conforms removed (observe repair)) &&
      (observe removed).drafts = 1 && (observe removed).status = "Saved");
    ("initial submission carries credit one",(observe original).credit = 1 && (observe original).pending = 1)]
}
module T = FStar.Tactics
let laws : list (clause request observation) = [
  {requirement=Ears.r_7_9_6;enabled=witness;
   holds=(fun _ o -> o.shared=1 && o.pending=0 && o.drafts=0 && o.offered=0);
   violate=(fun _ o -> {o with pending=1})};
  {requirement=Ears.r_7_9_7;enabled=witness;
   holds=(fun (x:request) o -> x.receipt = Some o.credit);
   violate=(fun _ o -> {o with credit=o.credit+1})};
  {requirement=Ears.r_6_3_8;enabled=(fun x -> not (accepted x));
   holds=(fun _ o -> o.intact && o.offered=0 && o.credit=0 && o.shared=0);
   violate=(fun _ o -> {o with intact=false})};
  {requirement=Ears.r_6_4_13;enabled=(fun (x:request) -> witness x && not x.initial);
   holds=(fun _ o -> o.status="Completed");violate=(fun _ o -> {o with status="Open"})};
  {requirement=Ears.r_7_3_4;enabled=(fun x -> not (accepted x));
   holds=(fun (x:request) o -> o.pending=0 &&
     (x.roster=LaterVisit || (o.drafts=1 && o.status="Saved")));
   violate=(fun _ o -> {o with pending=1})};
  {requirement=Ears.r_7_3_11;enabled=suspended;holds=conforms;
   violate=(fun _ o -> {o with pending=0})};
  {requirement=Ears.r_7_3_16;enabled=witness;
   holds=(fun (x:request) o -> o.intact && (not x.initial || o.status="Completed"));
   violate=(fun _ o -> {o with intact=false})};
  {requirement=Ears.r_7_3_17;enabled=(fun (x:request) -> x.roster=LaterVisit);
   holds=(fun _ o -> o.drafts=1 && o.status="Saved");violate=(fun _ o -> {o with drafts=0})}
]
let complete (x:request) (o:observation) : Lemma
  (requires (clauses_hold laws x o)) (ensures (conforms x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> conforms x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (x:request) : Lemma (ensures (clauses_hold laws x (observe x))) =
  expand_tests laws x (observe x);
  assert (each_test laws x (observe x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let projection = distinguish spec laws complete consistent
