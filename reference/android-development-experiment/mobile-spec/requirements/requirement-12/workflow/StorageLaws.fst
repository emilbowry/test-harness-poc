module StorageLaws
open Conformance
open Workflow
open Recovery
open Wire
open Runtime
open FStar.List.Tot
module L = FStar.List.Tot
module S = FStar.String
module C = FStar.Char

(* Already witnessed rows enter the same sync route as pending work. Their
   effective credit is fixed. Settlement has its own independent input. *)
type replay = p:packet{L.for_all (fun d -> Some? d.sd_witness) p.p_datums}
type write = {
  before:packet;incoming:replay;prior:durable;settling:replay;email:string;terminal:pos;
  query_subject:string;query_email:string
}
type observation = {
  published:hot_state;active:hot_state;persisted:durable;contributed:list string
}
let lower_ascii_char (c:C.char) : C.char =
  let k = C.int_of_char c in if 65 <= k && k <= 90 then C.char_of_int (k + 32) else c
let lower_ascii (s:string) : string =
  S.string_of_list (L.map lower_ascii_char (S.list_of_string s))
let after_boundary (x:write) (d:sync_datum) =
  L.for_all (fun b -> not (held_at x.before x.prior.tenant b) ||
    compare_utc {left_ts=d.sd_created_at;right_ts=b.sd_created_at} > 0) x.before.p_datums
let surviving (x:write) =
  let ds = L.filter (after_boundary x) x.incoming.p_datums in
  let ids = L.map datum_key (ds @ x.before.p_datums) in
  let hs = L.filter (fun h -> L.mem h.ph_datum ids) x.incoming.p_holdings in
  canonical (join_packet {x.incoming with p_datums=ds;p_holdings=hs} x.before)
let stored (x:write) = {x.prior with settled=canonical (join_packet x.settling x.prior.settled)}
let contributed_ids (x:write) : list string =
  let s = stored x in
  let is_active = Fork.root_balance s.tenant s.settled <> x.terminal in
  let held_datum (d:sync_datum) = L.existsb (fun h -> h.ph_datum = d.sd_id) s.settled.p_holdings in
  let matches_caller (d:sync_datum) =
    d.sd_created_by = x.query_subject ||
    (match d.sd_witness with Some w -> lower_ascii w = lower_ascii x.query_email | None -> false) in
  if is_active && L.existsb (fun d -> held_datum d && matches_caller d) s.settled.p_datums
  then [s.address] else []
let absent (x:write) =
  L.existsb (fun d -> not (after_boundary x d) && None? (find_datum d.sd_id x.before.p_datums))
    x.incoming.p_datums
let placement_law (x:write) (o:observation) =
  o.active.rows.p_holdings=(surviving x).p_holdings && o.published.rows.p_holdings=o.active.rows.p_holdings
let admission_law (x:write) (o:observation) =
  o.active.rows.p_datums=(surviving x).p_datums && o.published.rows.p_datums=o.active.rows.p_datums
let identity (x:write) (s:hot_state) =
  s.workflow=x.prior.address && s.config_id=x.prior.config && s.members=[] && s.recovered=None
let structural_law (x:write) (o:observation) =
  identity x o.active && identity x o.published &&
  o.active.rows.p_nodes=(surviving x).p_nodes && o.published.rows.p_nodes=o.active.rows.p_nodes &&
  o.active.rows.p_rels=(surviving x).p_rels && o.published.rows.p_rels=o.active.rows.p_rels
let settlement_law (x:write) (o:observation) =
  o.persisted=stored x && o.contributed=contributed_ids x
let valid_storage (x:write) (o:observation) =
  admission_law x o && placement_law x o && structural_law x o && settlement_law x o
let example (x:write) : o:observation{valid_storage x o} =
  let active={workflow=x.prior.address;config_id=x.prior.config;members=[];recovered=None;rows=surviving x} in
  {active;published=active;persisted=stored x;contributed=contributed_ids x}
let unique (x:write) (a b:observation)
  : Lemma (requires valid_storage x a /\ valid_storage x b) (ensures a == b) = ()

let input_codec : codec write = {
  shape=record_of [("before",packet_codec.shape);("incoming",packet_codec.shape);("prior",durable_codec.shape);
    ("settling",packet_codec.shape);("email",text.shape);("terminal",integer.shape);
    ("querySubject",text.shape);("queryEmail",text.shape)] [];
  encode=(fun x -> JObj [("before",packet_codec.encode x.before);("incoming",packet_codec.encode x.incoming);
    ("prior",durable_codec.encode x.prior);("settling",packet_codec.encode x.settling);
    ("email",JStr x.email);("terminal",JInt x.terminal);
    ("querySubject",JStr x.query_subject);("queryEmail",JStr x.query_email)])
}
let output_codec : codec observation = {
  shape=record_of [("published",active_codec.shape);("active",active_codec.shape);
    ("persisted",durable_codec.shape);("contributed",array_of text.shape)] [];
  encode=(fun o -> JObj [("published",active_codec.encode o.published);("active",active_codec.encode o.active);
    ("persisted",durable_codec.encode o.persisted);("contributed",arr JStr o.contributed)])
}
let latest = with_opening initial.facts "root" later
let at_time (ts:string) : witnessed =
  let d=authored d_proto worker.subject ts in
  {d with sd_witness=Some worker.email;sd_delta=Some 1}
let repeated : witnessed = {d_peer with sd_witness=Some "second@example.invalid";sd_delta=Some (-1)}
let transaction (ts:string) : write = {
  before=latest;incoming=offered [at_time ts];email=worker.email;terminal=2;
  prior={archived with settled=offered [d_peer]};settling=offered [repeated;d_held];
  query_subject="stranger";query_email="stranger@example.invalid"
}
let early = transaction "2026-01-01T01:59:59.999999999Z"
let precise = transaction "2026-01-01T02:00:00.000000001Z"
let revised (n:pkt_node) : write =
  {precise with incoming={(offered [d_peer]) with p_nodes=[n;vertex "left"]}}
let unheld_prior : replay = {graph with p_datums=[d_peer]; p_holdings=[]}
let fixtures = [
  ("prior-opening",early);
  ("before-oldest",transaction "2025-12-31T23:59:59Z");
  ("equal-no-fraction",transaction later.sd_created_at);
  ("equal-trailing-zeros",transaction "2026-01-01T02:00:00.000Z");
  ("later-nanosecond",precise);
  ("later-half-second",transaction "2026-01-01T02:00:00.500Z");
  ("both-sides-of-boundary",{early with incoming=offered [at_time "2026-01-01T02:00:00Z";d_peer]});
  ("latest-not-last",{early with before=with_opening (with_opening graph "root" later) "root" marker});
  ("repeated-node-scalar",revised {(vertex "root") with pn_nominal=Some "other";pn_index=Some 7;
       pn_location=Some (1,2,3);pn_severity="high"});
  ("repeated-node-view",revised {(vertex "root") with pn_views=["v1";"v2";"extra"]});
  ("repeat-without-append",{precise with settling=offered [repeated]});
  ("contributed-by-subject-only",{precise with query_subject="worker-a";query_email="unrelated@example.invalid"});
  ("contributed-by-witness-only",{precise with query_subject="other-worker";query_email="PEER@EXAMPLE.INVALID"});
  ("contributed-unheld-excluded",{precise with prior={archived with settled=unheld_prior};
    settling=empty_packet;query_subject="worker-a";query_email="peer@example.invalid"})]
let instant : clause write observation = {
  requirement=Ears.r_12_7_1;enabled=(fun _ -> true);holds=admission_law;
  violate=(fun _ o -> {o with published={o.published with rows={o.published.rows with p_datums=[]}}})}
let placements : clause write observation = {
  requirement=Ears.r_12_7_2;enabled=(fun _ -> true);holds=placement_law;
  violate=(fun _ o -> {o with active={o.active with rows={o.active.rows with p_holdings=[]}}})}
let immutable : clause write observation = {
  requirement=Ears.r_12_7_3;enabled=(fun _ -> true);holds=structural_law;
  violate=(fun _ o -> {o with active={o.active with rows={o.active.rows with p_nodes=[]}}})}
let first_settlement : clause write observation = {
  requirement=Ears.r_12_7_4;enabled=(fun _ -> true);holds=settlement_law;
  violate=(fun _ o -> {o with persisted={o.persisted with settled=empty_packet}})}
let laws = [instant;placements;immutable;first_settlement]
let complete_storage (x:write) (o:observation)
  : Lemma (requires (clauses_hold laws x o)) (ensures (valid_storage x o)) =
  clause_step instant [placements;immutable;first_settlement] x o;
  clause_step placements [immutable;first_settlement] x o;
  clause_step immutable [first_settlement] x o;
  clause_step first_settlement [] x o
let consistent_storage (x:write)
  : Lemma (ensures (clauses_hold laws x (example x))) =
  let o = example x in
  clause_step instant [placements;immutable;first_settlement] x o;
  clause_step placements [immutable;first_settlement] x o;
  clause_step immutable [first_settlement] x o;
  clause_step first_settlement [] x o
let spec : specification write observation = {
  title="storeEvidence";extent="Witnessed contribution replays at successive openings, duplicate settlement and cold contributor indexing";
  input=input_codec;output=output_codec;valid=valid_storage;answer=example;unique=unique;
  controls=[
    ("nanosecond precision controls admission",absent early && not (absent precise));
    ("a repeated identity retains its earlier witness and credit",
     find_datum repeated.sd_id (stored precise).settled.p_datums=Some d_peer);
    ("contributor query matches held subject or witness independently",
     contributed_ids {precise with query_subject="worker-a";query_email="unrelated@example.invalid"} = [archived.address] &&
     contributed_ids {precise with query_subject="other-worker";query_email="PEER@EXAMPLE.INVALID"} = [archived.address] &&
     contributed_ids {precise with prior={archived with settled=unheld_prior};settling=empty_packet;
       query_subject="worker-a";query_email="peer@example.invalid"} = [])];
  fixtures=fixtures
}
let operation = distinguish spec laws complete_storage consistent_storage
