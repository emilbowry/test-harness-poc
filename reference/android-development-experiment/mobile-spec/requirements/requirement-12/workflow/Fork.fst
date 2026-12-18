module Fork
open Conformance
open Workflow
open Wire
open Recovery
open Runtime
open FStar.List.Tot
module L = FStar.List.Tot

(* Fork and prefix decisions at a two-level structural cut. The cold state
   can be absent, open or at its pinned terminal phase. The hot state may
   already have a member, a different pin or an outstanding withdrawal. *)
type attempt = {
  account:membership;tenant_id:string;fork:bool;intent:prefix;
  previous:option durable;live:option hot_state;withdrawing:bool;
  now:string;terminal_phase:pos;completion_time:string
}
type result = {
  status:int;snapshot:option durable;completion:option durable;
  latest:option hot_state;notifications:list publication
}
let may_access (x:attempt) =
  Some? x.account.role && root_of x.intent.facts = Some x.tenant_id
let needs_pin (x:attempt) =
  x.account.role <> Some 0 || None? x.intent.publication
let retained_pin (x:attempt) =
  match x.previous with
  | None -> false
  | Some p -> p.address=key_of x.intent && p.tenant=x.tenant_id && p.config=x.intent.prefix_config
let allowed (x:attempt) = may_access x && (not (needs_pin x) || retained_pin x)
let root_balance (root:string) (rows:packet) =
  L.fold_left (fun balance d ->
    if held_at rows root d then (match d.sd_delta with None -> balance | Some n -> balance+n)
    else balance) 0 rows.p_datums
let terminal (x:attempt) =
  match x.previous with
  | None -> false
  | Some p -> root_balance p.tenant p.settled = x.terminal_phase
let restarting (x:attempt) =
  allowed x && terminal x && x.fork && x.account.role=Some 0 && x.intent.facts.p_datums=[]
let opening_for (x:attempt) =
  boundary_evidence {boundary_time=x.now;boundary_witness=x.account.email;boundary_delta=0}
let fresh_snapshot (x:attempt) : durable =
  {tenant=x.tenant_id;address=key_of x.intent;config=x.intent.prefix_config;
   publication_id=x.intent.publication;original=Some (opening_for x);
   settled=canonical {x.intent.facts with p_datums=[];p_holdings=[]}}
let snapshot_for (x:attempt) =
  if allowed x && (None? x.previous || restarting x) then Some (fresh_snapshot x) else x.previous
let closed (x:attempt) = terminal x && not (restarting x)
let choose_opening (x:attempt) (s:durable) =
  if L.existsb (held_at s.settled s.tenant) s.settled.p_datums then opening_for x
  else (match s.original with Some d -> d | None -> opening_for x)
let prefix_state (x:attempt) (s:durable) =
  match x.live with
  | Some a -> a
  | None ->
    let root = project_for_nodes s.settled [s.tenant] in
    let structure = {s.settled with p_datums=root.p_datums;p_holdings=root.p_holdings} in
    {workflow=s.address;config_id=s.config;members=[];recovered=None;
     rows=canonical (with_opening structure s.tenant (choose_opening x s))}
let can_join (x:attempt) (s:durable) (active:hot_state) =
  x.fork && not x.withdrawing && s.config = active.config_id &&
  (match x.account.role with None -> false | Some n -> n = root_balance x.tenant_id active.rows)
let after (x:attempt) =
  if not (allowed x) || closed x then x.live else
  match snapshot_for x with
  | None -> None
  | Some s ->
    let active = prefix_state x s in
    if can_join x s active then Some {active with members=sort_unique (x.account.subject::active.members)}
    else Some active
let response (x:attempt) =
  if not (allowed x) then 403 else if not x.fork then 204 else
  match snapshot_for x with
  | Some s -> if not (closed x) && can_join x s (prefix_state x s) then 204 else 409
  | None -> 409
let notifications_for (x:attempt) =
  if response x <> 204 || closed x then [] else
  match after x with
  | None -> []
  | Some active -> [{project_id=x.tenant_id;active;uploader=x.account.subject;contributions=[]}]
let rec latest_root_datum (root:string) (rows:packet) (ds:list sync_datum) (best:option sync_datum)
  : Tot (option sync_datum) (decreases ds) =
  match ds with
  | [] -> best
  | d::tl ->
    if not (held_at rows root d) then latest_root_datum root rows tl best
    else match best with
      | None -> latest_root_datum root rows tl (Some d)
      | Some cur ->
        let next = if compare_utc {left_ts=d.sd_created_at; right_ts=cur.sd_created_at} >= 0
          then Some d else Some cur in
        latest_root_datum root rows tl next

let terminal_instant (s:durable) : option string =
  match latest_root_datum s.tenant s.settled s.settled.p_datums None with
  | Some d -> Some d.sd_created_at
  | None -> None

let original_completion (x:attempt) =
  match x.previous with
  | None -> None
  | Some s ->
    if terminal x && x.tenant_id=s.tenant && terminal_instant s = Some x.completion_time
    then Some s else None
let storage (x:attempt) (o:result) =
  o.snapshot=snapshot_for x && o.completion=original_completion x
let membership_result (x:attempt) (o:result) =
  o.status=response x && o.latest=after x && o.notifications=notifications_for x
let valid_fork (x:attempt) (o:result) = storage x o && membership_result x o
let witness (x:attempt) : o:result{valid_fork x o} =
  {status=response x;snapshot=snapshot_for x;completion=original_completion x;
   latest=after x;notifications=notifications_for x}
let unique_fork (x:attempt) (a b:result)
  : Lemma (requires valid_fork x a /\ valid_fork x b) (ensures a == b) = ()

let attempt_codec : codec attempt = {
  shape=record_of [("account",member_codec.shape);("tenant",text.shape);("fork",boolean.shape);("intent",prefix_codec.shape);
    ("previous",nullable durable_codec.shape);("live",nullable active_codec.shape);("withdrawing",boolean.shape);
    ("now",text.shape);("terminalPhase",integer.shape);("completionTime",text.shape)] [];
  encode=(fun x -> JObj [("account",member_codec.encode x.account);("tenant",JStr x.tenant_id);("fork",JBool x.fork);
    ("intent",prefix_codec.encode x.intent);("previous",opt durable_codec.encode x.previous);("live",opt active_codec.encode x.live);
    ("withdrawing",JBool x.withdrawing);("now",JStr x.now);("terminalPhase",JInt x.terminal_phase);
    ("completionTime",JStr x.completion_time)])
}
let result_codec : codec result = {
  shape=record_of [("status",integer.shape);("snapshot",nullable durable_codec.shape);("completion",nullable durable_codec.shape);
    ("latest",nullable active_codec.shape);("notifications",array_of notice_codec.shape)] [];
  encode=(fun o -> JObj [("status",JInt o.status);("snapshot",opt durable_codec.encode o.snapshot);
    ("completion",opt durable_codec.encode o.completion);("latest",opt active_codec.encode o.latest);
    ("notifications",arr notice_codec.encode o.notifications)])
}

let join_intent = {initial with facts=graph}
let first : attempt = {
  account=worker;tenant_id="root";fork=true;intent=join_intent;previous=None;live=None;
  withdrawing=false;now="2026-01-04T12:00:00.001Z";terminal_phase=1;completion_time="2026-01-03T00:00:00Z"}
let replacement = {join_intent with prefix_config="new-pin";publication=Some "next-publication"}
let final_marker = boundary_evidence {opening with boundary_time=first.completion_time;boundary_delta=1}
let settled = {archived with settled=canonical (with_opening (offered [d_peer]) "root" final_marker)}
let later_zero_time = "2026-01-03T01:00:00Z"
let closing_zero_marker = boundary_evidence {opening with boundary_time=later_zero_time;boundary_delta=0}
let settled_two_markers =
  {archived with settled=canonical (with_opening (with_opening (offered [d_peer]) "root" final_marker) "root" closing_zero_marker)}
let restart = {first with previous=Some settled;intent=replacement}
let later_stage = {worker with role=Some 1}
let resumed = {first with previous=Some archived}
let other_member : hot_state = {
  workflow=key_of initial;config_id=initial.prefix_config;members=["worker-b"];recovered=None;rows=canonical initial.facts}
let fixtures = [
  ("first-fork", first);
  ("prefix-without-member",{first with fork=false});
  ("wrong-root",{first with tenant_id="other"});
  ("non-worker-fork",{first with account={worker with role=None}});
  ("non-worker-prefix",{first with fork=false;account={worker with role=None}});
  ("later-role-needs-retained",{first with account=later_stage});
  ("missing-publication-needs-retained",{first with intent={join_intent with publication=None}});
  ("retry-wrong-pin",{resumed with intent={replacement with publication=None}});
  ("retry-wrong-tenant",{resumed with account=later_stage;previous=Some {archived with tenant="other"}});
  ("retry-without-publication",{resumed with intent={join_intent with publication=None}});
  ("later-publication-preserves-pin",{resumed with intent=replacement});
  ("existing-cohort",{resumed with live=Some other_member});
  ("prefix-preserves-members",{resumed with fork=false;live=Some other_member});
  ("conflicting-active-pin",{resumed with live=Some {other_member with config_id="different"}});
  ("withdrawal-in-progress",{resumed with live=Some {other_member with members=[]};withdrawing=true});
  ("wrong-phase",{resumed with account=later_stage});
  ("matching-next-phase",{first with previous=Some settled;terminal_phase=2;account=later_stage});
  ("restart-under-new-publication",restart);
  ("restart-two-root-markers-at-latest",{restart with previous=Some settled_two_markers;completion_time=later_zero_time});
  ("restart-two-root-markers-at-earlier",{restart with previous=Some settled_two_markers;completion_time=first.completion_time});
  ("terminal-prefix-only",{restart with fork=false});
  ("terminal-with-contributions",{restart with intent=initial});
  ("terminal-later-role",{restart with intent=join_intent;account=later_stage})]
let corrupt_status (_:attempt) (o:result) = {o with status=o.status+1}
let corrupt_storage (_:attempt) (o:result) = {o with snapshot=None}
let denied : clause attempt result = {
  requirement=Ears.r_12_6_1;enabled=(fun x -> not (may_access x));holds=valid_fork;violate=corrupt_status}
let missing : clause attempt result = {
  requirement=Ears.r_12_6_2;enabled=(fun x -> may_access x && not (allowed x));holds=valid_fork;violate=corrupt_status}
let pinned : clause attempt result = {
  requirement=Ears.r_12_6_3;enabled=(fun x -> allowed x && not (terminal x) && Some? x.previous);
  holds=storage;violate=corrupt_storage}
let restarted : clause attempt result = {
  requirement=Ears.r_12_6_4;enabled=restarting;holds=storage;violate=corrupt_storage}
let preserved : clause attempt result = {
  requirement=Ears.r_12_6_5;enabled=(fun x -> allowed x && closed x);holds=valid_fork;violate=corrupt_status}
let ordinary (x:attempt) (o:result) =
  membership_result x o && (Some? x.previous || storage x o)
let joined : clause attempt result = {
  requirement=Ears.r_12_6_6;enabled=(fun x -> allowed x && not (closed x) && x.fork);holds=ordinary;violate=corrupt_status}
let unjoined : clause attempt result = {
  requirement=Ears.r_12_6_7;enabled=(fun x -> allowed x && not (closed x) && not x.fork);holds=ordinary;violate=corrupt_status}
let laws = [denied;missing;pinned;restarted;preserved;joined;unjoined]
let complete_fork (x:attempt) (o:result)
  : Lemma (requires (clauses_hold laws x o)) (ensures (valid_fork x o)) =
  clause_step denied [missing;pinned;restarted;preserved;joined;unjoined] x o;
  six_constraints missing pinned restarted preserved joined unjoined x o
let consistent_fork (x:attempt)
  : Lemma (ensures (clauses_hold laws x (witness x))) =
  let o = witness x in
  clause_step denied [missing;pinned;restarted;preserved;joined;unjoined] x o;
  clause_step missing [pinned;restarted;preserved;joined;unjoined] x o;
  clause_step pinned [restarted;preserved;joined;unjoined] x o;
  clause_step restarted [preserved;joined;unjoined] x o;
  clause_step preserved [joined;unjoined] x o;
  clause_step joined [unjoined] x o;
  clause_step unjoined [] x o
let spec : specification attempt result = {
  title="openWorkflow";extent="Project, role, publication, retained pin, withdrawal, membership and terminal restart gates";
  input=attempt_codec;output=result_codec;valid=valid_fork;answer=witness;unique=unique_fork;
  controls=[
    ("restart reuses the workflow identity and retains the completed evidence",
     (let o=witness restart in o.completion=Some settled &&
       (match o.snapshot with None -> false | Some s -> s.address=settled.address && s.config="new-pin" && s.settled.p_datums=[])));
    ("unique terminal instant comes from the latest root marker in history",
      terminal_instant settled_two_markers = Some later_zero_time &&
      (witness {restart with previous=Some settled_two_markers;completion_time=later_zero_time}).completion = Some settled_two_markers &&
      (witness {restart with previous=Some settled_two_markers;completion_time=first.completion_time}).completion = None);
    ("a later publication cannot replace a nonterminal pin",
      (witness {resumed with intent=replacement}).snapshot=Some archived);
    ("a prefix cannot restart an occurrence",
      (witness {restart with fork=false}).snapshot=Some settled)];
  fixtures=fixtures
}
let operation = distinguish spec laws complete_fork consistent_fork
