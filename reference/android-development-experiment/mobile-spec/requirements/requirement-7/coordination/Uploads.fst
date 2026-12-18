module Uploads
open Conformance
open FStar.Mul
module L = FStar.List.Tot
open FStar.List.Tot

let first = "vehicle-a"
let second = "vehicle-b"
let component (vehicle:string) =
  if vehicle = first then "00000000-0000-4000-8000-000000000011"
  else "00000000-0000-4000-8000-000000000012"

(* Distinct content-addressed identities travel as author, date, note and
   photos. Preserve invalid hashes and dangling or duplicate placements. *)
type evidence = { invalid_ids:list string; author:string; date:string; note:list string;
                  witness:list string; photos:list string; delta:int }
type placement = { node:string; references:list int; unresolved:list string }
type relation = { parent:string; child:string }
type packet = { datums:list evidence; holdings:list placement; nodes:list string; edges:list relation;
                openings:list evidence; origins:list placement; recovery:bool }
type age_seconds = t:nat{t < 60}
(* A loss history concerns one outstanding upload. With two fresh
   changes, both proceed together and neither reply is withheld. *)
type group = vs:list string{vs = [first] \/ vs = [second] \/ vs = [first;second]}
type history = { changes:group; lose_first:(b:bool{b = (L.length changes = 1)}); age:age_seconds }
type submitted = { vehicles:list string; packets:list packet; times:list int; pending:list bool }
let vehicles (x:history) =
  if not x.lose_first then x.changes else x.changes @ x.changes
let timestamp (age:age_seconds) =
  if age = 0 then "2026-01-03T00:01:00.000Z" else
  "2026-01-03T00:00:" ^ (if age > 50 then "0" else "") ^ string_of_int (60-age) ^ ".000Z"
let path (v:string) = [component v;"class";"unit";v]
let location (node:string) = {node;references=[0];unresolved=[]}
let content (age:age_seconds) (vehicle:string) : packet =
  let node = component vehicle in
  let opened = if vehicle = first then "2026-01-01T00:00:01.000Z" else "2026-01-01T00:00:02.000Z" in
  {datums=[{invalid_ids=[];author="worker";date=timestamp age;note=["Loose door " ^ vehicle];witness=[];photos=[];delta=1}];
   holdings=[location node];nodes=path vehicle;
   edges=[{parent="class";child="unit"};{parent="unit";child=vehicle};{parent=vehicle;child=node}];
   openings=[{invalid_ids=[];author="workflow";date=opened;note=[];witness=["workflow@example.invalid"];photos=[];delta=0}];
   origins=[location "class"];recovery=true}

(* A small, unwitnessed contribution on an entirely known path has one
   missing unit. The 0.003 allowance is below 0.01 after one transmission
   but exceeds 0.01^2, leaving one attempt inside the remaining horizon.
   The planner recalculates from the original offer at EVERY intervening
   control/repair wake, including a return to 30 seconds once overdue. *)
let horizon : pos = 30
let expected_units : pos = 1 + L.length (path first)
let longest : pos = expected_units * horizon
let period (age elapsed:nat) : p:pos{p <= longest} =
  (if age + elapsed >= horizon then horizon else horizon - age - elapsed) * expected_units
let rec next_chance (age elapsed:nat) (control:nat{control > elapsed}) (interval:pos)
  : Tot nat (decreases (if elapsed >= longest then 0 else longest - elapsed)) =
  let due = period age elapsed in
  if elapsed >= due then elapsed
  else if due < control then next_chance age due control interval
  else next_chance age control (control + interval) (if interval >= 32 then 64 else interval*2)
(* The first control and repair keys are both due after one second.
   With positive whole seconds remaining, the initial upload delay before
   recalculation is at least 5/2 seconds, so that control wakes first. *)
let retry_at (age:age_seconds) : nat = 1000 * next_chance age 1 3 4
let times (x:history) : list int =
  match x.changes with
  | [] -> []
  | _::tl -> [0] @ (if x.lose_first then [retry_at x.age] else []) @ L.map (fun _ -> 0) tl
let obeys (x:history) (o:submitted) =
  o.times = times x && o.pending = L.map (fun _ -> true) x.changes &&
  o.vehicles = vehicles x && o.packets = L.map (content x.age) o.vehicles
let attempts (x:history) : o:submitted{obeys x o} =
  {times=times x;pending=L.map (fun _ -> true) x.changes;vehicles=vehicles x;packets=L.map (content x.age) (vehicles x)}
let unique (x:history) (y z:submitted)
  : Lemma (requires (obeys x y /\ obeys x z)) (ensures y == z) = ()
let both = {changes=[first;second];lose_first=false; age=0}
let lost = {changes=[first];lose_first=true; age=30}
let strings = vector text
let evidence_codec : codec evidence = {
  shape=record_of [("invalidIDs",strings.shape);("author",text.shape);("date",text.shape);("note",strings.shape);
                   ("witness",strings.shape);("photos",strings.shape);("delta",integer.shape)] [];
  encode=(fun x -> JObj [("invalidIDs",strings.encode x.invalid_ids);("author",JStr x.author);("date",JStr x.date);
     ("note",strings.encode x.note);("witness",strings.encode x.witness);("photos",strings.encode x.photos);("delta",JInt x.delta)])}
let placement_codec : codec placement = {
  shape=record_of [("node",text.shape);("references",array_of integer.shape);("unresolved",strings.shape)] [];
  encode=(fun x -> JObj [("node",JStr x.node);("references",arr JInt x.references);("unresolved",strings.encode x.unresolved)])}
let relation_codec : codec relation = {
  shape=record_of [("parent",text.shape);("child",text.shape)] [];
  encode=(fun x -> JObj [("parent",JStr x.parent);("child",JStr x.child)])}
let result : codec packet = {
  shape=record_of [("datums",array_of evidence_codec.shape);("holdings",array_of placement_codec.shape);
         ("nodes",strings.shape);("edges",array_of relation_codec.shape);("openings",array_of evidence_codec.shape);
         ("origins",array_of placement_codec.shape);("recovery",boolean.shape)] [];
  encode=(fun x -> JObj [("datums",arr evidence_codec.encode x.datums);("holdings",arr placement_codec.encode x.holdings);
        ("nodes",strings.encode x.nodes);("edges",arr relation_codec.encode x.edges);("openings",arr evidence_codec.encode x.openings);
        ("origins",arr placement_codec.encode x.origins);("recovery",JBool x.recovery)])}

let spec : specification history submitted = {
  title="uploads"; extent="Saved and completed work while delivery is busy. Lost responses on one small contribution, one missing unit on a four-node path";
  input={shape=record_of [("vehicles",strings.shape);("failFirst",boolean.shape);("age",integer.shape)] [];
    encode=(fun x -> JObj [("vehicles",strings.encode x.changes);("failFirst",JBool x.lose_first);("age",JInt x.age)])};
  output={shape=record_of [("times",array_of integer.shape);("pending",array_of boolean.shape);("vehicles",strings.shape);("packets",array_of result.shape)] [];
    encode=(fun o -> JObj [("times",arr JInt o.times);("pending",arr JBool o.pending);("vehicles",strings.encode o.vehicles);("packets",arr result.encode o.packets)])};
  valid=obeys; answer=attempts; unique=unique;
  fixtures=[("both",both);("lost",lost);("fresh",{lost with age=0});("before-horizon",{lost with age=12});
    ("at-horizon",{lost with age=15});("short-window",{lost with age=22});("overdue",{lost with age=31})];
  controls=[("distinct opportunities",retry_at 12 = 15000 && retry_at 22 = 7000 && retry_at 30 = 150000);
    ("refuse an early resend",not (obeys lost {(attempts lost) with times=[0;149999]}));
    ("a transport acknowledgement is not a witness",not (obeys both {(attempts both) with pending=[true;false]}));
    ("both due submissions must leave",not (obeys both {(attempts both) with vehicles=[first]; packets=[content 0 first]}));
    ("two copies of A cannot stand in for A and B",not (obeys both (attempts lost)));
    ("the retry must offer the original placement",not (obeys lost
      {(attempts lost) with packets=[content 30 first;{(content 30 first) with holdings=[location second]}]}))
  ]
}

let transmitted (x:history) (o:submitted) =
  o.vehicles = vehicles x && o.packets = L.map (content x.age) o.vehicles && o.times = times x
let laws : list (clause history submitted) = [
  {requirement=Ears.r_7_9_5;enabled=(fun _ -> true);
   holds=(fun x o -> o.pending = L.map (fun _ -> true) x.changes);
   violate=(fun _ o -> {o with pending=false::o.pending})};
  {requirement=Ears.r_7_7_5;enabled=(fun x -> not x.lose_first);
   holds=transmitted;violate=(fun _ o -> {o with vehicles=first::o.vehicles})};
  {requirement=Ears.r_7_7_9;enabled=(fun x -> x.lose_first);
   holds=transmitted;violate=(fun _ o -> {o with times=0::o.times})}]
module T = FStar.Tactics
let complete (x:history) (o:submitted) : Lemma
  (requires (clauses_hold laws x o)) (ensures (obeys x o)) =
  assert (clauses_hold laws x o ==> obeys x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%transmitted;`%obeys;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
let consistent (x:history) : Lemma
  (ensures (clauses_hold laws x (attempts x))) =
  assert (clauses_hold laws x (attempts x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%transmitted;`%attempts;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
