module Rows
open Conformance
module L = FStar.List.Tot

type decision = | Complete | Pass | Fail
let name = function Complete -> "complete" | Pass -> "pass" | Fail -> "fail"
type row = {node:string; saved:bool; controls:list decision; choose:decision; switching:bool;
            repeated:bool; fail_write:bool; refreshed:option (list decision)}
type observation = {offered:list string; quick:list string; nodes:list string; controls_sent:list string;
                    issues:list bool; available:list string}
let allowed (x:row) = L.mem x.choose x.controls
let admitted (x:row) = allowed x && not x.switching
let menu (saved:bool) (ds:list decision) = L.map name ds @ (if saved && ds <> [] then ["delete"] else [])
let shortcuts (ds:list decision) = L.map name (L.filter (fun d -> d <> Fail) ds)
let failure (x:row) = admitted x && x.fail_write
let remaining (x:row) = match x.refreshed with Some ds -> menu false ds | _ -> menu x.saved x.controls
let decisions (x:row) (o:observation) =
  o.nodes = (if admitted x then [x.node] else []) &&
  o.controls_sent = (if admitted x then [name x.choose] else [])
let result (x:row) (o:observation) =
  o.offered = menu x.saved x.controls && o.quick = shortcuts x.controls && decisions x o &&
  o.issues = [failure x] && o.available = remaining x
let answer (x:row) : o:observation{result x o} =
  {offered=menu x.saved x.controls;quick=shortcuts x.controls;
   nodes=if x.switching || not (allowed x) then [] else [x.node];
   controls_sent=if admitted x then [name x.choose] else [];
   issues=[admitted x && x.fail_write];available=remaining x}
let unique (x:row) (o p:observation) : Lemma (requires (result x o /\ result x p)) (ensures (o == p)) = ()
let base = {node="panel";saved=true;controls=[Complete];choose=Complete;switching=false;
            repeated=false;fail_write=false;refreshed=Some []}
let verdict = {base with node="rail";controls=[Pass;Fail];choose=Pass;saved=false}
let strings = array_of text.shape
let spec : specification row observation = {
  title="rowAction";extent="Available controls, shortcut eligibility, selected node and decision at the local command port, issue and reprojected controls";
  input={shape=record_of [("node",text.shape);("saved",boolean.shape);("controls",strings);("choose",text.shape);
       ("switching",boolean.shape);("repeatTap",boolean.shape);("failWrite",boolean.shape);("refresh",boolean.shape);("next",strings)] [];
    encode=(fun x -> JObj [("node",JStr x.node);("saved",JBool x.saved);("controls",arr (fun d -> JStr (name d)) x.controls);
      ("choose",JStr (name x.choose));("switching",JBool x.switching);("repeatTap",JBool x.repeated);
      ("failWrite",JBool x.fail_write);("refresh",JBool (x.refreshed <> None));
      ("next",arr (fun d -> JStr (name d)) (match x.refreshed with Some ds -> ds | _ -> []))])};
  output={shape=record_of [("offered",strings);("quick",strings);("nodes",strings);("controlsSent",strings);
     ("issues",array_of boolean.shape);("available",strings)] [];
    encode=(fun o -> JObj [("offered",arr JStr o.offered);("quick",arr JStr o.quick);("nodes",arr JStr o.nodes);
      ("controlsSent",arr JStr o.controls_sent);("issues",arr JBool o.issues);("available",arr JStr o.available)])};
  valid=result;answer=answer;unique=unique;
  fixtures=[("complete",base);("pass",verdict);("fail",{verdict with choose=Fail});
     ("saved-verdict",{verdict with saved=true;choose=Fail;refreshed=Some [Complete]});
     ("withdrawn",{base with controls=[];refreshed=None});("unavailable",{verdict with choose=Complete;refreshed=None});
     ("switch",{base with switching=true;refreshed=None});("repeat",{verdict with repeated=true});
     ("failed",{base with fail_write=true;refreshed=None})];
  controls=[("fail never triggers by shortcut",shortcuts [Pass;Fail] = ["pass"]);
      ("no clear without an available decision",menu true [] = [])]
}
let busy (x:row) = x.switching || x.repeated
let extra (_:row) (o:observation) = {o with nodes="elsewhere"::o.nodes}
let laws : list (clause row observation) = [
  {requirement=Ears.r_4_8_1;enabled=(fun _ -> true);holds=(fun x o -> o.offered = menu x.saved x.controls);
   violate=(fun _ o -> {o with offered="delete"::o.offered})};
  {requirement=Ears.r_4_8_2;enabled=(fun x -> not (busy x));holds=decisions;violate=extra};
  {requirement=Ears.r_4_8_3;enabled=busy;holds=decisions;violate=extra};
  {requirement=Ears.r_4_8_10;enabled=(fun _ -> true);holds=(fun x o -> o.available = remaining x && (failure x || o.issues = [false]));
   violate=(fun _ o -> {o with available="complete"::o.available})};
  {requirement=Ears.r_4_8_11;enabled=(fun x -> L.mem Fail x.controls);holds=(fun x o -> o.quick = shortcuts x.controls);
   violate=(fun _ o -> {o with quick="fail"::o.quick})};
  {requirement=Ears.r_4_8_12;enabled=failure;holds=(fun _ o -> o.issues = [true]);violate=(fun _ o -> {o with issues=[false]})};
  {requirement=Ears.r_4_8_13;enabled=(fun x -> not (L.mem Fail x.controls));holds=(fun x o -> o.quick = shortcuts x.controls);
   violate=(fun _ o -> {o with quick="delete"::o.quick})}]
module T = FStar.Tactics
let complete (x:row) (o:observation) : Lemma (requires (clauses_hold laws x o)) (ensures (result x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> result x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%result]];T.smt ()); ()
let consistent (x:row) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer;`%decisions;`%failure]];T.smt ()); ()
let operation = distinguish spec laws complete consistent
