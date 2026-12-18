module Administration
open Conformance
open Workflow
open Wire
open Recovery
open Runtime
open FStar.List.Tot
module L = FStar.List.Tot

(* Administrative cohort queries, eviction (at any stage) and forced closure.
   Supports GET /cohort roster reads as well as POST /cohort and /administration. *)
type command = | ReadCohort : command | Remove : string -> command | Evict : command | Close : command
type action = {
  actor:string; permission:bool; instruction:command; cohort:list string;
  policy:list string; last_stage:pos; time:string; active_rows:packet; previous:durable;
  route:dispatch
}
type notice = {project:string;terminal:bool;published:hot_state}
type roster_entry = {r_subject:string;r_email:string;r_display:string}
type report = {
  status:int;authorisations:list (string * string);roster:list roster_entry;
  current:option hot_state;stored:durable;completion:option durable;
  updates:list hot_state;settlements:list notice
}

let members (x:action) = sort_unique x.cohort
let survivors (x:action) =
  if not x.permission then members x else
  match x.instruction with
  | ReadCohort -> members x
  | Remove who -> L.filter (fun id -> id<>who) (members x)
  | Evict | Close -> []
let settles (x:action) =
  x.permission && not (ReadCohort? x.instruction) && survivors x=[] && (Close? x.instruction || members x<>[])
let root (x:action) = x.previous.tenant
let terminal_stage (x:action) = L.length x.policy
let union_rows (x:action) = join_packet x.previous.settled x.active_rows
let closing_stage (x:action) = Fork.root_balance (root x) (union_rows x)

let rec resolve_deltas (settled:packet) (active_datums:list sync_datum) (root_id:string)
    (closing:int) (hs:list pkt_holding) (acc:list (string * int))
    : Tot (list (string * int)) (decreases hs) =
  match hs with
  | [] -> acc
  | h::tl ->
    if h.ph_node = root_id || Some? (find_datum h.ph_datum settled.p_datums) then
      resolve_deltas settled active_datums root_id closing tl acc
    else match find_datum h.ph_datum active_datums with
      | Some d ->
        (match d.sd_delta with
         | Some n ->
           if n = 0 then resolve_deltas settled active_datums root_id closing tl acc
           else
             let settled_val = Fork.root_balance h.ph_node settled in
             if settled_val <= closing then resolve_deltas settled active_datums root_id closing tl acc
             else
               let adj = if n = 1 then 0 else closing - 1 - settled_val in
               resolve_deltas settled active_datums root_id closing tl ((d.sd_id, adj)::acc)
         | None -> resolve_deltas settled active_datums root_id closing tl acc)
      | None -> resolve_deltas settled active_datums root_id closing tl acc

let rec lookup_delta (id:string) (xs:list (string * int)) : Tot (option int) (decreases xs) =
  match xs with
  | [] -> None
  | (k,v)::tl -> if k = id then Some v else lookup_delta id tl

let complete_rows (x:action) =
  let u = union_rows x in
  let closing = closing_stage x in
  let resolved_map = resolve_deltas x.previous.settled x.active_rows.p_datums (root x) closing x.active_rows.p_holdings [] in
  {u with p_datums=L.map (fun d ->
    match lookup_delta d.sd_id resolved_map with
    | Some adj -> {d with sd_delta=Some adj}
    | None -> d) u.p_datums}

let opener_id (x:action) : option string =
  let c = complete_rows x in
  match Fork.latest_root_datum (root x) c c.p_datums None with
  | Some d -> Some d.sd_id
  | None -> None

let candidate_rows (x:action) =
  let c = complete_rows x in
  match opener_id x with
  | None -> c
  | Some oid ->
    {c with p_datums=L.map (fun d -> if d.sd_id = oid then {d with sd_delta=Some 1} else d) c.p_datums}

let candidate (x:action) =
  let c = candidate_rows x in
  let root_phase = Fork.root_balance (root x) c in
  let held = L.filter (fun h -> h.ph_node<>root x &&
    L.existsb (fun d -> d.sd_id=h.ph_datum && Some? d.sd_delta) c.p_datums) c.p_holdings in
  L.fold_left (fun least h ->
    let credit=Fork.root_balance h.ph_node c in
    if credit < least then credit else least) root_phase held

let phase (x:action) =
  if Close? x.instruction || candidate x >= x.last_stage then terminal_stage x else candidate x
let closes (x:action) = settles x && phase x=terminal_stage x
let resolved (x:action) =
  let c = complete_rows x in
  let closing = closing_stage x in
  let target = phase x in
  match opener_id x with
  | None -> c
  | Some oid ->
    {c with p_datums=L.map (fun d ->
      if d.sd_id = oid then
        let cur = match d.sd_delta with Some n -> n | None -> 0 in
        {d with sd_delta=Some (cur + target - closing)}
      else d) c.p_datums}
let with_next (x:action) =
  let boundary = boundary_evidence {opening with boundary_time=x.time} in
  with_opening (resolved x) (root x) boundary
let storage (x:action) =
  let rows =
    if closes x then join_packet (with_next x) x.previous.settled
    else if settles x then join_packet (resolved x) x.previous.settled
    else x.previous.settled in
  {x.previous with settled=canonical rows}
let completion (x:action) = if closes x then Some (storage x) else None
let state (x:action) (rows:packet) : hot_state = {
  workflow=x.previous.address;config_id=x.previous.config;members=survivors x;
  recovered=None;rows=canonical rows
}
let visible (x:action) =
  if closes x then None else
  let rows = if settles x then project_for_nodes (with_next x) (L.concatMap (fun level -> level.terms) x.route.levels) else x.active_rows in
  Some (state x rows)
let publications (x:action) =
  match visible x with
  | Some active -> if x.permission && (Remove? x.instruction || settles x) then [active] else []
  | None -> []
let settlement (x:action) =
  if not (settles x) then [] else
  let rows = if closes x then (storage x).settled else with_next x in
  let observed = if closes x then
    {rows with p_datums=L.map (fun d -> {d with sd_delta=None}) rows.p_datums} else rows in
  [{project=root x;terminal=closes x;published=state x observed}]
let expected_status (x:action) =
  if not x.permission then 403
  else if ReadCohort? x.instruction then 200
  else 204
let expected_roster (x:action) : list roster_entry =
  if x.permission && ReadCohort? x.instruction then
    L.map (fun s -> {r_subject=s;r_email=s ^ "@example.invalid";r_display="Worker " ^ s}) (members x)
  else []
let authorised (x:action) (o:report) =
  o.status=expected_status x && o.authorisations=[(x.actor,root x)] && o.roster=expected_roster x
let membership (x:action) (o:report) = o.current=visible x && o.updates=publications x
let history (x:action) (o:report) =
  o.stored=storage x && o.completion=completion x && o.settlements=settlement x
let valid (x:action) (o:report) = authorised x o && membership x o && history x o
let answer (x:action) : o:report{valid x o} = {
  status=expected_status x;authorisations=[(x.actor,root x)];roster=expected_roster x;
  current=visible x;updates=publications x;stored=storage x;completion=completion x;settlements=settlement x
}
let unique (x:action) (a b:report) : Lemma (requires valid x a /\ valid x b) (ensures a==b) = ()

let input_codec (shape_cfg:json) (encode_cfg:dispatch -> list string -> nat -> Tot json) : codec action = {
  shape=record_of [("actor",text.shape);("permission",boolean.shape);
    ("command",one_of [record_of [("subject",text.shape)] [];record_of [("action",text.shape)] []]);
    ("cohort",array_of text.shape);("forkStage",integer.shape);("time",text.shape);("policy",shape_cfg);
    ("lastStage",integer.shape);("active",packet_codec.shape);("previous",durable_codec.shape)] [];
  encode=(fun x ->
    let body = match x.instruction with
      | ReadCohort -> JObj [("action",JStr "read")]
      | Remove who -> JObj [("subject",JStr who)]
      | Evict -> JObj [("action",JStr "evict")]
      | Close -> JObj [("action",JStr "close")] in
    JObj [("actor",JStr x.actor);("permission",JBool x.permission);("command",body);
      ("cohort",arr JStr x.cohort);("forkStage",JInt (Fork.root_balance (root x) x.active_rows));
      ("time",JStr x.time);("policy",encode_cfg x.route x.policy (L.length x.cohort+1));
      ("lastStage",JInt x.last_stage);("active",packet_codec.encode x.active_rows);
      ("previous",durable_codec.encode x.previous)])
}
let notice_codec : codec notice = {
  shape=record_of [("project",text.shape);("terminal",boolean.shape);("published",active_codec.shape)] [];
  encode=(fun n -> JObj [("project",JStr n.project);("terminal",JBool n.terminal);
                         ("published",active_codec.encode n.published)])}
let roster_codec : codec roster_entry = {
  shape=record_of [("subject",text.shape);("email",text.shape);("displayName",text.shape)] [];
  encode=(fun r -> JObj [("subject",JStr r.r_subject);("email",JStr r.r_email);("displayName",JStr r.r_display)])}
let output_codec : codec report = {
  shape=record_of [("status",integer.shape);("authorisations",array_of (JObj [("tuple",JArr [text.shape;text.shape])]));
    ("roster",array_of roster_codec.shape);
    ("current",nullable active_codec.shape);("updates",array_of active_codec.shape);
    ("stored",durable_codec.shape);("completion",nullable durable_codec.shape);
    ("settlements",array_of notice_codec.shape)] [];
  encode=(fun o -> JObj [("status",JInt o.status);
    ("authorisations",arr (fun (a,b) -> JArr [JStr a;JStr b]) o.authorisations);
    ("roster",arr roster_codec.encode o.roster);
    ("current",opt active_codec.encode o.current);("updates",arr active_codec.encode o.updates);
    ("stored",durable_codec.encode o.stored);("completion",opt durable_codec.encode o.completion);
    ("settlements",arr notice_codec.encode o.settlements)])
}

let dispatch_route : dispatch = {
  pin=archived.config;levels=[{kind="project";terms=["root"];chosen="root"};
    {kind="target";terms=["left"];chosen="left"}];
  dimensions=[{dimension_id="side";values=["v1"];selected="v1"};
              {dimension_id="run";values=["v2"];selected="v2"}]}
let finding (d:witnessed) =
  let p=initial.facts in
  {p_nodes=p.p_nodes @ [{(vertex "finding") with pn_nominal=None}];
   p_rels=p.p_rels @ [edge "left" "finding"];
   p_datums=p.p_datums @ [d];p_holdings=p.p_holdings @ [place "finding" d.sd_id]}
let shared_finding =
  let p=finding d_peer in
  {p with p_nodes=p.p_nodes @ [{(vertex "second") with pn_nominal=None}];
          p_rels=p.p_rels @ [edge "left" "second"];
          p_holdings=p.p_holdings @ [place "second" d_peer.sd_id]}
let one : action = {
  actor="administrator";permission=true;instruction=Remove "worker-a";cohort=["worker-b";"worker-a"];
  policy=["entry";"decision"];last_stage=2;time="2026-01-04T05:06:07.008Z";
  active_rows=finding d_peer;previous=archived;route=dispatch_route}
let last = {one with cohort=["worker-a"]}
let all_members = {one with instruction=Evict}
let forced = {one with instruction=Close}
let read_roster = {one with instruction=ReadCohort}
let denied (x:action) = {x with permission=false}

(* Multi-stage eviction at stage 1 with a prior finding settled at phase 2 (> closing 1),
   exercising resolvedVerdictDeltas on both Fail (-1 -> -2) and Pass (+1 -> 0). *)
let stage0_settled_root : witnessed =
  boundary_evidence {opening with boundary_time="2026-01-01T01:00:00.000Z";boundary_delta=1}
let stage1_open_root : witnessed =
  boundary_evidence {opening with boundary_time="2026-01-02T01:00:00.000Z";boundary_delta=0}
let prior_finding_a : witnessed = body "prior-a" (Some 1) (Some "a@example.invalid")
let prior_finding_b : witnessed =
  let d = body "prior-b" (Some 1) (Some "b@example.invalid") in
  let ts = "2026-01-01T01:30:00.000Z" in
  {d with sd_id=Address.datum d.sd_note d.sd_photos ts d.sd_created_by; sd_created_at=ts}
let stage1_settled : durable =
  let p : packet = {
    p_nodes=graph.p_nodes @ [{(vertex "finding") with pn_nominal=None}];
    p_rels=graph.p_rels @ [edge "left" "finding"];
    p_datums=[stage0_settled_root; prior_finding_a; prior_finding_b];
    p_holdings=[place "root" stage0_settled_root.sd_id; place "finding" prior_finding_a.sd_id;
                place "finding" prior_finding_b.sd_id]
  } in
  {archived with settled=canonical p}
let stage1_verdict (label:string) (delta:int) : witnessed =
  let ts = "2026-01-02T02:00:00.000Z" in
  let d = body label (Some delta) (Some "stage1@example.invalid") in
  {d with sd_id=Address.datum d.sd_note d.sd_photos ts d.sd_created_by; sd_created_at=ts}
let stage1_active (v:witnessed) : packet = {
  p_nodes=graph.p_nodes @ [{(vertex "finding") with pn_nominal=None}];
  p_rels=graph.p_rels @ [edge "left" "finding"];
  p_datums=[stage0_settled_root; stage1_open_root; v];
  p_holdings=[place "root" stage0_settled_root.sd_id; place "root" stage1_open_root.sd_id;
              place "finding" v.sd_id]
}
let stage1_evict_fail : action = {
  all_members with policy=["entry";"decision";"check"]; last_stage=3;
  previous=stage1_settled; active_rows=stage1_active (stage1_verdict "s1-fail" (-1))
}
let stage1_evict_pass : action = {
  stage1_evict_fail with active_rows=stage1_active (stage1_verdict "s1-pass" 1)
}

let fixtures = [
  ("read-cohort-roster",read_roster);
  ("deny-read-cohort",denied read_roster);
  ("remove-one-of-two",one);
  ("remove-middle-of-three",{one with instruction=Remove "worker-b";cohort=["worker-c";"worker-a";"worker-b"]});
  ("absent-member",{one with instruction=Remove "worker-c"});
  ("last-member",last);
  ("last-member-terminal",{last with policy=["entry"];last_stage=1});
  ("deny-member-removal",denied one);
  ("whole-cohort",all_members);
  ("whole-cohort-stage1-fail",stage1_evict_fail);
  ("whole-cohort-stage1-pass",stage1_evict_pass);
  ("whole-cohort-shared-contribution",{all_members with active_rows=shared_finding});
  ("whole-cohort-published-limit",{all_members with last_stage=1});
  ("whole-cohort-without-findings",{all_members with active_rows=initial.facts});
  ("empty-cohort",{all_members with cohort=[];active_rows=initial.facts});
  ("deny-cohort-removal",denied all_members);
  ("force-terminal-with-evidence",forced);
  ("force-terminal-shared-contribution",{forced with active_rows=shared_finding});
  ("force-terminal-empty-cohort",{forced with cohort=[];active_rows=initial.facts});
  ("force-terminal-four-stages",{forced with policy=["entry";"decision";"check";"finish"];last_stage=4});
  ("deny-force-close",denied forced)]
let individual : clause action report = {
  requirement=Ears.r_12_7_5;enabled=(fun x -> Remove? x.instruction || ReadCohort? x.instruction);holds=valid;
  violate=(fun x o -> {o with current=(if None? o.current then Some (state x x.active_rows) else None)})}
let cohort : clause action report = {
  requirement=Ears.r_12_7_6;enabled=(fun x -> Evict? x.instruction);holds=valid;
  violate=(fun x o -> {o with settlements={project=root x;terminal=false;published=state x x.active_rows}::o.settlements})}
let force : clause action report = {
  requirement=Ears.r_12_7_7;enabled=(fun x -> Close? x.instruction);holds=valid;
  violate=(fun x o -> {o with completion=(if None? o.completion then Some x.previous else None)})}
let laws = [individual;cohort;force]
let complete (x:action) (o:report)
  : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  clause_step individual [cohort;force] x o;clause_step cohort [force] x o;
  clause_step force [] x o;match x.instruction with ReadCohort | Remove _ | Evict | Close -> ()
let consistent (x:action)
  : Lemma (ensures (clauses_hold laws x (answer x))) =
  let o = answer x in
  clause_step individual [cohort;force] x o;clause_step cohort [force] x o;
  clause_step force [] x o
let operation (shape_cfg:json) (encode_cfg:dispatch -> list string -> nat -> Tot json) =
  let spec : specification action report = {
    title="administerCohort";extent="Cohort roster reads, single/multi-stage eviction and forced closure through the authorised project routes";
    input=input_codec shape_cfg encode_cfg;output=output_codec;
    valid=valid;answer=answer;unique=unique;
    controls=[
      ("one worker remains and the opening stays unsettled",
        survivors one=["worker-b"] && (answer one).settlements=[]);
      ("denied eviction never settles",
        not (settles (denied all_members)) && not (settles (denied forced)) && not (settles read_roster));
      ("cohort read returns sorted roster with 200 and leaves workflow unsettled",
        (answer read_roster).status=200 && L.length (answer read_roster).roster=2 && (answer read_roster).settlements=[]);
      ("multi-stage eviction reconciles verdict deltas against prior settled phase",
        phase stage1_evict_fail = 0 && phase stage1_evict_pass = 2 &&
        not (closes stage1_evict_fail) && not (closes stage1_evict_pass));
      ("eviction settles only once and reopens under the same pin",
        (answer last).stored=(answer all_members).stored && Some? (visible all_members) && L.length (settlement all_members)=1);
      ("forced closure preserves contributions without a successor",
        None? (visible forced) && Some? (completion forced) &&
        find_datum d_peer.sd_id (storage forced).settled.p_datums=Some d_peer)];
    fixtures=fixtures} in
  distinguish spec laws complete consistent
