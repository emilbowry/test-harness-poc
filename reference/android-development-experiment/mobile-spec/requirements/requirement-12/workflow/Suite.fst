module Suite
open FStar.List.Tot
open Conformance
open Workflow
open Wire
module L = FStar.List.Tot

(* ---- Operation 1: deriveIdentities (12.1.1-6) ---- *)

let wf_intent_codec : codec wf_intent = {
  shape = record_of [("hierarchy",array_of text.shape);("selectedViews",array_of text.shape);
                     ("semLabel",text.shape);("cfgTag",text.shape);("stage",integer.shape)] [];
  encode = (fun w -> JObj [("hierarchy",arr JStr w.hierarchy);("selectedViews",arr JStr w.views);
                           ("semLabel",JStr w.sem_label);("cfgTag",JStr w.cfg_tag);("stage",JInt w.stage)])
}
let datum_intent_codec : codec datum_intent = {
  shape = record_of [("note",nullable text.shape);("createdAt",text.shape);("createdBy",text.shape);
                     ("photoDigests",array_of text.shape);("witness",nullable text.shape);
                     ("delta",nullable integer.shape);("place",text.shape);("severity",text.shape);("location",array_of integer.shape)] [];
  encode = (fun d -> JObj [("note",opt_str d.d_note);("createdAt",JStr d.d_created_at);
                           ("createdBy",JStr d.d_created_by);("photoDigests",arr JStr d.d_photos);
                           ("witness",opt_str d.d_witness);("delta",opt_int d.d_delta);
                           ("place",JStr d.d_place);("severity",JStr d.d_severity);("location",arr JInt d.d_location)])
}

let w0 : wf_intent = {hierarchy=["proj-1";"unit-1";"veh-1"]; views=["v1";"v2"]; sem_label="Alpha"; cfg_tag="cfg-a"; stage=0}
let d0 : datum_intent = {d_note=Some "Scratch"; d_created_at="2026-01-01T00:00:00.000Z"; d_created_by="worker-a";
  d_photos=["p1";"p2"]; d_witness=Some "w@example.invalid"; d_delta=Some 1; d_place="n1"; d_severity="high";d_location=[1;2;3]}

let id_fixtures : list (string * identity_pair) = [
  ("identical", {wf_left=w0; wf_right=w0; d_left=d0; d_right=d0});
  ("wf-ignores-semantic-name", {wf_left=w0; wf_right={w0 with sem_label="Renamed"}; d_left=d0; d_right=d0});
  ("wf-ignores-config-hash", {wf_left=w0; wf_right={w0 with cfg_tag="cfg-b"}; d_left=d0; d_right={d0 with d_witness=None; d_delta=Some 0}});
  ("wf-ignores-phase", {wf_left=w0; wf_right={w0 with stage=2}; d_left=d0; d_right={d0 with d_place="n2"; d_severity="low";d_location=[4;5;6]}});
  ("wf-sensitive-path-order", {wf_left=w0; wf_right={w0 with hierarchy=["unit-1";"proj-1";"veh-1"]}; d_left=d0; d_right={d0 with d_photos=["p2";"p1"]}});
  ("wf-sensitive-path-node", {wf_left=w0; wf_right={w0 with hierarchy=["proj-1";"unit-1";"veh-2"]}; d_left=d0; d_right={d0 with d_photos=["p1";"p2";"p1"]}});
  ("wf-sensitive-view-order", {wf_left=w0; wf_right={w0 with views=["v2";"v1"]}; d_left={d0 with d_note=None}; d_right={d0 with d_note=Some ""}});
  ("wf-sensitive-view-value", {wf_left=w0; wf_right={w0 with views=["v1";"v3"]}; d_left=d0; d_right={d0 with d_note=Some "Other"}});
  ("datum-sensitive-author", {wf_left=w0; wf_right=w0; d_left=d0; d_right={d0 with d_created_by="worker-b"}});
  ("datum-sensitive-time", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_created_at="2026-01-01T00:00:00.001Z"}});
  ("datum-sensitive-photo-set", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_photos=["p1"]}});
  ("datum-ignores-witness", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_witness=None}});
  ("datum-ignores-credit", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_delta=Some (-1)}});
  ("datum-ignores-location", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_location=[8;3;2]}});
  ("datum-ignores-placement", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_place="another"}});
  ("datum-ignores-severity", {wf_left=w0;wf_right=w0;d_left=d0;d_right={d0 with d_severity="medium"}});
  ("utf16-framing", {wf_left={w0 with views=["🚂"]};wf_right={w0 with views=["🚲"]};
    d_left={d0 with d_note=Some "café 𝄞"};d_right={d0 with d_note=Some "café 𝄢"}})
]

let same_route (x:identity_pair) = same_workflow_intent x.wf_left x.wf_right
let same_evidence (x:identity_pair) = same_datum_intent x.d_left x.d_right
let reordered (x:identity_pair) = x.d_left.d_photos <> x.d_right.d_photos
let empty_difference (x:identity_pair) =
  (x.d_left.d_note = None && x.d_right.d_note = Some "") ||
  (x.d_right.d_note = None && x.d_left.d_note = Some "")
let wrong_route (_:identity_pair) (o:identity_outcome) = {o with workflow_right="wrong-" ^ o.workflow_right}
let wrong_evidence (_:identity_pair) (o:identity_outcome) = {o with datum_left="wrong-" ^ o.datum_left}
let id_law1 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_1;enabled=same_route;holds=workflow_addresses;violate=wrong_route}
let id_law2 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_2;enabled=(fun x -> not (same_route x));holds=workflow_addresses;violate=wrong_route}
let id_law3 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_3;enabled=(fun x -> same_evidence x && not (reordered x));holds=datum_addresses;violate=wrong_evidence}
let id_law4 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_4;enabled=(fun x -> same_evidence x && reordered x);holds=datum_addresses;violate=wrong_evidence}
let id_law5 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_5;enabled=(fun x -> not (same_evidence x) && empty_difference x);holds=datum_addresses;violate=wrong_evidence}
let id_law6 : clause identity_pair identity_outcome =
  {requirement=Ears.r_12_1_6;enabled=(fun x -> not (same_evidence x) && not (empty_difference x));holds=datum_addresses;violate=wrong_evidence}
let id_laws = [id_law1;id_law2;id_law3;id_law4;id_law5;id_law6]
let id_spec : specification identity_pair identity_outcome = {
  title = "deriveIdentities";
  extent = "Deterministic workflow and datum identity equivalence computed directly over concrete intent pairs.";
  input = {
    shape = record_of [("wfLeft",wf_intent_codec.shape);("wfRight",wf_intent_codec.shape);
                       ("dLeft",datum_intent_codec.shape);("dRight",datum_intent_codec.shape)] [];
    encode = (fun x -> JObj [("wfLeft",wf_intent_codec.encode x.wf_left);("wfRight",wf_intent_codec.encode x.wf_right);
                             ("dLeft",datum_intent_codec.encode x.d_left);("dRight",datum_intent_codec.encode x.d_right)])
  };
  output = {
    shape=record_of [("workflowLeft",text.shape);("workflowRight",text.shape);
                     ("datumLeft",text.shape);("datumRight",text.shape)] [];
    encode=(fun o -> JObj [("workflowLeft",JStr o.workflow_left);("workflowRight",JStr o.workflow_right);
                           ("datumLeft",JStr o.datum_left);("datumRight",JStr o.datum_right)])
  };
  valid=identity_valid;answer=identity_witness;unique=identity_unique;
  controls=[
    ("workflow addresses coincide exactly on matching ordered intent",
      L.for_all (fun (_,x) -> let o = identity_witness x in (o.workflow_left = o.workflow_right) = same_route x) id_fixtures);
    ("datum identity factors through authored content and photograph sets",
      L.for_all (fun (_,x) -> let o = identity_witness x in (o.datum_left = o.datum_right) = same_evidence x) id_fixtures);
    ("workflow and datum intent equivalence distinguish every significant field",
      same_workflow_intent w0 {w0 with sem_label="X"; cfg_tag="Y"; stage=9} &&
      not (same_workflow_intent w0 {w0 with hierarchy=["other"]}) &&
      not (same_workflow_intent w0 {w0 with views=["other"]}) &&
      same_datum_intent d0 {d0 with d_photos=["p2";"p1"]; d_witness=None; d_delta=None} &&
      not (same_datum_intent d0 {d0 with d_note=None}) &&
      not (same_datum_intent d0 {d0 with d_created_at="2026-01-02T00:00:00Z"}) &&
      not (same_datum_intent d0 {d0 with d_created_by="other"}) &&
      not (same_datum_intent d0 {d0 with d_photos=["p1"]}))];
  fixtures=id_fixtures
}
(* ---- Operation 2: noteCodec (12.2.1-6) ---- *)

let mat_codec : codec material_entry = {
  shape = record_of [("name",text.shape);("cost",integer.shape);("finite",boolean.shape)] [];
  encode = (fun m -> JObj [("name",JStr m.mat_name);("cost",JInt m.mat_cost);("finite",JBool m.mat_finite)])
}
let meta_codec : codec note_meta = {
  shape = record_of [("verdict",nullable text.shape);("materials",array_of mat_codec.shape);
                     ("timeSpent",nullable integer.shape);("timeFinite",boolean.shape)] [];
  encode = (fun m -> JObj [("verdict",opt_str m.m_verdict);("materials",arr mat_codec.encode m.m_materials);
                           ("timeSpent",opt_int m.m_time);("timeFinite",JBool m.m_time_finite)])
}
let empty_m : note_meta = {m_verdict=None; m_materials=[]; m_time=None; m_time_finite=true}

let encode_note_input (x:raw_note_input) : json =
  match x with
  | ActCompose m prose ->
    JObj [("kind",JStr "compose");("meta",meta_codec.encode m);("patch",JNull);("prose",opt_str prose);("raw",JNull)]
  | ActMerge bm prose pm ->
    JObj [("kind",JStr "merge");("meta",meta_codec.encode bm);("patch",meta_codec.encode pm);("prose",opt_str prose);("raw",JNull)]
  | ActParseMalformed raw ->
    JObj [("kind",JStr "parse-raw");("meta",JNull);("patch",JNull);("prose",JNull);("raw",JStr raw)]
  | ActParseWithMeta m prose ->
    JObj [("kind",JStr "parse-meta");("meta",meta_codec.encode m);("patch",JNull);("prose",JStr prose);("raw",JNull)]

let note_fixtures : list (string * raw_note_input) = [
  ("round-trip-full", ActCompose {m_verdict=Some "pass"; m_materials=[{mat_name="Bolt";mat_cost=10;mat_finite=true};{mat_name="Washer";mat_cost=2;mat_finite=true}]; m_time=Some 6; m_time_finite=true} (Some "Checked hinge"));
  ("strip-preserve-whitespace", ActCompose {empty_m with m_verdict=Some "fail"} (Some "  leading space\nsecond line  "));
  ("escaped-braces",ActCompose {empty_m with m_verdict=Some "pass";
    m_materials=[{mat_name="bolt } ]]\" {\\";mat_cost=0;mat_finite=true}]} (Some "]] end"));
  ("malformed-prefix", ActParseMalformed "[[META {bad json}]]keep me");
  ("unclosed-prefix", ActParseMalformed "[[META {\"verdict\":\"pass\"}still open");
  ("empty-meta-null", ActCompose empty_m None);
  ("empty-meta-blank", ActCompose empty_m (Some ""));
  ("reserved-prefix-in-empty-compose", ActCompose empty_m (Some "[[META {\"verdict\":\"pass\"}]]x"));
  ("merge-empty-becomes-absent", ActMerge empty_m (Some "") empty_m);
  ("merge-no-prose", ActMerge empty_m None {empty_m with m_verdict=Some "fail"});
  ("merge-update-time", ActMerge {empty_m with m_verdict=Some "fail";m_time=Some 3}
     (Some "prose") {empty_m with m_time=Some 0});
  ("merge-update-verdict", ActMerge {m_verdict=Some "pass"; m_materials=[{mat_name="Bolt";mat_cost=4;mat_finite=true}]; m_time=Some 3; m_time_finite=true} (Some "  Keep prose") {empty_m with m_verdict=Some "fail"});
  ("sanitise-invalid-meta", ActParseWithMeta {m_verdict=Some "maybe"; m_materials=[{mat_name="Bad";mat_cost=0;mat_finite=false};{mat_name="ValidPart";mat_cost=8;mat_finite=true}]; m_time=Some 0; m_time_finite=false} "After block")
]

let broken_text (_:raw_note_input) (o:note_outcome) = {o with text="!" ^ o.text}
let broken_meta (_:raw_note_input) (o:note_outcome) =
  {o with composed_is_null=not o.composed_is_null}
let compose_metadata (x:raw_note_input) = match x with ActCompose m _ -> not (empty_meta m) | _ -> false
let note_law1 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_1;enabled=compose_metadata;holds=meta_law;violate=broken_meta}
let note_law2 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_2;enabled=(fun x -> compose_metadata x || ActParseWithMeta? x);
   holds=text_law;violate=broken_text}
let note_law3 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_3;enabled=(fun x -> ActParseMalformed? x);holds=note_valid;violate=broken_text}
let note_law4 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_4;enabled=(fun x -> ActCompose? x && not (compose_metadata x));holds=note_valid;violate=broken_meta}
let note_law5 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_5;enabled=(fun x -> ActMerge? x);holds=note_valid;violate=broken_text}
let note_law6 : clause raw_note_input note_outcome =
  {requirement=Ears.r_12_2_6;enabled=(fun x -> ActParseWithMeta? x);holds=meta_law;
   violate=(fun _ o -> {o with verdict=Some "unknown"})}
let note_laws = [note_law1;note_law2;note_law3;note_law4;note_law5;note_law6]
let note_spec : specification raw_note_input note_outcome = {
  title = "noteCodec";
  extent = "Structured note metadata composition, parsing, verbatim whitespace preservation, malformed/unclosed passthrough, empty metadata handling, metadata merging and invalid/non-finite sanitisation over concrete inputs.";
  input = {
    shape = record_of [("kind",text.shape);("meta",nullable meta_codec.shape);
                       ("patch",nullable meta_codec.shape);("prose",nullable text.shape);
                       ("raw",nullable text.shape)] [];
    encode = encode_note_input
  };
  output = {
    shape = record_of [("composedIsNull",boolean.shape);("composedHasPrefix",boolean.shape);
                       ("verdict",nullable text.shape);("materialNames",array_of text.shape);
                       ("materialCosts",array_of integer.shape);("timeSpent",nullable integer.shape);
                       ("text",text.shape);("extractedText",text.shape);("extractedVerdict",nullable text.shape)] [];
    encode = (fun o -> JObj [
      ("composedIsNull",JBool o.composed_is_null);("composedHasPrefix",JBool o.composed_has_prefix);
      ("verdict",opt_str o.verdict);("materialNames",arr JStr o.material_names);
      ("materialCosts",arr JInt o.material_costs);("timeSpent",opt_int o.time_spent);
      ("text",JStr o.text);("extractedText",JStr o.extracted_text);("extractedVerdict",opt_str o.extracted_verdict)])
  };
  valid = note_valid; answer = note_witness; unique = note_unique;
  controls = [
    ("null empty meta stays null whereas blank stays non-null",
      (note_witness (ActCompose empty_m None)).composed_is_null &&
      not (note_witness (ActCompose empty_m (Some ""))).composed_is_null);
    ("reserved meta prefix in untagged compose parses deterministically",
      (let o = note_witness (ActCompose empty_m (Some "[[META {\"verdict\":\"pass\"}]]x")) in
       not o.composed_is_null && o.composed_has_prefix && o.verdict = Some "pass" && o.text = "x"));
    ("valid_verdict accepts only pass and fail",
      valid_verdict (Some "pass") = Some "pass" && valid_verdict (Some "fail") = Some "fail" &&
      valid_verdict (Some "maybe") = None && valid_verdict None = None);
    ("merge without prose or structured fields returns an absent note",
     (note_witness (ActMerge empty_m (Some "") empty_m)).composed_is_null);
    ("invalid metadata values omitted cleanly",
      (let o = note_witness (ActParseWithMeta {m_verdict=Some "maybe"; m_materials=[{mat_name="Bad";mat_cost=0;mat_finite=false};{mat_name="ValidPart";mat_cost=8;mat_finite=true}]; m_time=Some 0; m_time_finite=false} "After block") in
       o.verdict = None && o.time_spent = None && o.material_names = ["ValidPart"]))
  ];
  fixtures = note_fixtures
}

let id_complete (x:identity_pair) (v:identity_outcome)
  : Lemma (requires (clauses_hold id_laws x v)) (ensures (identity_valid x v)) =
  six_constraints id_law1 id_law2 id_law3 id_law4 id_law5 id_law6 x v
let id_consistent (x:identity_pair)
  : Lemma (ensures (clauses_hold id_laws x (identity_witness x))) =
  let v = identity_witness x in
  clause_step id_law1 [id_law2;id_law3;id_law4;id_law5;id_law6] x v;
  clause_step id_law2 [id_law3;id_law4;id_law5;id_law6] x v;
  clause_step id_law3 [id_law4;id_law5;id_law6] x v;
  clause_step id_law4 [id_law5;id_law6] x v;
  clause_step id_law5 [id_law6] x v;
  clause_step id_law6 [] x v
let note_complete (x:raw_note_input) (v:note_outcome)
  : Lemma (requires (clauses_hold note_laws x v)) (ensures (note_valid x v)) =
  six_constraints note_law1 note_law2 note_law3 note_law4 note_law5 note_law6 x v;
  match x with ActCompose _ _ | ActParseMalformed _ | ActMerge _ _ _ | ActParseWithMeta _ _ -> ()
let note_consistent (x:raw_note_input)
  : Lemma (ensures (clauses_hold note_laws x (note_witness x))) =
  let v = note_witness x in
  clause_step note_law1 [note_law2;note_law3;note_law4;note_law5;note_law6] x v;
  clause_step note_law2 [note_law3;note_law4;note_law5;note_law6] x v;
  clause_step note_law3 [note_law4;note_law5;note_law6] x v;
  clause_step note_law4 [note_law5;note_law6] x v;
  clause_step note_law5 [note_law6] x v;
  clause_step note_law6 [] x v

let p_tree : packet = {
  p_nodes=[vertex "root";{(vertex "branch") with pn_index=Some 3};vertex "comp-a";
    {(vertex "finding-a") with pn_nominal=None};vertex "comp-b"];
  p_rels=[edge "root" "branch";edge "branch" "comp-a";edge "comp-a" "finding-a";edge "branch" "comp-b"];
  p_datums=[{(evidence "dr" 0) with sd_note=None;sd_photos=[]};evidence "da" 1;evidence "db" (-1)];
  p_holdings=[place "root" "dr";place "finding-a" "da";place "comp-b" "db";place "comp-b" "da"]
}
let p_disjoint_b : packet = {
  p_nodes=[vertex "finding-b"];p_rels=[edge "comp-b" "finding-b"];
  p_datums=[evidence "dc" 1];p_holdings=[place "finding-b" "dc"]
}
let p_extra_c : packet = {
  p_nodes=[vertex "finding-c"];p_rels=[edge "comp-b" "finding-c"];
  p_datums=[evidence "dd" (-1)];p_holdings=[place "finding-c" "dd"]
}
(* This deliberately conflicting snapshot tests the packet operator.
   Once admitted, a node's metadata is immutable in the hot store. *)
let p_collide_b : packet = {
  p_nodes=[{(vertex "comp-a") with pn_nominal=Some "new-name";pn_views=["v3";"v4"];
    pn_index=Some 4;pn_location=Some (1,2,3);pn_severity="high"}];
  p_rels=[edge "branch" "comp-a"];
  p_datums=[{(evidence "da" 0) with sd_note=Some "replacement";sd_created_by="second";
    sd_created_at="2026-01-02T02:00:00Z";sd_photos=["p2";"p3"];sd_witness=Some "later@example.invalid"}];
  p_holdings=[place "finding-a" "da"]
}
let p_recredit : packet =
  {empty_packet with p_datums=[{(evidence "da" 0) with sd_witness=Some "peer@example.invalid"}]}
let p_ambiguous_keys : packet =
  {p_nodes=[vertex "x/y";vertex "x";vertex "z";vertex "y/z";vertex "a:b";vertex "a"];
   p_rels=[edge "x/y" "z";edge "x" "y/z"];
   p_datums=[evidence "c" 1;evidence "b:c" 0];
   p_holdings=[place "a:b" "c";place "a" "b:c"]}
let query : packet_query =
  {pkt_a=p_tree;pkt_b=p_disjoint_b;pkt_c=p_extra_c;anchors=["comp-a"];cut="branch"}
let packet_fixtures : list (string * packet_query) = [
  ("disjoint-packets-and-projections",query);
  ("colliding-key-right-bias",{query with pkt_b=p_collide_b});
  ("multi-anchor-projection",{query with pkt_c=p_collide_b;anchors=["comp-a";"comp-b"]});
  ("recredit-same-content",{query with pkt_b=p_recredit;pkt_c=p_collide_b});
  ("pair-keys-with-delimiters",{query with pkt_b=p_ambiguous_keys;pkt_c=empty_packet});
  ("identity-with-empty-packet",{query with pkt_b=empty_packet;pkt_c=empty_packet;anchors=[]})
]
let apart (q:packet_query) = disjoint q.pkt_a q.pkt_b
let extra_vertex (p:packet) = {p with p_nodes=vertex "extra" :: p.p_nodes}
let wrong_union (_:packet_query) (o:packet_outcome) = {o with joined_ab=extra_vertex o.joined_ab}
let packet_law1 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_1;enabled=(fun _ -> true);holds=self_law;
   violate=(fun _ o -> {o with self_join=extra_vertex o.self_join})}
let packet_law2 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_2;enabled=(fun _ -> true);holds=group_law;
   violate=(fun _ o -> {o with right_group=extra_vertex o.right_group})}
let packet_law3 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_3;enabled=apart;holds=union_law;violate=wrong_union}
let packet_law4 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_4;enabled=(fun q -> not (apart q));holds=union_law;violate=wrong_union}
let packet_law5 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_5;enabled=(fun _ -> true);holds=descendants_law;
   violate=(fun _ o -> {o with descendant=extra_vertex o.descendant})}
let packet_law6 : clause packet_query packet_outcome =
  {requirement=Ears.r_12_3_6;enabled=(fun _ -> true);holds=rooted_law;
   violate=(fun _ o -> {o with workflow_id="wrong-" ^ o.workflow_id})}
let packet_laws = [packet_law1;packet_law2;packet_law3;packet_law4;packet_law5;packet_law6]
let packet_complete (x:packet_query) (v:packet_outcome)
  : Lemma (requires (clauses_hold packet_laws x v)) (ensures (packet_valid x v)) =
  six_constraints packet_law1 packet_law2 packet_law3 packet_law4 packet_law5 packet_law6 x v
let packet_consistent (x:packet_query)
  : Lemma (ensures (clauses_hold packet_laws x (packet_witness x))) =
  let v = packet_witness x in
  clause_step packet_law1 [packet_law2;packet_law3;packet_law4;packet_law5;packet_law6] x v;
  clause_step packet_law2 [packet_law3;packet_law4;packet_law5;packet_law6] x v;
  clause_step packet_law3 [packet_law4;packet_law5;packet_law6] x v;
  clause_step packet_law4 [packet_law5;packet_law6] x v;
  clause_step packet_law5 [packet_law6] x v;
  clause_step packet_law6 [] x v
let packet_spec : specification packet_query packet_outcome = {
  title="packetAlgebra";extent="Relational joins, same-key revisions and rooted and descendant projections over typed records";
  input={shape=record_of [("a",packet_codec.shape);("b",packet_codec.shape);("c",packet_codec.shape);
                          ("anchors",array_of text.shape);("cut",text.shape)] [];
    encode=(fun q -> JObj [("a",packet_codec.encode q.pkt_a);("b",packet_codec.encode q.pkt_b);
       ("c",packet_codec.encode q.pkt_c);("anchors",arr JStr q.anchors);("cut",JStr q.cut)])};
  output={
    shape=record_of [("selfJoin",packet_codec.shape);("leftGroup",packet_codec.shape);("rightGroup",packet_codec.shape);
       ("joinedAb",packet_codec.shape);("joinedBa",packet_codec.shape);("descendant",packet_codec.shape);
       ("rooted",packet_codec.shape);("workflowId",text.shape)] [];
    encode=(fun o -> JObj [("selfJoin",packet_codec.encode o.self_join);("leftGroup",packet_codec.encode o.left_group);
       ("rightGroup",packet_codec.encode o.right_group);("joinedAb",packet_codec.encode o.joined_ab);
       ("joinedBa",packet_codec.encode o.joined_ba);("descendant",packet_codec.encode o.descendant);
       ("rooted",packet_codec.encode o.rooted);("workflowId",JStr o.workflow_id)])};
  valid=packet_valid;answer=packet_witness;unique=packet_unique;
  controls=[
    ("both union orders on disjoint keys",
     L.for_all (fun (_,q) -> let o = packet_witness q in not (apart q) || o.joined_ab = o.joined_ba) packet_fixtures);
    ("lookup returns matching element or none",
      lookup node_key "comp-a" p_tree.p_nodes = Some (vertex "comp-a") &&
      lookup node_key "missing" p_tree.p_nodes = None);
    ("same-ID metadata and evidence from the replacement",
     (let o = packet_witness {query with pkt_b=p_collide_b} in
     lookup node_key "comp-a" o.joined_ab.p_nodes = lookup node_key "comp-a" p_collide_b.p_nodes &&
     lookup datum_key "da" o.joined_ab.p_datums = lookup datum_key "da" p_collide_b.p_datums &&
     o.joined_ab <> o.joined_ba));
    ("only anchored evidence and its placements",
     (let o = packet_witness query in
     L.map node_key o.descendant.p_nodes = ["comp-a";"finding-a"] &&
     o.descendant.p_holdings = [place "finding-a" "da"] && L.map datum_key o.descendant.p_datums = ["da"] &&
     L.map node_key o.rooted.p_nodes = ["branch";"comp-a";"finding-a";"root"]))];
  fixtures=packet_fixtures
}

(* Dispatch stimulus. Both configured term and type relationships are
   explicit. A child index comes from the parent's ordered type members. *)
let identifier_shape = record_of [("id",text.shape)] []
let id_record (id:string) = JObj [("id",JStr id)]
let entity_shape = record_of [
  ("id",text.shape);("category",text.shape);("kind",text.shape);
  ("typeId",text.shape);("nominal_id",text.shape);
  ("children",array_of (record_of [("childKind",text.shape);("ordered",boolean.shape);
    ("members",array_of identifier_shape)] []))] ["typeId";"nominal_id"]
let cfg_shape = record_of [
  ("configuration_id",text.shape);("kinds",array_of text.shape);("dispatchKind",text.shape);
  ("entities",array_of entity_shape);("roles",array_of text.shape);
  ("capabilities",dictionary_of (record_of [("commit",boolean.shape);("propagate",boolean.shape)] []));
  ("workerAccountCaps",dictionary_of integer.shape);("photosPerWorkerPerEntity",integer.shape);
  ("semanticNames",dictionary_of text.shape);
  ("views",array_of (record_of [("id",text.shape);("values",array_of identifier_shape)] []))] []
let stage_shape = record_of [("id",text.shape);("index",integer.shape)] ["index"]
let init_shape = record_of [("configuration",cfg_shape);
  ("path",record_of [("root",stage_shape);("descendants",array_of stage_shape)] []);
  ("selectedViewValues",array_of text.shape)] []
let type_id (id:string) = "type-" ^ id
let rec entities (levels:list depth) : list json =
  match levels with
  | [] -> []
  | h::tl ->
    let children (map_id:string -> Tot string) =
      match tl with
      | [] -> JArr []
      | child::_ -> JArr [JObj [("childKind",JStr child.kind);("ordered",JBool true);
          ("members",arr (fun id -> id_record (map_id id)) child.terms)]] in
    L.concatMap (fun id -> [
      JObj [("id",JStr (type_id id));("category",JStr "type");("kind",JStr h.kind);
            ("children",children type_id)];
      JObj [("id",JStr id);("category",JStr "term");("kind",JStr h.kind);
            ("nominal_id",JStr (nominal id));("typeId",JStr (type_id id));("children",children (fun x -> x))]
    ]) h.terms @ entities tl
let policy_payload (cfg:dispatch) (roles:list string) (capacity:nat) =
  let dispatch_kind = match L.rev cfg.levels with [] -> "" | h::_ -> h.kind in
  JObj [
      ("configuration_id",JStr cfg.pin);("kinds",arr (fun level -> JStr level.kind) cfg.levels);
      ("dispatchKind",JStr dispatch_kind);("entities",JArr (entities cfg.levels));
      ("roles",arr JStr roles);("capabilities",JObj (L.map (fun key -> key,JObj [("commit",JBool true);("propagate",JBool true)]) roles));
      ("workerAccountCaps",JObj (L.map (fun key -> key,JInt capacity) roles));("photosPerWorkerPerEntity",JInt 4);
      ("semanticNames",JObj []);
      ("views",arr (fun d -> JObj [("id",JStr d.dimension_id);("values",arr id_record d.values)]) cfg.dimensions)]
let init_request (cfg:dispatch) =
  let root_id,tail = match cfg.levels with [] -> "",[] | h::tl -> h.chosen,tl in
  let desc (l:depth) = JObj ([("id",JStr l.chosen)] @ optional "index" JInt (idx_of l.chosen l.terms 0)) in
  JObj [
    ("configuration",policy_payload cfg ["entry"] 2);
    ("path",JObj [("root",id_record root_id);("descendants",arr desc tail)]);
    ("selectedViewValues",arr JStr (selected_views cfg))]
let prefix_codec : codec prefix_node = {
  shape=record_of [("node",text.shape);("nominal_id",nullable text.shape);
    ("configuration_id",text.shape);("workflow_id",text.shape);("index",nullable integer.shape);
    ("views",array_of text.shape);("datumCount",integer.shape);("childCount",integer.shape)] [];
  encode=(fun n -> JObj [
    ("node",JStr n.prefix_id);("nominal_id",opt_str n.prefix_nominal);("configuration_id",JStr n.prefix_pin);
    ("workflow_id",JStr n.prefix_workflow);("index",opt_int n.prefix_index);
    ("views",arr JStr n.prefix_views);("datumCount",JInt n.datum_count);("childCount",JInt n.child_count)])
}
let boundary_codec : codec boundary = {
  shape=record_of [("createdAt",text.shape);("witness",text.shape);("delta",integer.shape)] [];
  encode=(fun b -> JObj [("createdAt",JStr b.boundary_time);("witness",JStr b.boundary_witness);
                         ("delta",JInt b.boundary_delta)])
}
let packet_option = function None -> JNull | Some p -> packet_codec.encode p
let admission_codec : codec admission_input = {
  shape=record_of [("init",init_shape);("boundary",boundary_codec.shape);
    ("held",nullable packet_codec.shape);("push",packet_codec.shape);("authorEmail",text.shape)] [];
  encode=(fun x -> JObj [("init",init_request x.configuration);("boundary",boundary_codec.encode x.opening);
    ("held",packet_option x.held);("push",packet_codec.encode x.push);("authorEmail",JStr x.author_email)])
}
let result_codec : codec admission_outcome = {
  shape=record_of [("prefix",array_of prefix_codec.shape);("marker",datum_codec.shape);
    ("rows",packet_codec.shape);("transitioned",array_of text.shape)] [];
  encode=(fun o -> JObj [("prefix",arr prefix_codec.encode o.prefix);("marker",datum_codec.encode o.marker);
    ("rows",packet_codec.encode o.rows);("transitioned",arr JStr o.transitioned)])
}

let project : depth = {kind="project";terms=["project-1"];chosen="project-1"}
let middle : depth = {kind="unit";terms=["unit-0";"unit-1"];chosen="unit-1"}
let cut : depth = {kind="target";terms=["cut-0";"cut-1";"cut-2"];chosen="cut-1"}
let site : dimension = {dimension_id="site";values=["west";"east"];selected="west"}
let dispatch_config : dispatch = {pin="pin-a";levels=[project;middle;cut];dimensions=[site]}
let short_config : dispatch = {pin="pin-b";levels=[project;{cut with chosen="cut-2"}];
  dimensions=[{site with selected="east"};{dimension_id="run";values=["first";"second"];selected="second"}]}
let deep_config : dispatch = {pin="pin-c";levels=[project;{kind="group";terms=["branch"];chosen="branch"};
  middle;{cut with chosen="cut-0"}];dimensions=[]}
let base_adm : admission_input = {
  configuration=dispatch_config;opening;held=None;push=proposed [d_proto];author_email="worker@example.invalid"
}
let replay : admission_input = {base_adm with configuration=short_config;
  opening={opening with boundary_delta=1;boundary_witness="owner@example.invalid"};
  held=Some (proposed [d_held]);push=proposed [d_replay;d_zero]}
let with_history : admission_input = {base_adm with configuration=deep_config;push=proposed [d_peer;d_closed]}
let admission_fixtures : list (string * admission_input) = [
  ("accept-new-proto",base_adm);
  ("skip-already-held",replay);
  ("preserve-witnessed-and-deltaless",with_history);
  ("prune-unreferenced-datum",{base_adm with push={(proposed [d_proto;d_zero]) with
    p_holdings=[place "left" d_proto.sd_id]}});
  ("one-negative-transition-two-placements",{base_adm with push={(proposed [d_negative]) with
    p_holdings=[place "left" d_negative.sd_id;place "right" d_negative.sd_id]}});
  ("only-replayed",{replay with push=proposed [d_replay]});
  ("witnessed-and-new",{base_adm with push=proposed [d_peer;d_zero]});
  ("all-lifecycles",{replay with push=proposed [d_replay;d_closed;d_negative]})
]

(* Classify by identity before testing evidence. A held contribution
   retains its previous value, fresh submissions gain a witness and
   historical contributions keep their existing witness. A placement
   selects the identity. It cannot rewrite the associated evidence. *)
let repeated (x:admission_input) (d:sync_datum) = Some? (find_datum d.sd_id (stored x))
let replay_ids (x:admission_input) =
  L.map datum_key (L.filter (repeated x) x.push.p_datums)
let first_is_witnessed (push:list sync_datum) (d:sync_datum) =
  match find_datum d.sd_id push with Some first -> Some? first.sd_witness | None -> false
let witnessed_ids (x:admission_input) =
  L.map datum_key (L.filter (fun d -> not (repeated x d) && first_is_witnessed x.push.p_datums d) x.push.p_datums)
let pending_ids (x:admission_input) =
  L.map datum_key (L.filter (fun d -> not (repeated x d) && is_proto d) x.push.p_datums)
let overlaps (xs ys:list string) = L.existsb (fun id -> L.mem id ys) xs

let rec agree_on (ids:list string) (wanted seen:list sync_datum) : Tot bool (decreases wanted) =
  match wanted,seen with
  | a::ts,b::us -> (not (L.mem a.sd_id ids) || a=b) && agree_on ids ts us
  | _ -> true
let rec agree_on_refl (ids:list string) (xs:list sync_datum)
  : Lemma (ensures (agree_on ids xs xs)) (decreases xs) =
  match xs with [] -> () | _::t -> agree_on_refl ids t
let evidence_agrees (ids:list string) (x:admission_input) (o:admission_outcome) =
  agree_on ids (retained x) o.rows.p_datums
let rec remainder (a b c:list string) (wanted seen:list sync_datum) : Tot bool (decreases wanted) =
  match wanted,seen with
  | h::ts,k::us ->
    h.sd_id=k.sd_id && (L.mem h.sd_id a || L.mem h.sd_id b || L.mem h.sd_id c || h=k)
    && remainder a b c ts us
  | [],[] -> true
  | _ -> false
let rec remainder_refl (a b c:list string) (xs:list sync_datum)
  : Lemma (ensures (remainder a b c xs xs)) (decreases xs) =
  match xs with [] -> () | _::t -> remainder_refl a b c t
let projection (x:admission_input) (o:admission_outcome) =
  o.rows.p_nodes=x.push.p_nodes && o.rows.p_rels=x.push.p_rels && o.rows.p_holdings=x.push.p_holdings &&
  remainder (replay_ids x) (pending_ids x) (witnessed_ids x) (retained x) o.rows.p_datums
let rec combine_evidence (a b c:list string) (wanted seen:list sync_datum)
  : Lemma (requires (remainder a b c wanted seen /\
      (a=[] \/ agree_on a wanted seen) /\ (b=[] \/ agree_on b wanted seen) /\
      (c=[] \/ agree_on c wanted seen)))
      (ensures wanted == seen) (decreases wanted)
  = match wanted,seen with
    | h::ts,k::us ->
      if a=[] then assert (not (L.mem h.sd_id a));
      if b=[] then assert (not (L.mem h.sd_id b));
      if c=[] then assert (not (L.mem h.sd_id c));
      combine_evidence a b c ts us
    | _ -> ()
let rec find_at_end_datum (xs:list sync_datum) (y:sync_datum)
  : Lemma (requires None? (find_datum y.sd_id xs))
          (ensures find_datum y.sd_id (xs @ [y]) == Some y) (decreases xs) =
  match xs with [] -> () | _::t -> find_at_end_datum t y
let rec apply_push_skips_non_proto (held push:list sync_datum) (email id:string)
  : Lemma (requires (match find_datum id push with Some first -> not (is_proto first) | None -> true))
          (ensures (not (L.mem id (snd (apply_push held push email))))) (decreases push) =
  match push with
  | [] -> ()
  | d::tl ->
    if d.sd_id = id then (
      match find_datum d.sd_id held with
      | Some _ -> apply_push_skips_held held tl email id
      | None ->
        let admitted = if is_proto d then {d with sd_witness=Some email} else d in
        find_at_end_datum held admitted;
        apply_push_skips_held (held @ [admitted]) tl email id
    ) else (
      match find_datum d.sd_id held with
      | Some _ -> apply_push_skips_non_proto held tl email id
      | None ->
        let admitted = if is_proto d then {d with sd_witness=Some email} else d in
        apply_push_skips_non_proto (held @ [admitted]) tl email id
    )
let rec no_overlap_filter (p:sync_datum -> Tot bool) (ds:list sync_datum) (ys:list string)
  (proof:(d:sync_datum -> Lemma (requires p d) (ensures not (L.mem d.sd_id ys))))
  : Lemma (ensures not (overlaps (L.map datum_key (L.filter p ds)) ys)) (decreases ds) =
  match ds with
  | [] -> ()
  | d::t ->
    (if p d then proof d);
    no_overlap_filter p t ys proof
let drop_stamp (ids:list string) (o:admission_outcome) =
  let erase (d:sync_datum) = if L.mem d.sd_id ids then {d with sd_witness=None} else d in
  {o with rows={o.rows with p_datums=L.map erase o.rows.p_datums}}
let admission_law1 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_1;enabled=(fun _ -> true);holds=initial_law;
   violate=(fun _ o -> {o with prefix=L.map (fun n -> {n with datum_count=n.datum_count+1}) o.prefix})}
let admission_law2 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_2;enabled=(fun _ -> true);holds=boundary_law;
   violate=(fun _ o -> {o with marker={o.marker with sd_witness=None}})}
let admission_law3 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_3;enabled=(fun x -> replay_ids x <> []);
   holds=(fun x o -> evidence_agrees (replay_ids x) x o && not (overlaps (replay_ids x) o.transitioned));
   violate=(fun x o -> drop_stamp (replay_ids x) o)}
let admission_law4 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_4;enabled=(fun _ -> true);
   holds=(fun x o -> evidence_agrees (pending_ids x) x o && transitioned_law x o);
   violate=(fun _ o -> if o.transitioned = [] then {o with transitioned=["unexpected"]} else {o with transitioned=[]})}
let admission_law5 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_5;enabled=(fun x -> witnessed_ids x <> []);
   holds=(fun x o -> evidence_agrees (witnessed_ids x) x o && not (overlaps (witnessed_ids x) o.transitioned));
   violate=(fun x o -> drop_stamp (witnessed_ids x) o)}
let admission_law6 : clause admission_input admission_outcome =
  {requirement=Ears.r_12_4_6;enabled=(fun _ -> true);holds=projection;
   violate=(fun _ o -> {o with rows={o.rows with p_datums=o.rows.p_datums @ [d_peer]}})}
let admission_laws = [admission_law1;admission_law2;admission_law3;admission_law4;admission_law5;admission_law6]
let admission_complete (x:admission_input) (v:admission_outcome)
  : Lemma (requires (clauses_hold admission_laws x v)) (ensures (admission_valid x v)) =
  six_constraints admission_law1 admission_law2 admission_law3 admission_law4 admission_law5 admission_law6 x v;
  combine_evidence (replay_ids x) (pending_ids x) (witnessed_ids x) (retained x) v.rows.p_datums
let admission_consistent (x:admission_input)
  : Lemma (ensures (clauses_hold admission_laws x (admission_witness x))) =
  let v = admission_witness x in
  agree_on_refl (replay_ids x) (retained x);
  agree_on_refl (pending_ids x) (retained x);
  agree_on_refl (witnessed_ids x) (retained x);
  remainder_refl (replay_ids x) (pending_ids x) (witnessed_ids x) (retained x);
  no_overlap_filter (repeated x) x.push.p_datums (snd (pool x))
    (fun d -> apply_push_skips_held (stored x) x.push.p_datums x.author_email d.sd_id);
  no_overlap_filter (fun d -> not (repeated x d) && first_is_witnessed x.push.p_datums d)
    x.push.p_datums (snd (pool x))
    (fun d -> apply_push_skips_non_proto (stored x) x.push.p_datums x.author_email d.sd_id);
  clause_step admission_law1 [admission_law2;admission_law3;admission_law4;admission_law5;admission_law6] x v;
  clause_step admission_law2 [admission_law3;admission_law4;admission_law5;admission_law6] x v;
  clause_step admission_law3 [admission_law4;admission_law5;admission_law6] x v;
  clause_step admission_law4 [admission_law5;admission_law6] x v;
  clause_step admission_law5 [admission_law6] x v;
  clause_step admission_law6 [] x v
let boundary_fields_checked : bool =
  let o = admission_witness base_adm in
  boundary_law base_adm o &&
  not (boundary_law base_adm {o with marker={o.marker with sd_created_by="other"}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_note=Some "x"}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_photos=["p"]}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_created_at="2026-01-01T00:00:00Z"}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_witness=None}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_delta=Some 1}}) &&
  not (boundary_law base_adm {o with marker={o.marker with sd_id="wrong"}})
let admit_spec : specification admission_input admission_outcome = {
  title="initialiseAndAdmit";extent="Configured paths, empty prefixes, boundaries, witnessed replays, pending completions and frozen history";
  input=admission_codec;output=result_codec;valid=admission_valid;answer=admission_witness;unique=admission_unique;
  controls=[
    ("replay preserves old witness and effective zero while new zero is witnessed",
      (let o = admission_witness replay in
       o.transitioned=[d_zero.sd_id] && o.rows.p_datums=[d_held;{d_zero with sd_witness=Some replay.author_email}]));
    ("history carries witness without active credit",retained with_history = [d_peer;d_closed] &&
      (admission_witness with_history).transitioned=[]);
    ("is_proto identifies unwitnessed delta datums only",
      is_proto d_proto && is_proto d_zero && not (is_proto d_peer) && not (is_proto d_draft) && not (is_proto d_closed));
    ("find_datum locates held identity or none",
      find_datum d_held.sd_id [d_held;d_peer] = Some d_held && find_datum d_zero.sd_id [d_held;d_peer] = None);
    ("boundary_law enforces every system boundary field", boundary_fields_checked);
    ("prefix_nodes sets root index absent, child counts and empty data",
      (let ns = prefix_nodes dispatch_config dispatch_config.levels true in
       L.map (fun n -> n.prefix_index) ns = [None;Some 1;Some 1] &&
       L.map (fun n -> n.datum_count) ns = [0;0;0] &&
       L.map (fun n -> n.child_count) ns = [1;1;0]));
    ("first and last original indices",
      L.map (fun n -> n.prefix_index) (admission_witness replay).prefix = [None;Some 2] &&
      L.map (fun n -> n.prefix_index) (admission_witness with_history).prefix = [None;Some 0;Some 1;Some 0]);
    ("holding set selects evidence once",
      project_datums (held_ids_unique [place "a" d_proto.sd_id;place "b" d_proto.sd_id] []) [d_zero;d_proto] = [d_proto])];
  fixtures=admission_fixtures
}

let decode_law : clause packet (option packet) =
  {requirement=Ears.r_12_4_7;enabled=(fun _ -> true);holds=decoding_valid;
   violate=(fun p o -> if None? o then Some p else None)}
let decode_laws = [decode_law]
let decode_complete (x:packet) (v:option packet)
  : Lemma (requires (clauses_hold decode_laws x v)) (ensures (decoding_valid x v)) =
  clause_step decode_law [] x v
let decode_consistent (x:packet)
  : Lemma (ensures (clauses_hold decode_laws x (decoding_witness x))) =
  clause_step decode_law [] x (decoding_witness x)
let decoder_spec : specification packet (option packet) = {
  title="decodeProposal";extent="Public request decoder on valid proposals, drafts and out-of-range pending deltas";
  input=packet_codec;output={shape=nullable packet_codec.shape;encode=packet_option};
  valid=decoding_valid;answer=decoding_witness;unique=decoding_unique;
  controls=[
    ("all ordinary producer proposals retain their typed evidence",
     L.for_all (fun (_,x) -> decoding_witness x.push = Some x.push) admission_fixtures);
    ("admissible accepts witnessed and -1..1 pending, rejects drafts and out-of-range pending",
     admissible d_proto && admissible d_zero && admissible d_negative && admissible d_peer && admissible d_closed &&
     not (admissible d_draft) && not (admissible {d_proto with sd_delta=Some 2}) &&
     not (admissible {d_proto with sd_delta=Some (-2)}));
    ("a private draft cannot be decoded as a pending completion",None? (decoding_witness (proposed [d_draft])))];
  fixtures=[
    ("valid-pending-plus-one",proposed [d_proto]);
    ("valid-pending-zero-and-negative",proposed [d_zero;d_negative]);
    ("valid-witnessed-and-historical",proposed [d_peer;d_closed]);
    ("private-unwitnessed-draft",proposed [d_draft]);
    ("pending-above-one",proposed [{d_proto with sd_delta=Some 2}]);
    ("pending-below-minus-one",proposed [{d_proto with sd_delta=Some (-2)}]);
    ("mixed-private-and-historical",proposed [d_closed;d_draft])]
}
(* ---- Operation 6: chronologyCompare (12.5.1-2) ---- *)

let chrono_fixtures : list (string * instant_pair) = [
  ("equal-with-and-without-z", {left_ts="2026-01-01T00:00:00.500Z"; right_ts="2026-01-01T00:00:00.500"});
  ("equal-trailing-zeros", {left_ts="2026-01-01T00:00:00.5Z"; right_ts="2026-01-01T00:00:00.500000Z"});
  ("equal-whole-second-vs-zero-frac", {left_ts="2026-01-01T00:00:00Z"; right_ts="2026-01-01T00:00:00.000Z"});
  ("one-digit-less-than-two-digit", {left_ts="2026-01-01T00:00:00.1Z"; right_ts="2026-01-01T00:00:00.15Z"});
  ("two-tenths-greater-than-nineteen-hundredths", {left_ts="2026-01-01T00:00:00.2Z"; right_ts="2026-01-01T00:00:00.19Z"});
  ("nine-hundredths-less-than-one-tenth", {left_ts="2026-01-01T00:00:00.09Z"; right_ts="2026-01-01T00:00:00.1Z"});
  ("whole-second-before-half-second", {left_ts="2026-01-01T00:00:00Z"; right_ts="2026-01-01T00:00:00.500Z"});
  ("nanosecond-after-half-second", {left_ts="2026-01-01T00:00:00.500000001Z"; right_ts="2026-01-01T00:00:00.500Z"});
  ("nanosecond-before-whole-second", {left_ts="2026-01-01T00:00:00.999999999Z"; right_ts="2026-01-01T00:00:01Z"});
  ("nine-tenths-greater-than-hundred-millis", {left_ts="2026-01-01T00:00:00.9Z"; right_ts="2026-01-01T00:00:00.100Z"})
]

let chrono_spec : specification instant_pair int = {
  title = "chronologyCompare";
  extent = "Mixed-precision UTC timestamp comparison computed directly from timestamp strings.";
  input = {
    shape = record_of [("left",text.shape);("right",text.shape)] [];
    encode = (fun x -> JObj [("left",JStr x.left_ts);("right",JStr x.right_ts)])
  };
  output = integer;
  valid = chrono_valid; answer = chrono_answer; unique = chrono_unique;
  controls = [
    ("fractional tenth precedes fifteen hundredths",
      compare_utc {left_ts="2026-01-01T00:00:00.1Z"; right_ts="2026-01-01T00:00:00.15Z"} = -1);
    ("later instant compares positive",
      compare_utc {left_ts="2026-01-01T00:00:00.2Z"; right_ts="2026-01-01T00:00:00.19Z"} = 1);
    ("trailing zeros equivalent without Z",
      compare_utc {left_ts="2026-01-01T00:00:00.5Z"; right_ts="2026-01-01T00:00:00.500"} = 0)
  ];
  fixtures = chrono_fixtures
}

let equal_instant : clause instant_pair int =
  {requirement=Ears.r_12_5_1;enabled=(fun x -> compare_utc x = 0);holds=(fun _ v -> v=0);violate=(fun _ _ -> 1)}
let different_instant : clause instant_pair int =
  {requirement=Ears.r_12_5_2;enabled=(fun x -> compare_utc x <> 0);holds=chrono_valid;violate=(fun _ _ -> 0)}
let chrono_laws = [equal_instant;different_instant]
let chrono_complete (x:instant_pair) (v:int)
  : Lemma (requires (clauses_hold chrono_laws x v)) (ensures (chrono_valid x v)) =
  clause_step equal_instant [different_instant] x v;clause_step different_instant [] x v
let chrono_consistent (x:instant_pair)
  : Lemma (ensures (clauses_hold chrono_laws x (chrono_answer x))) =
  let v = chrono_answer x in
  clause_step equal_instant [different_instant] x v;clause_step different_instant [] x v
let operations = [
  Runtime.recovery_operation;
  Fork.operation;
  StorageLaws.operation;
  Administration.operation cfg_shape policy_payload;
  distinguish id_spec id_laws id_complete id_consistent;
  distinguish note_spec note_laws note_complete note_consistent;
  distinguish packet_spec packet_laws packet_complete packet_consistent;
  distinguish admit_spec admission_laws admission_complete admission_consistent;
  distinguish decoder_spec decode_laws decode_complete decode_consistent;
  distinguish chrono_spec chrono_laws chrono_complete chrono_consistent]
