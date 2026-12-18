module Coordination
open Conformance
open FStar.List.Tot

type opening = { interrupted:bool; retry:bool; observations:nat }
type retained = { inspections:list string; requests:list string; joined:list string }
let prior = "vehicle-b"
let target = "vehicle-a"
let committed (x:opening) = not x.interrupted || x.retry
let durable (x:opening) (o:retained) =
  o.inspections = (if committed x then [target] else []) @ (if x.interrupted then [prior] else []) &&
  o.requests = (if committed x && x.observations = 0 then [target] else []) @
               (if x.interrupted then [prior] else []) &&
  o.joined = (if x.observations > 0 && committed x then [target] else [])
let after_restart (x:opening) : o:retained{durable x o} =
  let base = if x.interrupted then [prior] else [] in
  let held = if committed x then [target] else [] in
  {inspections=held @ base;requests=if x.observations = 0 then held @ base else base;
   joined=if x.observations = 0 then [] else held}
let exclusive (x:opening) (y z:retained)
  : Lemma (requires (durable x y /\ durable x z)) (ensures y == z) = ()
let standard = {interrupted=false;retry=false;observations=0}
let abort = {standard with interrupted=true}
let repeated = {abort with retry=true}
let checkout : specification opening retained = {
  title="checkout";extent="Provisional membership across rollback, retry, duplicate membership observations and reopen";
  input={shape=record_of [("interrupted",boolean.shape);("retry",boolean.shape);("observations",integer.shape)] [];
    encode=(fun x -> JObj [("interrupted",JBool x.interrupted);("retry",JBool x.retry);
                            ("observations",JInt x.observations)])};
  output={shape=record_of [("inspections",array_of text.shape);("requests",array_of text.shape);("joined",array_of text.shape)] [];
    encode=(fun o -> JObj [("inspections",arr JStr o.inspections);("requests",arr JStr o.requests);
                            ("joined",arr JStr o.joined)])};
  valid=durable;answer=after_restart;unique=exclusive;
  fixtures=[("provisional",standard);("abort",abort);("retry",repeated);
            ("joined",{repeated with observations=1});("replay",{repeated with observations=2})];
  controls=[
    ("no orphan request",not (durable abort {(after_restart abort) with requests=[prior;target]}));
    ("preserve unrelated work",not (durable abort {inspections=[];requests=[];joined=[]}));
    ("retry retains one copy",not (durable repeated {(after_restart repeated) with inspections=[prior;target;target]}))
  ]
}

type event = | Online | Offline | ChangeTab
(* Tab changes while a preparation failure backoff is active are excluded from
   this deterministic schedule: 7.7.6 permits earlier opportunities while 7.7.8
   constrains tab switches on normal scheduled delivery without resetting timers. *)
type trial = {
  failure:bool;
  resume_first:bool;
  offline_ms:pos;
  reports:(rs:list event{not (failure && mem ChangeTab rs)})
}
type outcome = { suspended_attempts:list string; retained:list string; offers:list int }
(* Input reports follow the initial online edge. Each distinct loss
   lasts for the supplied interval, either side of the outstanding timer. *)
let rec restoration (offline_ms:pos) (online:bool) (elapsed:int) (es:list event) : Tot (list int) (decreases es) =
  match es with
  | [] -> []
  | Offline::tl -> restoration offline_ms false (if online then elapsed + offline_ms else elapsed) tl
  | Online::tl -> (if online then [] else [elapsed]) @ restoration offline_ms true elapsed tl
  | ChangeTab::tl -> restoration offline_ms online elapsed tl
let reconnect (x:trial) = restoration x.offline_ms true 0 x.reports <> []
let failed (x:trial) = x.failure && not (mem Offline x.reports)
let initial (x:trial) : list int = if x.failure then [] else [0]
let later (x:trial) : list int =
  if mem Offline x.reports then restoration x.offline_ms true 0 x.reports
  else if failed x then [5000] else [1000]
let timely (x:trial) (o:outcome) =
  o.suspended_attempts = [] && o.retained = [target] && o.offers = initial x @ later x
let retry (x:trial) : o:outcome{timely x o} =
  let first = if x.failure then [] else [0] in
  let following = if mem Offline x.reports then restoration x.offline_ms true 0 x.reports
                  else if x.failure then [5000] else [1000] in
  {suspended_attempts=[];retained=[target];offers=first @ following}
let unique (x:trial) (y z:outcome)
  : Lemma (requires (timely x y /\ timely x z)) (ensures y == z) = ()
let label = function Online -> "online" | Offline -> "offline" | ChangeTab -> "changeTab"
let due = {failure=false;resume_first=false;offline_ms=6000;reports=[]}
let opportunity = {due with reports=[Offline;Online]}
let stopped = {due with reports=[Online;Offline]}
let delivery : specification trial outcome = {
  title="delivery";extent="Unanswered membership offers at controlled times across ordered path edges, tab switches, start order and preparation errors";
  input={shape=record_of [("failure",boolean.shape);("resumeFirst",boolean.shape);("offlineMS",integer.shape);("reports",array_of text.shape)] [];
    encode=(fun x -> JObj [("failure",JBool x.failure);("resumeFirst",JBool x.resume_first);("offlineMS",JInt x.offline_ms);("reports",arr (fun e -> JStr (label e)) x.reports)])};
  output={shape=record_of [("suspendedAttempts",array_of text.shape);("retained",array_of text.shape);("offers",array_of integer.shape)] [];
    encode=(fun o -> JObj [("suspendedAttempts",arr JStr o.suspended_attempts);
      ("retained",arr JStr o.retained);("offers",arr JInt o.offers)])};
  valid=timely;answer=retry;unique=unique;
  fixtures=[("due",due);("duplicate",{due with reports=[Online;Online]});("tabs",{due with reports=[ChangeTab]});
    ("early-reconnect",{opportunity with offline_ms=250});("reconnect",opportunity);("duplicate-offline",{due with reports=[Offline;Offline;Online]});
    ("planFailure",{due with failure=true});("wake",{opportunity with failure=true});
    ("suspended",stopped);("still-offline",{due with reports=[Offline;Offline]});
    ("twice",{due with reports=[Offline;Online;Offline;Online]});
    ("resume-before-start",{due with resume_first=true});
    ("resume-before-failure",{due with resume_first=true;failure=true})];
  controls=[("do not postpone reconnect",not (timely opportunity (retry due)));
    ("remaining offline is not a reconnect",not (reconnect stopped) && (retry stopped).offers = [0]);
    ("two real recoveries",(retry {due with reports=[Offline;Online;Offline;Online]}).offers = [0;6000;12000]);
    ("suspension excludes offers",not (timely stopped {(retry stopped) with suspended_attempts=[target]}));
    ("do not reset on duplicate",not (timely {due with reports=[Online]} (retry opportunity)));
    ("a retry cannot lose its inspection",not (timely due {(retry due) with retained=[]}))]
}

module T = FStar.Tactics
module L = FStar.List.Tot
let checkout_laws : list (clause opening retained) = [
  {requirement=Ears.r_7_2_9;enabled=committed;
   holds=(fun x o -> (x.retry || o.inspections = [target]) &&
      o.requests = (if x.observations = 0 then [target] else []) @ (if x.interrupted then [prior] else []) &&
      (x.retry || o.joined = (if x.observations > 0 then [target] else [])));
   violate=(fun _ o -> {o with requests=target::o.requests})};
  {requirement=Ears.r_7_2_14;enabled=(fun x -> not (committed x));
   holds=(fun _ o -> o.inspections = [prior] && o.requests = [prior] && o.joined = []);
   violate=(fun _ o -> {o with requests=[prior;target]})};
  {requirement=Ears.r_7_2_15;enabled=(fun x -> x.retry);
   holds=(fun x o -> o.inspections = [target] @ (if x.interrupted then [prior] else []) &&
      o.joined = (if x.observations > 0 then [target] else []));
   violate=(fun _ o -> {o with inspections=target::o.inspections})}]
let checkout_complete (x:opening) (o:retained) : Lemma
  (requires (clauses_hold checkout_laws x o)) (ensures (durable x o)) =
  assert (clauses_hold checkout_laws x o ==> durable x o) by
    (T.norm [iota;zeta;delta_only [`%checkout_laws;`%committed;`%durable;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
let checkout_consistent (x:opening) : Lemma
  (ensures (clauses_hold checkout_laws x (after_restart x))) =
  assert (clauses_hold checkout_laws x (after_restart x)) by
    (T.norm [iota;zeta;delta_only [`%checkout_laws;`%committed;`%after_restart;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()

let loss (x:trial) = mem Offline x.reports
let tabs (x:trial) = not (loss x || failed x) && mem ChangeTab x.reports
let repeated_status (x:trial) = not (loss x || failed x || tabs x) && mem Online x.reports
let scheduled (x:trial) = not (loss x || failed x || tabs x || repeated_status x)
let late (_:trial) (o:outcome) = {o with offers=(-1)::o.offers}
let preserved (o:outcome) = o.retained = [target] && o.suspended_attempts = []
let delivery_laws : list (clause trial outcome) = [
  {requirement=Ears.r_7_7_1;enabled=loss;
   holds=(fun x o -> o.suspended_attempts=[] && (reconnect x || o.offers=initial x));
   violate=(fun _ o -> {o with suspended_attempts=[target]})};
  {requirement=Ears.r_7_7_2;enabled=loss;holds=(fun _ o -> o.retained=[target]);
   violate=(fun _ o -> {o with retained=[]})};
  {requirement=Ears.r_7_7_3;enabled=(fun x -> loss x && reconnect x);
   holds=(fun x o -> o.offers = initial x @ restoration x.offline_ms true 0 x.reports);violate=late};
  {requirement=Ears.r_7_7_4;enabled=repeated_status;
   holds=(fun _ o -> preserved o && o.offers=[0;1000]);violate=late};
  {requirement=Ears.r_7_7_6;enabled=failed;
   holds=(fun _ o -> preserved o && o.offers=[5000]);violate=late};
  {requirement=Ears.r_7_7_7;enabled=scheduled;
   holds=(fun _ o -> preserved o && o.offers=[0;1000]);violate=late};
  {requirement=Ears.r_7_7_8;enabled=tabs;
   holds=(fun _ o -> preserved o && o.offers=[0;1000]);violate=late}]
let delivery_complete (x:trial) (o:outcome) : Lemma
  (requires (clauses_hold delivery_laws x o)) (ensures (timely x o)) =
  assert (clauses_hold delivery_laws x o ==> timely x o) by
    (T.norm [iota;zeta;delta_only [`%delivery_laws;`%timely;`%initial;`%later;`%preserved;
      `%loss;`%reconnect;`%failed;`%scheduled;`%tabs;`%repeated_status;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
let delivery_consistent (x:trial) : Lemma
  (ensures (clauses_hold delivery_laws x (retry x))) =
  assert (clauses_hold delivery_laws x (retry x)) by
    (T.norm [iota;zeta;delta_only [`%delivery_laws;`%retry;`%initial;`%later;`%preserved;
      `%loss;`%reconnect;`%failed;`%scheduled;`%tabs;`%repeated_status;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map;`%L.op_At]];
     T.smt ()); ()
