module Runtime
open Conformance
open Workflow
open Recovery
open Wire
open FStar.List.Tot
module L = FStar.List.Tot

let opt (#a:Type0) (f:a -> Tot json) (v:option a) = match v with None -> JNull | Some x -> f x
let member_codec : codec membership = {
  shape=record_of [("subject",text.shape);("email",text.shape);("role",nullable integer.shape)] [];
  encode=(fun m -> JObj [("subject",JStr m.subject);("email",JStr m.email);("role",opt JInt m.role)])
}
let prefix_codec : codec prefix = {
  shape=record_of [("cut",text.shape);("configurationId",text.shape);("publicationId",nullable text.shape);
    ("facts",packet_codec.shape)] [];
  encode=(fun p -> JObj [("cut",JStr p.cut_id);("configurationId",JStr p.prefix_config);
    ("publicationId",opt_str p.publication);("facts",packet_codec.encode p.facts)])
}
let durable_codec : codec durable = {
  shape=record_of [("tenant",text.shape);("workflowId",text.shape);("configurationId",text.shape);
    ("publicationId",nullable text.shape);("initialOpening",nullable datum_codec.shape);("settled",packet_codec.shape)] [];
  encode=(fun s -> JObj [
    ("tenant",JStr s.tenant);("workflowId",JStr s.address);("configurationId",JStr s.config);
    ("publicationId",opt_str s.publication_id);("initialOpening",opt datum_codec.encode s.original);
    ("settled",packet_codec.encode s.settled)])
}
let active_codec : codec hot_state = {
  shape=record_of [("workflowId",text.shape);("configurationId",text.shape);("members",array_of text.shape);
    ("recovered",nullable text.shape);("rows",packet_codec.shape)] [];
  encode=(fun s -> JObj [("workflowId",JStr s.workflow);("configurationId",JStr s.config_id);
    ("members",arr JStr s.members);("recovered",opt_str s.recovered);("rows",packet_codec.encode s.rows)])
}
let intervention_codec : codec intervention = {
  shape=record_of [("install",prefix_codec.shape);("recover",boolean.shape);("member",text.shape)] [];
  encode=(fun q -> JObj [("install",prefix_codec.encode q.installed);("recover",JBool q.use_recovery);
    ("member",JStr q.member)])
}
let request_codec : codec request = {
  shape=record_of [("caller",member_codec.shape);("project",text.shape);("workflowId",text.shape);
    ("recovery",nullable prefix_codec.shape);("upload",packet_codec.shape);("stored",nullable durable_codec.shape);
    ("priorMembers",array_of text.shape);("departures",array_of text.shape);("clearTerminal",boolean.shape);
    ("competing",nullable intervention_codec.shape);("retiring",boolean.shape);("readFails",boolean.shape)] [];
  encode=(fun x -> JObj [("caller",member_codec.encode x.caller);("project",JStr x.project);
    ("workflowId",JStr x.workflow_id);("recovery",opt prefix_codec.encode x.recovery);
    ("upload",packet_codec.encode x.upload);("stored",opt durable_codec.encode x.stored);
    ("priorMembers",arr JStr x.prior_members);("departures",arr JStr x.departures);
    ("clearTerminal",JBool x.clear_terminal);("competing",opt intervention_codec.encode x.competing);
    ("retiring",JBool x.retiring);("readFails",JBool x.read_fails)])
}
let notice_codec : codec publication = {
  shape=record_of [("project",text.shape);("active",active_codec.shape);("subject",text.shape);
    ("contributions",array_of text.shape)] [];
  encode=(fun p -> JObj [("project",JStr p.project_id);("active",active_codec.encode p.active);
    ("subject",JStr p.uploader);("contributions",arr JStr p.contributions)])
}
let outcome_codec : codec outcome = {
  shape=record_of [("reads",integer.shape);("resumptions",integer.shape);
    ("active",nullable active_codec.shape);("published",array_of notice_codec.shape)] [];
  encode=(fun o -> JObj [("reads",JInt o.reads);("resumptions",JInt o.resumptions);
    ("active",opt active_codec.encode o.active_work);("published",arr notice_codec.encode o.published)])
}
let worker : membership = {subject="worker-a";email="worker@example.invalid";role=Some 0}
let marker = boundary_evidence opening
let later = boundary_evidence {opening with boundary_time="2026-01-01T02:00:00Z"}
let graph : packet = {empty_packet with p_nodes=[vertex "root";vertex "left"];
  p_rels=[edge "root" "left"]}
let initial : prefix = {cut_id="left";prefix_config="config";publication=Some "publication";
                         facts=with_opening graph "root" marker}
let archived : durable = {tenant="root";address=key_of initial;config=initial.prefix_config;
  original=Some marker;publication_id=initial.publication;settled=canonical graph}
let offered (ds:list sync_datum) : p:packet{p.p_datums=ds} =
  {graph with p_datums=ds;p_holdings=L.map (fun d -> place "left" d.sd_id) ds}
let fresh : request = {
  caller=worker;project="root";workflow_id=key_of initial;recovery=Some initial;upload=offered [d_proto];
  stored=Some archived;prior_members=[];departures=[];clear_terminal=false;competing=None;
  retiring=false;read_fails=false}
let departed : request = {fresh with prior_members=[worker.subject];departures=[worker.subject]}
let prefix_with (p:packet) = Some {initial with facts=p}
let authored (d:pending) (by_author ts:string) : pending =
  {d with sd_id=Address.datum d.sd_note (sort_unique d.sd_photos) ts by_author;
          sd_created_by=by_author;sd_created_at=ts}
let recovery_fixtures : list (string * request) = [
  ("missing-initial-checkout",fresh);
  ("same-opening-second-member",{fresh with prior_members=["worker-b"]});
  ("service-resumption",{fresh with read_fails=true});
  ("later-stage",{fresh with caller={worker with role=Some 1}});
  ("non-worker",{fresh with caller={worker with role=None}});
  ("no-prefix",{fresh with recovery=None});
  ("foreign-project",{fresh with project="other"});
  ("distinct-workflow",{fresh with workflow_id=Address.workflow ["root";"right"] ["v1";"v2"]});
  ("no-opening",{fresh with recovery=prefix_with graph});
  ("no-root-placement",{fresh with recovery=prefix_with {initial.facts with p_holdings=[place "left" marker.sd_id]}});
  ("nonzero-marker",{fresh with recovery=prefix_with {initial.facts with p_datums=[{marker with sd_delta=Some 1}]}});
  ("only-witnessed",{fresh with upload=offered [d_peer]});
  ("other-author-among-pending",{fresh with upload=offered [d_proto;authored d_zero "worker-b" d_zero.sd_created_at]});
  ("earlier-than-opening",{fresh with upload=offered [authored d_proto worker.subject "2026-01-01T00:59:59.999Z"]});
  ("same-instant-as-opening",{fresh with upload=offered [authored d_proto worker.subject "2026-01-01T01:00:00Z"]});
  ("nanosecond-after-opening",{fresh with upload=offered [authored d_proto worker.subject "2026-01-01T01:00:00.000000001Z"]});
  ("missing-durable",{fresh with stored=None});
  ("absent-initial-marker",{fresh with stored=Some {archived with original=None}});
  ("retained-other-tenant",{fresh with stored=Some {archived with tenant="other"}});
  ("retained-other-pin",{fresh with stored=Some {archived with config="replacement"}});
  ("retained-other-opening",{fresh with stored=Some {archived with original=Some later}});
  ("prior-settlement",{fresh with stored=Some {archived with settled=offered [d_peer]}});
  ("suspended-contributions",{fresh with retiring=true});
  ("withdrawal",departed);
  ("settled-during-upload",{departed with clear_terminal=true});
  ("worker-departed",{departed with prior_members=[worker.subject;"worker-b"]});
  ("concurrent-pin",{fresh with competing=Some {installed={initial with prefix_config="other"};use_recovery=false;member="worker-b"}});
  ("concurrent-opening",{fresh with competing=Some {installed={initial with facts=with_opening graph "root" later};
    use_recovery=true;member="worker-b"}})
]
let rejected_recovery (x:request) (o:outcome) =
  o.reads=1 && o.resumptions=0 && o.published=[] && o.active_work=unchanged x
let changed (_:request) (o:outcome) = {o with reads=o.reads+1}
let restore_rule : clause request outcome =
  {requirement=Ears.r_13_7_1;enabled=(fun x -> restores x && x.prior_members=[]);
   holds=valid;violate=changed}
let authority_rule : clause request outcome =
  {requirement=Ears.r_13_7_2;enabled=(fun x -> not (authorised x));holds=rejected_recovery;violate=changed}
let timestamp_rule : clause request outcome =
  {requirement=Ears.r_13_7_3;enabled=(fun x -> authorised x && not (timely x));holds=rejected_recovery;violate=changed}
let retained_rule : clause request outcome =
  {requirement=Ears.r_13_7_4;enabled=(fun x -> candidate x && not x.read_fails && not (matching_cold x));
   holds=rejected_recovery;violate=changed}
let lifecycle_rule : clause request outcome =
  {requirement=Ears.r_13_7_5;enabled=(fun x -> candidate x && not x.read_fails && matching_cold x && not (available x));
   holds=rejected_recovery;violate=changed}
let resume_rule : clause request outcome =
  {requirement=Ears.r_13_7_6;enabled=(fun x -> candidate x && x.read_fails);
   holds=valid;violate=(fun _ o -> {o with resumptions=0})}
let second_rule : clause request outcome =
  {requirement=Ears.r_13_7_7;enabled=(fun x -> restores x && x.prior_members<>[]);
   holds=valid;violate=(fun _ o -> {o with active_work=None})}
let recovery_laws = [restore_rule;authority_rule;timestamp_rule;retained_rule;lifecycle_rule;resume_rule;second_rule]
let complete (x:request) (o:outcome)
  : Lemma (requires (clauses_hold recovery_laws x o)) (ensures (valid x o)) =
  clause_step restore_rule [authority_rule;timestamp_rule;retained_rule;lifecycle_rule;resume_rule;second_rule] x o;
  six_constraints authority_rule timestamp_rule retained_rule lifecycle_rule resume_rule second_rule x o;
  if restores x then () else (
    assert (active_after x == unchanged x);
    match active_after x with None -> () | Some _ -> ())
let consistent (x:request)
  : Lemma (ensures (clauses_hold recovery_laws x (result x))) =
  let o = result x in
  clause_step restore_rule [authority_rule;timestamp_rule;retained_rule;lifecycle_rule;resume_rule;second_rule] x o;
  clause_step authority_rule [timestamp_rule;retained_rule;lifecycle_rule;resume_rule;second_rule] x o;
  clause_step timestamp_rule [retained_rule;lifecycle_rule;resume_rule;second_rule] x o;
  clause_step retained_rule [lifecycle_rule;resume_rule;second_rule] x o;
  clause_step lifecycle_rule [resume_rule;second_rule] x o;
  clause_step resume_rule [second_rule] x o;
  clause_step second_rule [] x o;
  if restores x then () else (
    assert (active_after x == unchanged x);
    match active_after x with None -> () | Some _ -> ())
let recovery_spec : specification request outcome = {
  title="recoverCheckout";extent="Missing initial checkouts, overlapping recoveries, aborted or settled recovery and service resumption";
  input=request_codec;output=outcome_codec;valid=valid;answer=result;unique=unique;
  controls=[
    ("new active member and one publication after rereading the recovered state",
     (let o=result fresh in o.reads=2 && L.length o.published=1 &&
      (match o.active_work with Some state -> state.members=[worker.subject] &&
        state.recovered=Some marker.sd_id && L.length state.rows.p_datums=2 | None -> false)));
    ("a previous departure cannot be undone by retry",not (restores departed) &&
      not (restores {departed with prior_members=[worker.subject;"worker-b"]}));
    ("resume service without publication",(result {fresh with read_fails=true}).published=[] &&
      (result {fresh with read_fails=true}).resumptions=1)];
  fixtures=recovery_fixtures
}
let recovery_operation = distinguish recovery_spec recovery_laws complete consistent
