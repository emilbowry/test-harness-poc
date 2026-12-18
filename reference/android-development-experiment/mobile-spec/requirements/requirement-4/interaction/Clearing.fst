module Clearing
open Conformance
type resolution = | Keep | Confirm | Withdraw
type request = {node:string; copy:string; neighbour:string; decision:resolution; linked:bool}
type result = {quantities:list int; prompt:list string; deleted:list string; rows:list string; pins:list string; notes:list string}
let prompt = ["Delete this saved item?";"The saved record and its photos are removed from this device.";"Delete";"Keep"]
let cleared (x:request) = x.decision = Confirm
let kept (x:request) = if cleared x then [x.neighbour] else [x.node;x.neighbour]
let notes (x:request) = if cleared x then ["Other"] else ["Private";"Other"]
let quantities (x:request) = if x.linked then [2;1] else [1;1]
let valid (x:request) (o:result) =
  o.quantities = quantities x && o.prompt = prompt && o.deleted = (if cleared x then [x.node] else []) &&
  o.rows = kept x && o.pins = kept x && o.notes = notes x
let answer (x:request) : o:result{valid x o} =
  {quantities=quantities x;prompt;deleted=if x.decision = Confirm then [x.node] else [];
   rows=kept x;pins=kept x;notes=notes x}
let unique (x:request) (o p:result) : Lemma (requires (valid x o /\ valid x p)) (ensures (o == p)) = ()
let base = {node="00000000-0000-4000-8000-000000000011";copy="00000000-0000-4000-8000-000000000012";
  neighbour="00000000-0000-4000-8000-000000000013";decision=Confirm;linked=false}
let strings = Rows.strings
let spec : specification request result = {
  title="clearRow";extent="Request deletion through the row callback, resolve or lose authority, read back both private contributions and pins";
  input={shape=record_of [("publication",text.shape);("vehicle",text.shape);("node",text.shape);("copies",strings);
      ("neighbour",text.shape);("note",text.shape);("other",text.shape);("confirm",boolean.shape);("closed",boolean.shape)] [];
    encode=(fun x -> JObj [("publication",JStr Draft.publication);("vehicle",JStr "vehicle-a");("node",JStr x.node);
      ("copies",arr JStr (if x.linked then [x.copy] else []));("neighbour",JStr x.neighbour);
      ("note",JStr "Private");("other",JStr "Other");("confirm",JBool (x.decision <> Keep));("closed",JBool (x.decision = Withdraw))])};
  output={shape=record_of [("quantities",array_of integer.shape);("prompt",strings);("deleted",strings);("rows",strings);("pins",strings);("notes",strings)] [];
    encode=(fun o -> JObj [("quantities",arr JInt o.quantities);("prompt",arr JStr o.prompt);("deleted",arr JStr o.deleted);
      ("rows",arr JStr o.rows);("pins",arr JStr o.pins);("notes",arr JStr o.notes)])};
  valid=valid;answer=answer;unique=unique;
  fixtures=[("keep",{base with decision=Keep});("confirm",base);("linked",{base with linked=true});
            ("closed-before-confirm",{base with decision=Withdraw})];
  controls=[("fresh read retains the other item",kept base = [base.neighbour])]
}
let extra (x:request) (o:result) = {o with deleted=x.node::o.deleted}
let laws : list (clause request result) = [
  {requirement=Ears.r_4_8_4;enabled=(fun _ -> true);holds=(fun x o -> o.quantities = quantities x && o.prompt = prompt);violate=(fun _ o -> {o with prompt=[]})};
  {requirement=Ears.r_4_8_5;enabled=(fun x -> x.decision = Keep);holds=(fun _ o -> o.deleted = []);violate=extra};
  {requirement=Ears.r_4_8_6;enabled=(fun x -> x.decision = Withdraw);holds=(fun _ o -> o.deleted = []);violate=extra};
  {requirement=Ears.r_4_8_7;enabled=cleared;holds=(fun x o -> o.deleted = [x.node] && o.rows = kept x);violate=extra};
  {requirement=Ears.r_4_8_8;enabled=(fun _ -> true);holds=(fun x o -> o.notes = notes x && (cleared x || o.rows = kept x));
   violate=(fun _ o -> {o with notes=[]})};
  {requirement=Ears.r_4_8_9;enabled=(fun _ -> true);holds=(fun x o -> o.pins = kept x);violate=(fun _ o -> {o with pins=[]})}]
module T = FStar.Tactics
let complete (x:request) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%cleared]];T.smt ()); ()
let consistent (x:request) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer;`%cleared]];T.smt ()); ()
let operation = distinguish spec laws complete consistent
