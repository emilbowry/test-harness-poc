module Row
open Conformance
module L = FStar.List.Tot

(* A row remains visible until its first write completes. Additional taps
   and vehicle switches during the same outstanding interval are ignored,
   switching afterwards preserves the original vehicle's completed work
   without altering the sibling, and late effects from the prior vehicle
   are suppressed on the newly active vehicle. *)
type input = { vehicle:string; taps:pos; switch_vehicle:bool }
type outcome = {
  editors:int;
  writes:int;
  statuses:list string;
  other_statuses:list string;
  active_vehicle:string;
  switched_during:bool;
  late_issue:bool
}
let sibling (v:string) = if v = "vehicle-a" then "vehicle-b" else "vehicle-a"
let during (x:input) = x.taps > 1
let obeys (x:input) (o:outcome) =
  o.editors = 0 && o.writes <= x.taps && o.writes = 1 &&
  o.statuses = ["Pending Sync"] && o.other_statuses = ["Saved"] &&
  o.active_vehicle = (if x.switch_vehicle then sibling x.vehicle else x.vehicle) &&
  not o.switched_during && not o.late_issue
let applied (x:input) : o:outcome{obeys x o} =
  {editors=0; writes=1; statuses=["Pending Sync"]; other_statuses=["Saved"];
   active_vehicle=if x.switch_vehicle then sibling x.vehicle else x.vehicle;
   switched_during=false; late_issue=false}
let unique (x:input) (a b:outcome) :
  Lemma (requires (obeys x a /\ obeys x b)) (ensures (a == b)) = ()
let one = {vehicle="vehicle-a"; taps=1; switch_vehicle=false}
let switched = {vehicle="vehicle-a"; taps=2; switch_vehicle=true}
let spec : specification input outcome = {
  title="rowDecision";extent="Offered Complete on a saved row, including repeated taps, in-flight switch suppression, post-completion vehicle switches and late effect suppression";
  input={shape=record_of [("vehicle",text.shape);("taps",integer.shape);("switchVehicle",boolean.shape)] [];
         encode=(fun x -> JObj [("vehicle",JStr x.vehicle);("taps",JInt x.taps);("switchVehicle",JBool x.switch_vehicle)])};
  output={shape=record_of [("editors",integer.shape);("writes",integer.shape);
            ("statuses",array_of text.shape);("otherStatuses",array_of text.shape);
            ("activeVehicle",text.shape);("switchedDuring",boolean.shape);("lateIssue",boolean.shape)] [];
          encode=(fun o -> JObj [("editors",JInt o.editors);("writes",JInt o.writes);
            ("statuses",arr JStr o.statuses);("otherStatuses",arr JStr o.other_statuses);
            ("activeVehicle",JStr o.active_vehicle);("switchedDuring",JBool o.switched_during);
            ("lateIssue",JBool o.late_issue)])};
  valid=obeys;answer=applied;unique=unique;
  controls=[("one decision cannot open an editor",not (obeys one {(applied one) with editors=1}));
    ("a matching final row does not excuse a repeated write",not (obeys {one with taps=2} {(applied one) with writes=2}));
    ("a late failure from the previous vehicle cannot leak onto the switched vehicle",
     not (obeys switched {(applied switched) with late_issue=true}));
    ("completing a row cannot alter the sibling vehicle",
     not (obeys switched {(applied switched) with other_statuses=["Pending Sync"]}))];
  fixtures=[("once",one);("twice",{one with taps=2});("three",{vehicle="vehicle-b";taps=3;switch_vehicle=false});
            ("switch-after-write",switched);("switch-other-vehicle",{vehicle="vehicle-b";taps=2;switch_vehicle=true})]
}

let laws : list (clause input outcome) = [
  {requirement=Ears.r_6_3_6;enabled=(fun _ -> true);
   holds=(fun x o -> o.editors = 0 && o.writes >= 1 && o.writes <= x.taps &&
     o.statuses = ["Pending Sync"] && o.other_statuses = ["Saved"] &&
     o.active_vehicle = (if x.switch_vehicle then sibling x.vehicle else x.vehicle) &&
     not o.switched_during && not o.late_issue);
   violate=(fun _ o -> {o with editors=1})};
  {requirement=Ears.r_6_3_7;enabled=during;holds=(fun _ o -> o.writes <= 1);violate=(fun _ o -> {o with writes=2})}]
let complete (x:input) (o:outcome) : Lemma (requires (clauses_hold laws x o)) (ensures (obeys x o)) = ()
let consistent (x:input) : Lemma (ensures (clauses_hold laws x (applied x))) = ()
