module Recovery
open Workflow
open FStar.List.Tot
module L = FStar.List.Tot

(* Recovery is an initial-checkout operation. The observed state is the
   retained opening, active members and complete evidence on both the hot
   read boundary and the notification boundary. The inputs describe a
   missing checkout, or an earlier recovery without the requesting member. *)
type prefix = {
  cut_id:string; prefix_config:string; publication:option string; facts:packet
}
type durable = {
  tenant:string; address:string; config:string; original:option sync_datum;
  publication_id:option string; settled:packet
}
type membership = {subject:string;email:string;role:option nat}
type hot_state = {
  workflow:string;config_id:string;members:list string;recovered:option string;rows:packet
}
type intervention = {
  installed:prefix; use_recovery:bool; member:string
}
type request = {
  caller:membership;project:string;workflow_id:string;
  recovery:option prefix;upload:proposal;stored:option durable;
  prior_members:list string;departures:list string;clear_terminal:bool;
  competing:option intervention;retiring:bool;read_fails:bool
}
type publication = {
  project_id:string;active:hot_state;uploader:string;contributions:list string
}
type outcome = {
  reads:int;resumptions:int;active_work:option hot_state;published:list publication
}
let root_of (p:packet) =
  match L.filter (fun edge ->
    not (L.existsb (fun r -> r.pr_child = edge.pr_parent) p.p_rels)) p.p_rels with
  | [] -> None | h::_ -> Some h.pr_parent
let key_of (p:prefix) =
  let hierarchy = lineage p.facts.p_rels p.cut_id (L.length p.facts.p_nodes) in
  let views = match lookup node_key p.cut_id p.facts.p_nodes with Some n -> n.pn_views | None -> [] in
  Address.workflow hierarchy views
let held_at (p:packet) (node:string) (d:sync_datum) =
  L.mem {ph_node=node;ph_datum=d.sd_id} p.p_holdings
let root_opening (p:prefix) (project:string) =
  match L.filter (fun d -> d.sd_delta=Some 0 && held_at p.facts project d) p.facts.p_datums with
  | [] -> None | h::_ -> Some h
let authorised (x:request) =
  x.caller.role = Some 0 &&
  (match x.recovery with
   | None -> false
   | Some p -> root_of p.facts = Some x.project && key_of p = x.workflow_id &&
               Some? (root_opening p x.project))
let timely (x:request) =
  let pending = L.filter is_proto x.upload.p_datums in
  match x.recovery with
  | None -> false
  | Some p ->
    (match root_opening p x.project with
     | None -> false
     | Some r -> pending <> [] && L.for_all (fun d ->
       d.sd_created_by = x.caller.subject &&
       compare_utc {left_ts=d.sd_created_at;right_ts=r.sd_created_at} > 0) pending)
let matching_cold (x:request) =
  match x.recovery,x.stored with
  | Some p,Some s ->
    s.tenant = x.project && s.config = p.prefix_config && s.settled.p_datums = [] &&
    (match root_opening p x.project,s.original with
     | Some r,Some o -> r.sd_id = o.sd_id
     | _ -> false)
  | _ -> false
let remaining (x:request) = sort_unique (L.filter (fun a -> not (L.mem a x.departures)) x.prior_members)
let available (x:request) =
  not x.retiring && None? x.competing && not x.clear_terminal &&
  not (L.mem x.caller.subject x.departures) && (x.prior_members = [] || remaining x <> [])
let candidate (x:request) = authorised x && timely x
let restores (x:request) = candidate x && not x.read_fails && matching_cold x && available x

let with_opening (p:packet) (project:string) (r:sync_datum) =
  join_packet p {p_nodes=[];p_rels=[];p_datums=[r];p_holdings=[{ph_node=project;ph_datum=r.sd_id}]}
let initial_state (x:request) (s:durable) (marker:sync_datum) (members:list string) : hot_state =
  {workflow=x.workflow_id;config_id=s.config;members=sort_unique members;
   recovered=Some marker.sd_id;rows=canonical (with_opening s.settled x.project marker)}
let unchanged (x:request) =
  match x.competing,x.stored with
  | Some rival,_ ->
    Some {workflow=x.workflow_id;config_id=rival.installed.prefix_config;
          members=(if rival.use_recovery then [rival.member] else []);
          recovered=(if rival.use_recovery then
            (match root_opening rival.installed x.project with None -> None | Some d -> Some d.sd_id)
            else None);
          rows=canonical rival.installed.facts}
  | None,Some s ->
    (match s.original with
     | Some marker -> if x.prior_members = [] || x.clear_terminal then None else
       Some (initial_state x s marker (remaining x))
     | _ -> None)
  | _ -> None
let active_after (x:request) =
  if not (restores x) then unchanged x else
  match x.stored with
  | Some s ->
    (match s.original with
     | Some marker ->
       let first = initial_state x s marker (x.caller.subject :: remaining x) in
       let pool,_ = apply_push first.rows.p_datums x.upload.p_datums x.caller.email in
       let placed = project_datums (held_ids_unique x.upload.p_holdings []) pool in
       Some {first with rows=canonical (join_packet {x.upload with p_datums=placed} first.rows)}
     | None -> None)
  | None -> None
let notifications (x:request) =
  match active_after x with
  | Some state -> if not (restores x) then [] else
    [{project_id=x.project;active={state with recovered=None};uploader=x.caller.subject;
      contributions=L.map datum_key (L.filter (fun d ->
        Some? (find_datum d.sd_id state.rows.p_datums)) x.upload.p_datums)}]
  | _ -> []
let valid (x:request) (o:outcome) =
  o.reads = (if restores x then 2 else 1) &&
  o.resumptions = (if x.read_fails && candidate x then 1 else 0) &&
  o.active_work = active_after x && o.published = notifications x
let result (x:request) : o:outcome{valid x o} =
  {reads=(if restores x then 2 else 1);resumptions=(if x.read_fails && candidate x then 1 else 0);
   active_work=active_after x;published=notifications x}
let unique (x:request) (a b:outcome)
  : Lemma (requires valid x a /\ valid x b) (ensures a == b) = ()
