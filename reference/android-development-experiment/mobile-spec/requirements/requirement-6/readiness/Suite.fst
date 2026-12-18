module Suite
open Readiness
open Conformance
module T = FStar.Tactics
module L = FStar.List.Tot

let role (key:string) (propagate:bool) : Policy.stage =
  {key=key; grants={commit=true;propagate=propagate}}
let standard : Policy.pinned = {identity="policy-standard"; stages=[
    role "opening" true;role "service" false;role "checking" true]}
let reassigned : Policy.pinned = {identity="plain-review"; stages=[
    role "opening" true;role "service" false;role "checking" false]}
let renamed : Policy.pinned = {identity="renamed"; stages=[
    role "build" true;role "mend" false;role "audit" true]}
let renamed_plain : Policy.pinned = {identity="renamed-plain"; stages=[
    role "build" true;role "mend" false;role "audit" false]}
let prop_at_1 : Policy.pinned = {identity="prop-at-one"; stages=[
    role "opening" true;role "review" true;role "closing" false]}
let four_stage : Policy.pinned = {identity="four-stage"; stages=[
    role "opening" true;role "service" false;role "triage" false;role "audit" true]}

let panel : lot = {name="Cover";defect="Loose";copies=1;high=true;dispatch=false}
let pair = {panel with copies=2}
let light : lot = {name="Light";defect="Paint Chip";copies=1;high=false;dispatch=false}
let vehicle : lot = {name="Vehicle";defect="";copies=1;high=false;dispatch=true}
let plain_step : prior_record = {delta=1;decision_at_time=Plain}
let approved : prior_record = {delta=1;decision_at_time=Accepted}
let returned_step : prior_record = {delta=(-1);decision_at_time=Returned}
let check (w:worker_query) (roots:list int) (fs:list finding) =
  {worker=w; openings=roots; findings=fs; high_only=false}
let stage0 = check {pin=standard;position=0} [0]
let stage1 = check {pin=standard;position=1} [1;0]
let stage2 = check {pin=standard;position=2} [1;1;0]
let revisited = check {pin=standard;position=1} [1;1;(-1);0]
let retest = check {pin=standard;position=2} [1;1;(-1);1;0]
let filtered (s:inspection) = {s with high_only=true}
let work (target:lot) (prior:list prior_record) (reply:answer) =
  {target=target; prior=prior; extra=[]; reply=reply}
let split_lot (target:lot) (prior:list prior_record) (extra:list (list prior_record)) (reply:answer) =
  {target=target; prior=prior; extra=extra; reply=reply}
let repair (l:lot) = work l [plain_step]
let review (l:lot) = work l [plain_step;plain_step]
let grouped (reply:answer) = stage1 [repair pair reply]
let individual_pair (reply:answer) = stage2 [review pair reply]
let varied (w:worker_query) (reply:answer) =
  check w [1;1;0] [review pair reply]
let plain = varied {pin=reassigned;position=2}
let audit = varied {pin=renamed;position=2}
let audit_plain = varied {pin=renamed_plain;position=2}
let hidden_batch = filtered (stage1 [repair pair Draft; repair light Draft])
let mixed (answer:answer) = filtered (stage2 [review pair Pass; review light answer])
let dispatch (answer:answer) = stage2 [review panel Pass; review vehicle answer]
let returned (answer:answer) =
  revisited [work pair [plain_step;plain_step;approved] Unanswered;work light [plain_step;plain_step;returned_step] answer]
let recheck (answer:answer) =
  retest [work pair [plain_step;plain_step;approved] Unanswered;work light [plain_step;plain_step;returned_step;plain_step] answer]
let split_group (answer:answer) =
  revisited [split_lot pair [plain_step;plain_step] [[approved];[returned_step]] answer]
let split_due_first (answer:answer) =
  retest [split_lot pair [plain_step;plain_step] [[returned_step;plain_step];[approved]] answer]
let split_due_second (answer:answer) =
  retest [split_lot pair [plain_step;plain_step] [[approved];[returned_step;plain_step]] answer]
let cases : list (string * inspection) = [
  ("empty/stage-0",stage0 []);
  ("empty/stage-1",stage1 []);
  ("empty/stage-2",stage2 []);
  ("stage-0/two-saved-one-filtered",filtered (stage0 [work panel [] Draft;work light [] Draft]));
  ("stage-1/unanswered",grouped Unanswered);
  ("stage-1/saved",grouped Draft);
  ("selection/two-saved-on-one-linked-path",grouped TwoDrafts);
  ("stage-1/pending-zero",grouped Complete);
  ("stage-1/peer-response",grouped PeerRepair);
  ("selection/one-placement-answers-group",grouped OneRepair);
  ("stage-1/split",stage1 [repair panel PeerRepair;repair light Unanswered]);
  ("stage-1/hidden-due",filtered (stage1 [repair pair Draft;repair light Unanswered]));
  ("stage-1/peer-and-saved",filtered (stage1 [repair pair PeerRepair;repair light Draft]));
  ("stage-1/batch-across-filter",hidden_batch);
  ("stage-1/previous-repair-before-fail",returned Unanswered);
  ("stage-1/answered-again",returned Complete);
  ("stage-1/split-lot-unanswered",split_group Unanswered);
  ("stage-1/split-lot-one-repair",split_group OneRepair);
  ("stage-2/linked-unanswered",individual_pair Unanswered);
  ("stage-2/linked-fail",individual_pair Fail);
  ("selection/one-verdict-leaves-other-placement",individual_pair OneVerdict);
  ("stage-2/split-lot-due-first-answered",split_due_first OneVerdict);
  ("stage-2/split-lot-due-second-missed",split_due_second OneVerdict);
  ("stage-2/split-lot-due-second-answered",split_due_second PeerPass);
  ("stage-2/pending-and-hidden-due",mixed Unanswered);
  ("stage-2/pending-and-colleague",mixed PeerFail);
  ("stage-2/colleague-pass",individual_pair PeerPass);
  ("stage-2/saved-on-reviewed-visit",filtered (stage2 [review panel Pass;work light [] Draft]));
  ("stage-2/private-on-due",individual_pair Draft);
  ("selection/peer-without-verdict",individual_pair PeerPlain);
  ("grants/plain-group",plain PeerPlain);
  ("grants/plain-group-unanswered",plain Unanswered);
  ("grants/group-pending-zero",plain Complete);
  ("grants/group-saved",plain Draft);
  ("selection/plain-one-placement",plain OneRepair);
  ("selection/renamed-propagating-plain",audit PeerPlain);
  ("grants/renamed-plain",audit_plain PeerPlain);
  ("grants/renamed-propagating-verdict",audit PeerPass);
  ("selection/vehicle-due",dispatch Unanswered);
  ("selection/vehicle-needs-verdict",dispatch PeerPlain);
  ("selection/vehicle-failed",dispatch PeerFail);
  ("stage-2/prior-verdict-expired",recheck Unanswered);
  ("stage-2/new-verdict",recheck Pass);
  ("capability/stage-1-propagating-plain",check {pin=prop_at_1;position=1} [1;0] [repair pair PeerPlain]);
  ("capability/stage-1-propagating-pass",check {pin=prop_at_1;position=1} [1;0] [repair pair PeerPass]);
  ("capability/stage-3-propagating-plain",check {pin=four_stage;position=3} [1;1;1;0] [work pair [plain_step;plain_step;approved] PeerPlain]);
  ("capability/stage-3-propagating-pass",check {pin=four_stage;position=3} [1;1;1;0] [work pair [plain_step;plain_step;approved] PeerPass])
]

let reply_name (a:answer) =
  match a with
  | Unanswered -> "none" | Draft -> "save" | TwoDrafts -> "save-twice" | Complete -> "complete"
  | Pass -> "pass" | Fail -> "fail" | PeerRepair -> "repair"
  | PeerPass -> "peer-pass" | PeerFail -> "peer-fail" | PeerPlain -> "plain"
  | OneRepair -> "one-repair" | OneVerdict -> "one-pass"
let prior_value (p:prior_record) =
  let verdict = match p.decision_at_time with Plain -> "" | Accepted -> "pass" | Returned -> "fail" in
  JObj [("delta",JInt p.delta);("verdict",JStr verdict)]
let entry (f:finding) =
  let l = f.target in
  JObj [("name",JStr l.name);("copies",JInt l.copies);("defect",JStr l.defect);
        ("severity",JStr (if l.high then "high" else "low"));("dispatch",JBool l.dispatch);
        ("prior",arr prior_value f.prior);("extra",arr (arr prior_value) f.extra);("reply",JStr (reply_name f.reply))]
let prior_list_shape = array_of (record_of [("delta",integer.shape);("verdict",text.shape)] [])
let entry_shape = record_of [("name",text.shape);("copies",integer.shape);("defect",text.shape);
         ("severity",text.shape);("dispatch",boolean.shape);
         ("prior",prior_list_shape);("extra",array_of prior_list_shape);("reply",text.shape)] []
let input : codec inspection = {
  shape=record_of [("pin",Pin.policy.shape);("role",integer.shape);("openings",array_of integer.shape);
    ("lots",array_of entry_shape);("highOnly",boolean.shape)] [];
  encode=(fun x -> JObj [("pin",Pin.policy.encode x.worker.pin);("role",JInt x.worker.position);("openings",arr JInt x.openings);
    ("lots",arr entry x.findings);("highOnly",JBool x.high_only)])
}

let plan_shape = record_of [("initialReady",boolean.shape);("visible",boolean.shape);("ready",boolean.shape);
      ("individual",boolean.shape);("saved",array_of text.shape);("severities",array_of text.shape);
      ("shown",integer.shape);("total",integer.shape)] []
let change_shape = record_of [("signed",boolean.shape);("button",boolean.shape);
      ("drafts",array_of text.shape);("copies",array_of integer.shape);("preserved",boolean.shape)] []
let encode_plan (p:plan) = JObj [("initialReady",JBool p.initial_ready);("visible",JBool p.visible);("ready",JBool p.ready_now);
     ("individual",JBool p.individual_review);("saved",arr JStr p.saved);("severities",arr JStr p.severities);
     ("shown",JInt p.shown);("total",JInt p.available)]
let encode_change (c:change) = JObj [("signed",JBool c.signed);("button",JBool c.button_shown);
     ("drafts",arr JStr c.draft_results);("copies",arr JInt c.copies);("preserved",JBool c.preserved)]
let output : codec observation = {
  shape=record_of [("before",plan_shape);("first",change_shape);
       ("reopened",change_shape);("repeated",change_shape)] [];
  encode=(fun o -> JObj [("before",encode_plan o.before);("first",encode_change o.initial_result);
          ("reopened",encode_change o.reopened);("repeated",encode_change o.repeated)])
}

let has (answer:answer) (x:inspection) = L.existsb (fun f -> f.reply = answer) x.findings
let group (x:inspection) = not (individual x)
let any_due (x:inspection) = L.existsb (due x) x.findings
let group_batch (x:inspection) = group x && ready x && drafts x <> []
let spec : specification inspection observation = {
  title="reviewVisit";
  extent="Offline testing Work Surface and local sign-off command for an admitted visit. Supplied peer evidence and prior visits, actual Save and pending decisions, then SQLite reopen and repeat. Selection cases are operation probes.";
  input=input;output=output;
  valid=valid;answer=witness;unique=unique;
  controls=[
    ("a plain delta answers group review but cannot replace a verdict",
        ready (plain PeerPlain) && not (ready (individual_pair PeerPlain)) &&
        ready (audit_plain PeerPlain) && not (ready (audit PeerPlain)));
    ("individual review still needs a delta at every placement",
        ready (plain OneRepair) && ready (plain Draft) && ready (plain Complete) &&
        not (ready (individual_pair OneVerdict)) && not (ready (individual_pair Draft)));
    ("a saved response answers a group",ready (grouped Draft));
    ("every hidden group still counts",not (ready (mixed Unanswered)));
    ("saved list represents linked placements once",(witness hidden_batch).before.saved =
      ["Cover · Loose";"Light · Paint Chip"]);
    ("distinct notes can have the same path",(witness (grouped TwoDrafts)).before.saved =
      ["Cover · Loose";"Cover · Loose"]);
    ("different duties on a pair",ready (grouped OneRepair) && not (ready (individual_pair OneVerdict)));
    ("dispatch requires a verdict",not (ready (dispatch PeerPlain)) && ready (dispatch PeerFail));
    ("a colleague can answer",not (prior_ready (mixed PeerFail)) && ready (mixed PeerFail));
    ("a prior answer cannot discharge new work",not (ready (recheck Unanswered)) && ready (recheck Pass));
    ("pending zero on confirmation",(witness hidden_batch).initial_result.draft_results = ["pending 0";"pending 0"]);
    ("propagating non-ordinal-two stage requires individual verdict",
        (let s1 = check {pin=prop_at_1;position=1} [1;0] [repair pair PeerPlain] in
         let s1p = check {pin=prop_at_1;position=1} [1;0] [repair pair PeerPass] in
         individual s1 && not (ready s1) && ready s1p));
    ("heterogeneous copies in one lot follow independent per-copy phases",
        not (ready (split_group Unanswered)) && ready (split_group OneRepair) &&
        ready (split_due_first OneVerdict) && not (ready (split_due_second OneVerdict)) &&
        ready (split_due_second PeerPass));
    ("exact witness anchors for blocked and ready lots",
        (witness (grouped Unanswered)).before.ready_now = false &&
        (witness (grouped Unanswered)).initial_result.button_shown = true &&
        (witness hidden_batch).before.shown = 1 && (witness hidden_batch).before.available = 2 &&
        (witness hidden_batch).initial_result.signed = true &&
        (witness hidden_batch).initial_result.copies = [2;1])
  ];
  fixtures=cases
}

(* The starting plan and the later decision have separate observations.
   A private draft remains in the data even though individual review
   forbids using the group action. *)
let start_law (x:inspection) (o:observation) =
  o.before.initial_ready = prior_ready x && o.before.visible &&
  o.before.shown = L.length (displayed x) && o.before.available = L.length (rows x)
let later_law (x:inspection) (o:observation) =
  o.before.ready_now = ready x &&
  (ready x || (result_law x o.initial_result && o.initial_result.button_shown &&
     o.reopened = o.initial_result && o.repeated = o.initial_result))
let projected_titles (x:inspection) (o:observation) = o.before.saved = L.map titles (drafts x)
let projected_severity (x:inspection) (o:observation) = o.before.severities = L.map severity (drafts x)
let review_law (x:inspection) (o:observation) =
  o.before.individual_review = individual x
let started_again (x:inspection) = L.existsb (fun d -> d < 0) x.openings
let initial (r:rule) (enabled:inspection -> Tot bool) : clause inspection observation =
  {requirement=r;enabled;holds=start_law;
   violate=(fun _ o -> {o with before={o.before with initial_ready=not o.before.initial_ready}})}
let decision_law (r:rule) (enabled:inspection -> Tot bool) : clause inspection observation =
  {requirement=r;enabled;holds=later_law;
   violate=(fun _ o -> {o with before={o.before with ready_now=not o.before.ready_now}})}
let recorded (r:rule) (enabled:inspection -> Tot bool) : clause inspection observation =
  {requirement=r;enabled;holds=(fun x o -> result_law x o.initial_result);
   violate=(fun _ o -> let wrong = {o.initial_result with signed=not o.initial_result.signed} in
      {o with initial_result=wrong;reopened=wrong;repeated=wrong})}
let unanswered (x:inspection) = individual x && not (ready x) && drafts x = []
let plain_reply (x:inspection) = L.existsb (fun f ->
  due x f && later_delta_on_each x f && not (is_verdict f.reply)) x.findings
let visit_laws : list (clause inspection observation) = [
  initial Ears.r_6_5_1 (fun x -> group x && not (started_again x));
  initial Ears.r_6_5_5 (fun x -> individual x && not (started_again x));
  initial Ears.r_6_9_9 (fun x -> group x && started_again x);
  initial Ears.r_6_9_10 (fun x -> individual x && started_again x);
  decision_law Ears.r_6_5_2 (fun x -> group x && ready x && any_due x);
  decision_law Ears.r_6_5_3 (fun x -> group x && not (ready x));
  decision_law Ears.r_6_5_4 (fun x -> individual x && not (ready x) && drafts x <> []);
  decision_law Ears.r_6_5_6 (fun x -> unanswered x && not (plain_reply x));
  decision_law Ears.r_6_5_7 (fun x -> unanswered x && plain_reply x);
  decision_law Ears.r_6_5_8 (fun x -> individual x && ready x && not (prior_ready x));
  decision_law Ears.r_6_5_9 (fun x -> individual x && ready x && prior_ready x);
  decision_law Ears.r_6_5_11 (fun x -> group x && ready x && not (any_due x));
  {requirement=Ears.r_6_5_12;enabled=(fun _ -> true);holds=review_law;
   violate=(fun _ o -> {o with before={o.before with individual_review=not o.before.individual_review}})};
  recorded Ears.r_6_6_1 (fun x -> ready x && drafts x = []);
  {requirement=Ears.r_6_6_2_1;enabled=(fun _ -> true);holds=projected_titles;
   violate=(fun _ o -> {o with before={o.before with saved="wrong"::o.before.saved}})};
  {requirement=Ears.r_6_6_2_2;enabled=(fun _ -> true);holds=projected_severity;
   violate=(fun _ o -> {o with before={o.before with severities="wrong"::o.before.severities}})};
  recorded Ears.r_6_6_8 (fun x -> ready x && drafts x <> []);
  {requirement=Ears.r_6_6_11;enabled=ready;holds=(fun _ o -> not o.initial_result.button_shown);
   violate=(fun _ o -> let wrong = {o.initial_result with button_shown=true} in
     {o with initial_result=wrong;reopened=wrong;repeated=wrong})};
  {requirement=Ears.r_6_6_12;enabled=ready;holds=(fun _ o -> o.reopened = o.initial_result);
   violate=(fun _ o -> {o with reopened={o.reopened with button_shown=true}})};
  {requirement=Ears.r_6_6_13;enabled=ready;holds=(fun _ o -> o.repeated = o.initial_result);
   violate=(fun _ o -> {o with repeated={o.repeated with preserved=false}})}
]
let visit_complete (x:inspection) (o:observation) : Lemma
  (requires (clauses_hold visit_laws x o)) (ensures (valid x o)) =
  expand_tests visit_laws x o;
  assert (each_test visit_laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%visit_laws;`%each_test;`%enabled_test;`%initial;`%decision_law;`%recorded]];
     T.smt ())
let visit_consistent (x:inspection) : Lemma (ensures (clauses_hold visit_laws x (witness x))) =
  expand_tests visit_laws x (witness x);
  assert (each_test visit_laws x (witness x)) by
    (T.norm [iota;zeta;delta_only [`%visit_laws;`%each_test;`%enabled_test;`%initial;`%decision_law;`%recorded]];
     T.smt ())

(* In both orders the peer stays in the cohort, so the opening is unchanged.
   A worker who departed on another device can still hold a private draft. *)
type event = | Confirm | Depart
type sequence = es:list event{es == [Confirm;Depart] \/ es == [Depart;Confirm]}
let visit_for (es:sequence) = if es = [Depart;Confirm] then grouped Draft else stage1 []
let event_name = function Confirm -> "sign-off" | Depart -> "departure"
type roster = {can_start:bool; signed_here:bool; requested_join:bool;
               may_complete:bool; still_private:bool}
let authority (es:sequence) (r:roster) =
  r.can_start && not r.may_complete && r.signed_here = (es = [Confirm;Depart]) &&
  r.requested_join = not r.signed_here && r.still_private = (es = [Depart;Confirm])
let response (es:sequence) : r:roster{authority es r} =
  {can_start=true; signed_here=(es = [Confirm;Depart]); requested_join=(es = [Depart;Confirm]);
   may_complete=false; still_private=(es = [Depart;Confirm])}
let roster_spec : specification sequence roster = {
  title="membershipChange";
  extent="A colleague keeps the visit open while the worker departs on another device before or after a local sign-off attempt.";
  input={shape=record_of [("visit",input.shape);("events",array_of text.shape)] [];
         encode=(fun es -> JObj [("visit",input.encode (visit_for es));("events",arr (fun e -> JStr (event_name e)) es)])};
  output={shape=record_of [("ready",boolean.shape);("signedHere",boolean.shape);
      ("requestMembership",boolean.shape);("canComplete",boolean.shape);("private",boolean.shape)] [];
    encode=(fun o -> JObj [("ready",JBool o.can_start);("signedHere",JBool o.signed_here);
      ("requestMembership",JBool o.requested_join);("canComplete",JBool o.may_complete);
      ("private",JBool o.still_private)])};
  valid=authority;answer=response;unique=(fun _ _ _ -> ());
  controls=[
    ("stale confirmation cannot promote saved work",
      response [Depart;Confirm] = {can_start=true;signed_here=false;requested_join=true;may_complete=false;still_private=true});
    ("signed worker stays out of cohort",
      response [Confirm;Depart] = {can_start=true;signed_here=true;requested_join=false;may_complete=false;still_private=false})
  ];
  fixtures=[("departure-before-confirmation",[Depart;Confirm]);("departure-after-sign-off",[Confirm;Depart])]
}
let roster_laws : list (clause sequence roster) = [
  {requirement=Ears.r_6_6_6;enabled=(fun (es:sequence) -> es = [Depart;Confirm]);
   holds=(fun _ r -> r.can_start && not r.signed_here && r.still_private && r.requested_join);
   violate=(fun _ r -> {r with signed_here=true})};
  {requirement=Ears.r_6_6_10;enabled=(fun (es:sequence) -> es = [Confirm;Depart]);
   holds=(fun _ r -> r.can_start && r.signed_here && not r.still_private && not r.requested_join);
   violate=(fun _ r -> {r with requested_join=true})};
  {requirement=Ears.r_6_7_5;enabled=(fun _ -> true);holds=(fun _ r -> not r.may_complete);
   violate=(fun _ r -> {r with may_complete=true})}
]

(* Reopening the same file either side of the storage commit must never
   expose a signed visit with private items, or a partly promoted group. *)
type transaction = { visit:inspection; reject:bool }
let atomic (x:transaction) (c:change) =
  c.preserved && c.signed = not x.reject && c.button_shown = not c.signed &&
  c.copies = L.map placement_count (drafts x.visit) &&
  c.draft_results = L.map (disposition c.signed) (drafts x.visit)
let complete_group (x:transaction) : c:change{atomic x c} =
  {preserved=true;signed=not x.reject;button_shown=x.reject;
   copies=L.map placement_count (drafts x.visit);
   draft_results=L.map (disposition (not x.reject)) (drafts x.visit)}
let commit_group : specification transaction change = {
  title="commitGroup"; extent="Offline reopen after Complete All, either side of the commit, including linked placements and hidden items";
  input={shape=record_of [("visit",input.shape);("reject",boolean.shape)] [];
    encode=(fun x -> JObj [("visit",input.encode x.visit);("reject",JBool x.reject)])};
  output={shape=change_shape;encode=encode_change};
  valid=atomic;answer=complete_group;unique=(fun _ _ _ -> ());
  fixtures=L.concatMap (fun (key,v) -> [(key ^ "/abort",{visit=v;reject=true});(key ^ "/commit",{visit=v;reject=false})])
    [("linked-hidden",hidden_batch);("separate",stage0 [work panel [] Draft;work light [] Draft]);
     ("same-title",grouped TwoDrafts)];
  controls=[
    ("no split batch",(let x = {visit=hidden_batch;reject=true} in
      not (atomic x {(complete_group x) with draft_results=["pending 0";"private"]})));
    ("no sign-off after rollback",(let x = {visit=hidden_batch;reject=true} in
      not (atomic x {(complete_group x) with signed=true;button_shown=false})));
    ("exact commit and abort outputs",
      complete_group {visit=hidden_batch;reject=false} =
        {signed=true;button_shown=false;draft_results=["pending 0";"pending 0"];copies=[2;1];preserved=true} &&
      complete_group {visit=hidden_batch;reject=true} =
        {signed=false;button_shown=true;draft_results=["private";"private"];copies=[2;1];preserved=true})]
}
let transaction_laws : list (clause transaction change) = [
  {requirement=Ears.r_6_6_9;enabled=(fun x -> x.reject);holds=atomic;
   violate=(fun _ c -> {c with signed=true})};
  {requirement=Ears.r_6_6_8;enabled=(fun x -> not x.reject);holds=atomic;
   violate=(fun _ c -> {c with preserved=false})}]
let all_roster (x:sequence) (o:roster) : Lemma
  (requires (clauses_hold roster_laws x o)) (ensures (authority x o)) =
  expand_tests roster_laws x o;
  assert (each_test roster_laws x o ==> authority x o) by
    (T.norm [iota;zeta;delta_only [`%roster_laws;`%each_test;`%enabled_test]]; T.smt ())
let roster_consistent (x:sequence) : Lemma (ensures (clauses_hold roster_laws x (response x))) =
  expand_tests roster_laws x (response x);
  assert (each_test roster_laws x (response x)) by
    (T.norm [iota;zeta;delta_only [`%roster_laws;`%each_test;`%enabled_test]]; T.smt ())
let all_transactions (x:transaction) (o:change) : Lemma
  (requires (clauses_hold transaction_laws x o)) (ensures (atomic x o)) =
  expand_tests transaction_laws x o;
  assert (each_test transaction_laws x o ==> atomic x o) by
    (T.norm [iota;zeta;delta_only [`%transaction_laws;`%each_test;`%enabled_test]]; T.smt ())
let transaction_consistent (x:transaction) : Lemma (ensures (clauses_hold transaction_laws x (complete_group x))) =
  expand_tests transaction_laws x (complete_group x);
  assert (each_test transaction_laws x (complete_group x)) by
    (T.norm [iota;zeta;delta_only [`%transaction_laws;`%each_test;`%enabled_test]]; T.smt ())
let successor_visit = stage2 [review panel Unanswered]
let reported_at = "2026-11-18T08:02:00.000Z"
let repaired_at = "2026-11-18T08:12:00.000Z"

(* The receiving worker reads separate original and repair contributions.
   Each public photograph carries the identity of the contribution it belongs to. *)
type contribution = {author:string;note:string;photos:list (list int)}
type incoming = {finding:contribution;repair_note:contribution}
type displayed_evidence = {times:list string;notes:list (string * string); pictures:list (string * list int)}
let contributions (x:incoming) = [x.repair_note;x.finding]
let contributor (c:contribution) = c.author ^ "@example.invalid"
let authors (x:incoming) = L.map (fun c -> contributor c,c.note) (contributions x)
let photos_by_author (x:incoming) =
  L.concatMap (fun c -> L.map (fun bytes -> contributor c,bytes) c.photos) (contributions x)
let chronology (_:incoming) (o:displayed_evidence) = o.times = [repaired_at;reported_at]
let separate_notes (x:incoming) (o:displayed_evidence) = o.notes = authors x
let separate_photos (x:incoming) (o:displayed_evidence) = o.pictures = photos_by_author x
let received : list (string * incoming) = [
  ("two-authors",{finding={author="reporter";note="Original";photos=[[7;15]]};
    repair_note={author="responder";note="Secured";photos=[[12;8]]}});
  ("repeated-caption",{finding={author="first";note="Observation";photos=[[0;23]]};
    repair_note={author="second";note="Observation";photos=[[8;0]]}})]
let photograph = array_of integer.shape
let written = record_of [("createdAt",text.shape);("author",text.shape);("note",text.shape);("photos",array_of photograph)] []
let entry_data (stamp:string) (c:contribution) = JObj [("createdAt",JStr stamp);("author",JStr c.author);("note",JStr c.note);("photos",arr (arr JInt) c.photos)]
let successor_op : operation incoming displayed_evidence = {
  name="successorEvidence";coverage="Original and repair evidence presented from an admitted visit, including photos with different owners";
  domain={shape=record_of [("visit",input.shape);("contributions",array_of written)] [];
    encode=(fun x -> JObj [("visit",input.encode successor_visit);
      ("contributions",JArr [entry_data reported_at x.finding;entry_data repaired_at x.repair_note])])};
  codomain={shape=record_of [("times",array_of text.shape);("notes",array_of (record_of [("author",text.shape);("note",text.shape)] []));
    ("photos",array_of (record_of [("author",text.shape);("bytes",photograph)] []))] [];
    encode=(fun x -> JObj [("times",arr JStr x.times);("notes",arr (fun (a,n) -> JObj [("author",JStr a);("note",JStr n)]) x.notes);
      ("photos",arr (fun (a,p) -> JObj [("author",JStr a);("bytes",arr JInt p)]) x.pictures)])};
  clauses=[(Ears.r_5_7_4,chronology);(Ears.r_6_9_8,separate_notes);(Ears.r_6_9_16,separate_photos)];
  checks=[("distinct contributions despite matching captions",L.for_all (fun (_,x) ->
    L.length (authors x) = 2 && L.length (photos_by_author x) = 2) received)];
  cases=L.map (fun (id,x) -> let o = {times=[repaired_at;reported_at];notes=authors x;pictures=photos_by_author x} in
    exact id x o [{o with times=[reported_at;repaired_at]};{o with notes=[]};{o with pictures=[]}]) received }
let successor_exact (x:incoming) (v w:displayed_evidence) :
  Lemma (requires (accepts successor_op x v /\ accepts successor_op x w)) (ensures (v == w)) = ()

let operations = [
  distinguish spec visit_laws visit_complete visit_consistent;
  distinguish roster_spec roster_laws all_roster roster_consistent;
  distinguish commit_group transaction_laws all_transactions transaction_consistent;
  certified_active unmeasured (fun _ -> [Ears.r_5_7_4; Ears.r_6_9_8; Ears.r_6_9_16]) successor_op successor_exact
]
