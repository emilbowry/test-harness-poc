module Retries
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* Each trace has exactly one unfulfilled obligation. A disconnect and
   reconnection is supplied to the planner as a retry reset. *)
type request = | Join | Provisional | Repair
type tick = { at_ms:int; reset:bool; joined:bool }
type raw_trial = { kind:request; calls:list tick }
let has_joined_calls (ts:list tick) = L.existsb (fun (t:tick) -> t.joined) ts
let has_reset_calls (ts:list tick) = L.existsb (fun (t:tick) -> t.reset) ts
type trial = x:raw_trial{has_joined_calls x.calls ==> x.kind == Join}

let backoff (delay:int) = if delay >= 32000 then 64000 else delay + delay
let restarts (kind:request) (t:tick) = t.reset && kind <> Provisional
let eligible (kind:request) (t:tick) (due:int) =
  not t.joined && (t.at_ms >= due || restarts kind t)

(* Count the observed matching requests at every opportunity. A wrong
   identity or an extra packet is outside the allowed observation. *)
let rec schedule (kind:request) (due delay:int) (ts:list tick) (offers:list int)
  : Tot bool (decreases ts) =
  match ts, offers with
  | [],[] -> true
  | t::tail,n::rest ->
    if eligible kind t due then
      let wait = if restarts kind t then 1000 else delay in
      n = 1 && schedule kind (t.at_ms + wait) (backoff wait) tail rest
    else n = 0 && schedule kind due delay tail rest
  | _ -> false

let rec advance (kind:request) (due delay:int) (ts:list tick)
  : Tot (out:list int{schedule kind due delay ts out}) (decreases ts) =
  match ts with
  | [] -> []
  | t::tail ->
    if not (eligible kind t due) then 0 :: advance kind due delay tail
    else if restarts kind t then 1 :: advance kind (t.at_ms+1000) 2000 tail
    else 1 :: advance kind (t.at_ms+delay) (backoff delay) tail

let rec unique (kind:request) (due delay:int) (ts:list tick) (v w:list int)
  : Lemma (requires (schedule kind due delay ts v /\ schedule kind due delay ts w))
          (ensures (v == w)) (decreases ts) =
  match ts,v,w with
  | t::tail,_::vs,_::ws ->
    if eligible kind t due then
      let wait = if restarts kind t then 1000 else delay in
      unique kind (t.at_ms+wait) (backoff wait) tail vs ws
    else unique kind due delay tail vs ws
  | _ -> ()

let obeys (x:trial) (result:list int) = schedule x.kind 0 1000 x.calls result
let offer (x:trial) : o:list int{obeys x o} = advance x.kind 0 1000 x.calls
let deterministic (x:trial) (v w:list int)
  : Lemma (requires (obeys x v /\ obeys x w)) (ensures (v == w)) =
  unique x.kind 0 1000 x.calls v w

let label (k:request) = match k with Join -> "join" | Provisional -> "prefix" | Repair -> "repair"
let clock : codec tick = {
  shape=record_of [("at",integer.shape);("reset",boolean.shape);("joined",boolean.shape)] [];
  encode=(fun t -> JObj [("at",JInt t.at_ms);("reset",JBool t.reset);("joined",JBool t.joined)])
}
let input : codec trial = {
  shape=record_of [("kind",text.shape);("calls",array_of clock.shape)] [];
  encode=(fun (x:trial) -> JObj [("kind",JStr (label x.kind));("calls",arr clock.encode x.calls)])
}

let at (ms:int) : tick = {at_ms=ms;reset=false;joined=false}
let deadlines_raw = L.map at [0;999;1000;2999;3000;6999;7000;14999;15000;30999;31000;
                         62999;63000;126999;127000;190999;191000]
let reconnect_raw = [at 0; at 1000; {at_ms=1250;reset=true;joined=false};
                 at 2249; at 2250; at 2999; at 3000; at 4250]
let deadlines : ts:list tick{not (has_joined_calls ts)} =
  assert_norm (not (has_joined_calls deadlines_raw)); deadlines_raw
let reconnect : ts:list tick{not (has_joined_calls ts)} =
  assert_norm (not (has_joined_calls reconnect_raw)); reconnect_raw
let membership = [at 0; {at_ms=1000;reset=false;joined=true}; {at_ms=3000;reset=true;joined=true}]
let cases (k:request) : list (string & trial) =
  [(label k ^ "/deadlines",{kind=k;calls=deadlines});
   (label k ^ "/reset",{kind=k;calls=reconnect})]

(* Keep the real offer counts separate from unwanted work and misdirected
   requests. A wrong identifier cannot be turned into a missed deadline. *)
type observation = {counts:list int; foreign:list string; submitted:list string; other:list string}
let valid (x:trial) (o:observation) =
  obeys x o.counts && o.foreign=[] && o.submitted=[] && o.other=[]
let answer (x:trial) : o:observation{valid x o} =
  {counts=offer x;foreign=[];submitted=[];other=[]}
let one (x:trial) (o p:observation) : Lemma
  (requires (valid x o /\ valid x p)) (ensures (o == p)) = deterministic x o.counts p.counts
let has_joined (x:trial) = has_joined_calls x.calls
let has_reset (x:trial) = has_reset_calls x.calls
let spec : specification trial observation = {
  title="retry";
  extent="Attempt counts at the first opportunity and both sides of each retry deadline through a repeated 64 second interval, reset after two attempts and successful join.";
  input=input; output={shape=record_of [("counts",array_of integer.shape);("foreign",array_of text.shape);
    ("submitted",array_of text.shape);("other",array_of text.shape)] [];
    encode=(fun o -> JObj [("counts",arr JInt o.counts);("foreign",arr JStr o.foreign);
        ("submitted",arr JStr o.submitted);("other",arr JStr o.other)])};
  valid=valid; answer=answer; unique=one;
  controls=[
    ("inclusive deadlines and repeated cap", offer {kind=Join;calls=deadlines} =
        [1;0;1;0;1;0;1;0;1;0;1;0;1;0;1;0;1]);
    ("prefix clock survives reset", offer {kind=Provisional;calls=reconnect} = [1;1;0;0;0;0;1;0]);
    ("gap retry restarts", offer {kind=Repair;calls=reconnect} = [1;1;1;0;1;0;0;1]);
    ("join retry restarts", offer {kind=Join;calls=reconnect} = [1;1;1;0;1;0;0;1]);
    ("confirmed membership discharges join", offer {kind=Join;calls=membership} = [1;0;0]);
    ("provisional deadline schedule", offer {kind=Provisional;calls=deadlines} =
        [1;0;1;0;1;0;1;0;1;0;1;0;1;0;1;0;1])
  ];
  fixtures=cases Join @ cases Provisional @ cases Repair @ [("join/confirmed",{kind=Join;calls=membership})]
}

module T = FStar.Tactics
let timing (x:trial) (o:observation) = obeys x o.counts
let missed (_:trial) (o:observation) = {o with counts=(-1)::o.counts}
let target (_:trial) (o:observation) = o.foreign=[]
let foreign (_:trial) (o:observation) = {o with foreign=["different-workflow"]}
let laws : list (clause trial observation) = [
  {requirement=Ears.r_7_6_5;enabled=(fun (x:trial) -> x.kind=Provisional);holds=(fun _ o -> o.submitted=[]);
   violate=(fun _ o -> {o with submitted=["unwitnessed-opening"]})};
  {requirement=Ears.r_7_6_20;enabled=(fun (x:trial) -> x.kind=Join);holds=target;violate=foreign};
  {requirement=Ears.r_7_6_21;enabled=(fun (x:trial) -> x.kind=Join && has_joined x);holds=timing;violate=missed};
  {requirement=Ears.r_7_6_22;enabled=(fun (x:trial) -> x.kind=Provisional);holds=target;violate=foreign};
  {requirement=Ears.r_7_7_10;enabled=(fun (_:trial) -> true);
   holds=(fun (x:trial) o -> o.other=[] && (x.kind=Provisional || o.submitted=[]) && (x.kind<>Repair || target x o));
   violate=(fun _ o -> {o with other=["unexpected-offer"]})};
  {requirement=Ears.r_7_7_11;enabled=(fun (x:trial) -> not (has_joined x) && not (has_reset x));holds=timing;violate=missed};
  {requirement=Ears.r_7_7_12;enabled=(fun (x:trial) -> not (has_joined x) && has_reset x && x.kind=Provisional);holds=timing;violate=missed};
  {requirement=Ears.r_7_7_13;enabled=(fun (x:trial) -> not (has_joined x) && has_reset x && x.kind<>Provisional);holds=timing;violate=missed}
]
let complete (x:trial) (o:observation) : Lemma
  (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (x:trial) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let projection = distinguish spec laws complete consistent
