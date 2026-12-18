module HistoryOrder
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* Inputs are enumerated by ascending opaque workflow identifier. The
   independent protocol framer checks this precondition before any call.
   Arrival order is a separate sequence. The implementation receives it
   unchanged and the observer never sorts the response. *)
type work = {asset_id:string; is_local:bool; observed:bool; contributed:bool;
             opening:Availability.opening}
type batch = {worker:Availability.worker_query; online:bool; ordered:list work; arrivals:list nat}
type item = {identity:int;vehicle:string;local:bool}
type listing = {offline:list item;online_items:list item;completed:list item}

let rec received (ws:list work) (arrivals:list nat) (index:nat)
  : Tot (list (int * work)) (decreases ws) =
  match ws with
  | [] -> []
  | w::tl -> let rest = received tl arrivals (index+1) in
      if L.mem index arrivals then ((index <: int),w)::rest else rest

let matches (b:batch) (w:work) = w.opening.credit = Some b.worker.position
let ordered_group (b:batch) (local active:bool) : list item =
  L.concatMap (fun ((index:int),(w:work)) ->
    let available = if local then w.is_local else not w.is_local && b.online && w.observed in
    if available && matches b w = active && (active || local || w.contributed)
    then [{identity=index;vehicle=w.asset_id;local}] else []) (received b.ordered b.arrivals 0)
let valid (b:batch) (r:listing) =
  r.offline=ordered_group b true true && r.online_items=ordered_group b false true &&
  r.completed=ordered_group b true false @ ordered_group b false false
let answer (b:batch) : r:listing{valid b r} =
  {offline=ordered_group b true true;online_items=ordered_group b false true;
   completed=ordered_group b true false @ ordered_group b false false}
let unique (b:batch) (x y:listing) : Lemma
  (requires (valid b x /\ valid b y)) (ensures (x == y)) = ()

let work_codec : codec work = {
  shape=record_of [("vehicle",text.shape);("local",boolean.shape);("remote",boolean.shape);
    ("contributed",boolean.shape);("opening",Availability.opening_codec.shape)] [];
  encode=(fun x -> JObj [("vehicle",JStr x.asset_id);("local",JBool x.is_local);
    ("remote",JBool x.observed);("contributed",JBool x.contributed);
    ("opening",Availability.opening_codec.encode x.opening)])
}
let input : codec batch = {
  shape=record_of [("pin",Pin.policy.shape);("role",integer.shape);("online",boolean.shape);
    ("ordered",array_of work_codec.shape);("arrivals",array_of integer.shape)] [];
  encode=(fun x -> JObj [("pin",Pin.policy.encode x.worker.pin);("role",JInt x.worker.position);
    ("online",JBool x.online);("ordered",arr work_codec.encode x.ordered);("arrivals",arr JInt x.arrivals)])
}
let item_codec : codec item = {
  shape=record_of [("identity",integer.shape);("vehicle",text.shape);("local",boolean.shape)] [];
  encode=(fun i -> JObj [("identity",JInt i.identity);("vehicle",JStr i.vehicle);("local",JBool i.local)])
}
let output : codec listing = {
  shape=record_of [("offline",array_of item_codec.shape);("online",array_of item_codec.shape);
    ("completed",array_of item_codec.shape)] [];
  encode=(fun r -> JObj [("offline",arr item_codec.encode r.offline);
    ("online",arr item_codec.encode r.online_items);("completed",arr item_codec.encode r.completed)])
}
let admit_work (vehicle:string) (held observed contributed:bool) (phase:int) : work =
  {asset_id=vehicle;is_local=held;observed;contributed;
   opening=Availability.record ("owner-" ^ vehicle) Availability.epoch (Some phase)}
let mixed : batch = {
  worker={pin=Pins.sample;position=0};online=true;
  ordered=[admit_work "vehicle-c" false true true 1;admit_work "vehicle-e" true false false 1;
           admit_work "vehicle-a" true true true 0;admit_work "vehicle-d" false true true 1;
           admit_work "vehicle-b" true true true 1;admit_work "vehicle-f" true false false 0];
  arrivals=[5;4;3;2;1;0]
}
let later = {mixed with worker={pin=Pins.sample;position=1}}
let fixtures = [
  ("reverse-arrival",mixed);
  ("interleaved-arrival",{mixed with arrivals=[3;5;1;4;0;2]});
  ("offline",{mixed with online=false});
  ("later-role",later);
  ("later-role-remote-order",{later with arrivals=[3;0;4;2;1;5]})
]
let spec : specification batch listing = {
  title="historyOrder";extent="Local-first ordering within each history section for overlapping admitted and observed workflows";
  input;output;valid;answer;unique;fixtures;
  controls=[
    ("completed group keeps local first even before lower remote identities",
      L.map (fun i -> i.identity) (answer mixed).completed=[1;4;0;3]);
    ("online order independent of arrival",L.map (fun i -> i.identity) (answer later).online_items=[0;3]);
    ("a local copy preempts the corresponding online observation",
      (answer mixed).online_items=[] && L.map (fun i -> i.identity) (answer mixed).offline=[2;5])]
}
let laws : list (clause batch listing) = [
  {requirement=Ears.r_3_6_10;enabled=(fun _ -> true);holds=valid;
   violate=(fun _ v -> {v with offline=L.rev v.offline;online_items=L.rev v.online_items;completed=L.rev v.completed})}
]
let complete (x:batch) (v:listing) : Lemma
  (requires clauses_hold laws x v) (ensures valid x v) = ()
let consistent (x:batch) : Lemma (ensures clauses_hold laws x (answer x)) = ()
let operation = distinguish spec laws complete consistent
