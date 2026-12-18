module Closure
open Conformance
module L = FStar.List.Tot

(* The closure identifies both the configuration and the occurrence.
   Replaying it after a new opening cannot close that new visit. *)
type notice = {same_pin:bool; current:bool; submitted:bool; replay:bool; restart:bool}
type input = x:notice{x.restart ==> x.same_pin /\ x.current}
type observation = {open_now:bool; closed_rows:nat; archived:list string;
  readonly:bool; active_notes:list string; same:bool; editable:bool}
let applies (x:input) = x.same_pin && x.current
let valid (x:input) (o:observation) =
  let old = applies x in
  o.open_now = (not old || x.restart) && o.closed_rows = (if old then 1 else 0) &&
  o.archived = (if old then ["Inspected edge"] else []) && o.readonly && o.same &&
  o.active_notes = (if old then [] else ["Inspected edge";"Local edge"]) &&
  o.editable = (not old && not x.submitted)
let expected (x:input) : o:observation{valid x o} =
  if applies x then {open_now=x.restart;closed_rows=1;archived=["Inspected edge"];
     readonly=true;active_notes=[];same=true;editable=false}
  else {open_now=true;closed_rows=0;archived=[];readonly=true;
     active_notes=["Inspected edge";"Local edge"];same=true;editable=not x.submitted}
let unique (x:input) (u v:observation) : Lemma (requires (valid x u /\ valid x v)) (ensures (u == v)) = ()
let here : input = {same_pin=true;current=true;submitted=false;replay=false;restart=false}
let returned : input = {here with restart=true;replay=true}
let examples : list (string * input) = [("matching",here);("repeat",{here with replay=true});
  ("old",{here with current=false});("wrong-pin",{here with same_pin=false});
  ("both-wrong",{here with same_pin=false;current=false});("new-visit",{here with restart=true});
  ("late-duplicate",returned)]
let spec : specification input observation = {
  title="receiveClosure";extent="A witnessed finding and a separate private or pending item. Observe closure, replay and an independent fresh acquisition at the same location.";
  input={shape=record_of [("matching",boolean.shape);("current",boolean.shape);("submit",boolean.shape);
    ("again",boolean.shape);("reopen",boolean.shape)] [];
    encode=(fun (x:input) -> JObj [("matching",JBool x.same_pin);("current",JBool x.current);
      ("submit",JBool x.submitted);("again",JBool x.replay);("reopen",JBool x.restart)])};
  output={shape=record_of [("active",boolean.shape);("closed",integer.shape);("archived",array_of text.shape);
    ("readOnly",boolean.shape);("live",array_of text.shape);("same",boolean.shape);("editable",boolean.shape)] [];
    encode=(fun o -> JObj [("active",JBool o.open_now);("closed",JInt o.closed_rows);("archived",arr JStr o.archived);
      ("readOnly",JBool o.readonly);("live",arr JStr o.active_notes);("same",JBool o.same);("editable",JBool o.editable)])};
  valid=valid;answer=expected;unique=unique;
  fixtures=L.concatMap #(string * input) #(string * input) (fun (k,n) -> [(k ^ "/saved",n);(k ^ "/pending",{n with submitted=true})]) examples;
  controls=[
    ("no pending evidence in the archive",not (valid here {(expected here) with archived=["Inspected edge";"Local edge"]}));
    ("a delayed duplicate cannot terminate a fresh visit",not (valid returned {(expected returned) with open_now=false}));
    ("concrete closure and non-matching outputs",
      expected here = {open_now=false;closed_rows=1;archived=["Inspected edge"];readonly=true;active_notes=[];same=true;editable=false} &&
      expected {here with same_pin=false} = {open_now=true;closed_rows=0;archived=[];readonly=true;active_notes=["Inspected edge";"Local edge"];same=true;editable=true} &&
      expected returned = {open_now=true;closed_rows=1;archived=["Inspected edge"];readonly=true;active_notes=[];same=true;editable=false})]
}

module T = FStar.Tactics
let laws : list (clause input observation) = [
  {requirement=Ears.r_7_9_9;enabled=(fun (x:input) -> not x.same_pin);
   holds=valid;
   violate=(fun _ o -> {o with open_now=false})};
  {requirement=Ears.r_7_9_10;enabled=(fun (x:input) -> not x.current || (x.restart && x.replay));
   holds=(fun (x:input) o -> if not x.current then valid x o else o.open_now);
   violate=(fun (x:input) o -> if x.current then {o with open_now=false} else {o with closed_rows=1})};
  {requirement=Ears.r_7_9_11;enabled=applies;
   holds=(fun (x:input) o -> o.closed_rows = 1 && o.archived = ["Inspected edge"] && o.same &&
     o.open_now = x.restart && (x.restart || (o.active_notes = [] && not o.editable)));
   violate=(fun _ o -> {o with archived="Local edge"::o.archived})};
  {requirement=Ears.r_6_9_13;enabled=applies;holds=(fun _ o -> o.readonly);
   violate=(fun _ o -> {o with readonly=false})};
  {requirement=Ears.r_6_9_14;enabled=(fun (x:input) -> x.restart);
   holds=(fun _ o -> o.active_notes = [] && not o.editable);
   violate=(fun _ o -> {o with active_notes=["Local edge"]})}
]
let complete (x:input) (o:observation) : Lemma
    (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (x:input) : Lemma (ensures (clauses_hold laws x (expected x))) =
  expand_tests laws x (expected x);
  assert (each_test laws x (expected x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let projection = distinguish spec laws complete consistent
