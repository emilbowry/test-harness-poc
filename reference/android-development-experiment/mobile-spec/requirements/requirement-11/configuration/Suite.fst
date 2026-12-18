module Suite
open FStar.List.Tot
open Conformance
open Config
module L = FStar.List.Tot

let nullable (s:json) = one_of [s; JStr "null"]
let opt_int = function None -> JNull | Some n -> JInt n
let opt_str = function None -> JNull | Some s -> JStr s

(* ---- Concrete domain JSON codecs (pure data, zero scenario tags) ---- *)

let view_dim_codec : codec view_dim = {
  shape = record_of [("id",text.shape);("values",array_of text.shape)] [];
  encode = (fun d -> JObj [("id",JStr d.dim_id);("values",arr JStr d.values)])
}
let view_param_codec : codec view_param = {
  shape = record_of [("dim",text.shape);("allowed",array_of text.shape)] [];
  encode = (fun p -> JObj [("dim",JStr p.dim);("allowed",arr JStr p.allowed)])
}
let work_ref_codec : codec work_ref = {
  shape = record_of [("id",text.shape);("viewParameters",array_of view_param_codec.shape)] [];
  encode = (fun r -> JObj [("id",JStr r.ref_id);("viewParameters",arr view_param_codec.encode r.ref_params)])
}
let child_member_codec : codec child_member = {
  shape = record_of [("id",text.shape);("viewParameters",array_of view_param_codec.shape);
                     ("workConfigurations",array_of work_ref_codec.shape)] [];
  encode = (fun m -> JObj [("id",JStr m.target_id);
                           ("viewParameters",arr view_param_codec.encode m.edge_params);
                           ("workConfigurations",arr work_ref_codec.encode m.edge_refs)])
}
let child_group_codec : codec child_group = {
  shape = record_of [("childKind",text.shape);("ordered",boolean.shape);
                     ("members",array_of child_member_codec.shape)] [];
  encode = (fun g -> JObj [("childKind",JStr g.child_kind);("ordered",JBool g.ordered);
                           ("members",arr child_member_codec.encode g.members)])
}
let entity_codec : codec entity = {
  shape = record_of [("id",text.shape);("category",text.shape);("kind",text.shape);
                     ("typeId",nullable text.shape);("nominalId",nullable text.shape);
                     ("aliases",array_of text.shape);("viewParameters",array_of view_param_codec.shape);
                     ("workConfigurations",array_of work_ref_codec.shape);
                     ("children",array_of child_group_codec.shape)] [];
  encode = (fun e -> JObj [
    ("id",JStr e.ent_id);
    ("category",JStr (match e.cat with EType -> "type" | ETerm -> "term"));
    ("kind",JStr e.ent_kind);
    ("typeId",opt_str e.type_id);
    ("nominalId",opt_str e.nominal_id);
    ("aliases",arr JStr e.aliases);
    ("viewParameters",arr view_param_codec.encode e.ent_params);
    ("workConfigurations",arr work_ref_codec.encode e.ent_refs);
    ("children",arr child_group_codec.encode e.children)])
}
let role_spec_codec : codec role_spec = {
  shape = record_of [("key",text.shape);("commit",boolean.shape);("propagate",boolean.shape);
                     ("capTenths",integer.shape)] [];
  encode = (fun r -> JObj [("key",JStr r.role_key);("commit",JBool r.commit);
                           ("propagate",JBool r.propagate);("capTenths",JInt r.cap_tenths)])
}
let policy_codec : codec work_policy = {
  shape = record_of [("id",text.shape);("dispatchKind",text.shape);
                     ("roles",array_of role_spec_codec.shape);("capabilityKeys",array_of text.shape);("photoCap",integer.shape)] [];
  encode = (fun p -> JObj [("id",JStr p.pol_id);("dispatchKind",JStr p.dispatch_kind);
                           ("roles",arr role_spec_codec.encode p.roles);("capabilityKeys",arr JStr (if p.capability_keys = [] then L.map (fun r -> r.role_key) p.roles else p.capability_keys));("photoCap",JInt p.photo_cap)])
}
let sem_codec : codec sem_entry = {
  shape = record_of [("key",text.shape);("value",text.shape)] [];
  encode = (fun s -> JObj [("key",JStr s.sem_key);("value",JStr s.sem_val)])
}
let extra_codec : codec (string * bool) = {
  shape = record_of [("key",text.shape);("value",boolean.shape)] [];
  encode = (fun (k,v) -> JObj [("key",JStr k);("value",JBool v)])
}
let config_codec : codec global_config = {
  shape = record_of [("views",array_of view_dim_codec.shape);("kinds",array_of text.shape);
                     ("entities",array_of entity_codec.shape);("semanticNames",array_of sem_codec.shape);
                     ("policies",array_of policy_codec.shape);("extraFields",array_of extra_codec.shape)] [];
  encode = (fun c -> JObj [
    ("views",arr view_dim_codec.encode c.views);
    ("kinds",arr JStr c.kinds);
    ("entities",arr entity_codec.encode c.entities);
    ("semanticNames",arr sem_codec.encode c.semantic_names);
    ("policies",arr policy_codec.encode c.policies);
    ("extraFields",arr extra_codec.encode c.extra_fields)])
}

(* ---- Builders for concrete test configurations (data values, never oracle tags) ---- *)

let mk_m (id:string) : child_member = {target_id=id; edge_params=[]; edge_refs=[]}
let mk_g (k:string) (ord:bool) (ms:list child_member) : child_group = {child_kind=k; ordered=ord; members=ms}
let mk_type (id k:string) (cs:list child_group) : entity =
  {ent_id=id; cat=EType; ent_kind=k; type_id=None; nominal_id=None; aliases=[]; ent_params=[]; ent_refs=[]; children=cs}
let mk_term (id k tid:string) (cs:list child_group) : entity =
  {ent_id=id; cat=ETerm; ent_kind=k; type_id=Some tid; nominal_id=None; aliases=[]; ent_params=[]; ent_refs=[]; children=cs}
let mk_ref (id:string) : work_ref = {ref_id=id; ref_params=[]}

let main_policy : work_policy = {
  pol_id="pol-main"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
  roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=20};
         {role_key="stage1"; commit=true; propagate=false; cap_tenths=30}]
}
let sub_policy_ok : work_policy = {
  pol_id="pol-sub"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
  roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=20}]
}

let base_cfg : global_config = {
  views=[{dim_id="dim"; values=["v1";"v2"]}];
  kinds=["Project";"Subproject";"Vehicle";"Part"];
  entities=[
    mk_type "type-proj" "Project" [];
    mk_type "type-sub" "Subproject" [];
    mk_type "type-veh" "Vehicle" [mk_g "Part" false [mk_m "part-a"; mk_m "part-b"]];
    mk_type "type-part" "Part" [];
    {(mk_term "proj-1" "Project" "type-proj" [mk_g "Vehicle" false [mk_m "veh-1"]]) with ent_refs=[mk_ref "pol-main"]};
    mk_term "veh-1" "Vehicle" "type-veh" [];
    mk_type "part-a" "Part" [];
    mk_type "part-b" "Part" []
  ];
  semantic_names=[{sem_key="proj-1"; sem_val="Main Project"}];
  policies=[main_policy];
  extra_fields=[]
}

let replace_ent (id:string) (f:entity -> entity) (es:list entity) : list entity =
  L.map (fun e -> if e.ent_id = id then f e else e) es

let with_subproject (sub_pol:work_policy) : global_config = {
  base_cfg with
  entities = replace_ent "proj-1" (fun e -> {e with children = mk_g "Subproject" false [mk_m "sub-1"] :: e.children}) base_cfg.entities @
             [{(mk_term "sub-1" "Subproject" "type-sub" []) with ent_refs=[mk_ref "pol-sub"]}];
  policies = [main_policy; sub_pol]
}

let iq (c:global_config) : import_query =
  {config=c; inspect_term="veh-1"; root_project="proj-1"; materialise_views=["v1"]}

let two_branches (shared:bool) =
  let common id = {(mk_type id "Part" []) with nominal_id=Some "shared-label"} in
  let branch name leaf = mk_type name "Part" [mk_g "Part" false [mk_m leaf]] in
  {base_cfg with entities=
    replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "branch-1";mk_m "branch-2"]]})
      base_cfg.entities @ [branch "branch-1" "leaf-a"; branch "branch-2" (if shared then "leaf-a" else "leaf-b");
                           common "leaf-a";common "leaf-b"]}

let owner_policy (cfg:global_config) (owner:string) (refs:list work_ref) =
  iq {cfg with entities=replace_ent owner (fun e -> {e with ent_refs=refs}) cfg.entities}

let import_fixtures : list (string * import_query) = [
  ("valid-inherited", iq base_cfg);
  ("valid-override-non-empty", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-b"]]}) base_cfg.entities});
  ("valid-override-empty", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Part" false []]}) base_cfg.entities});
  ("valid-view-broken-cycle", iq {base_cfg with entities =
    replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]})
    (replace_ent "part-a" (fun e -> {e with children=[mk_g "Part" false [{target_id="part-b"; edge_params=[{dim="dim"; allowed=["v2"]}]; edge_refs=[]}]]})
    (replace_ent "part-b" (fun e -> {e with children=[mk_g "Part" false [{target_id="part-a"; edge_params=[{dim="dim"; allowed=["v1"]}]; edge_refs=[]}]]}) base_cfg.entities))});
  ("valid-shared-dag", iq {base_cfg with entities =
    replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "branch-1"; mk_m "branch-2"]]})
    (L.filter (fun e -> e.ent_id <> "part-a" && e.ent_id <> "part-b") base_cfg.entities) @
    [mk_type "branch-1" "Part" [mk_g "Part" false [mk_m "leaf-shared"]];
     mk_type "branch-2" "Part" [mk_g "Part" false [mk_m "leaf-shared"]];
     mk_type "leaf-shared" "Part" []]});
  ("same-nominal-shared-reference",iq (two_branches true));
  ("reject-same-nominal-distinct-branches",iq (two_branches false));
  ("reject-same-nominal-siblings",iq {base_cfg with entities=L.map (fun e ->
    if e.ent_id="part-a" || e.ent_id="part-b" then {e with nominal_id=Some "shared-label"} else e) base_cfg.entities});
  ("valid-subproject-prefix", iq (with_subproject sub_policy_ok));
  ("reject-type-has-type-id", iq {base_cfg with entities = replace_ent "type-proj" (fun e -> {e with type_id=Some "type-proj"}) base_cfg.entities});
  ("reject-term-missing-type-id", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with type_id=None}) base_cfg.entities});
  ("reject-term-kind-mismatch", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with type_id=Some "type-part"}) base_cfg.entities});
  ("reject-unknown-entity-kind", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with ent_kind="GhostKind"}) base_cfg.entities});
  ("reject-unknown-child-group-kind", iq {base_cfg with entities = replace_ent "type-veh" (fun e -> {e with children=[mk_g "MissingChild" false [mk_m "part-a"]]}) base_cfg.entities});
  ("reject-unknown-dispatch-kind", iq {base_cfg with policies = [{main_policy with dispatch_kind="GhostDispatch"}]});
  ("reject-traversable-cycle", iq {base_cfg with entities =
    replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]})
    (replace_ent "part-a" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-b"]]})
    (replace_ent "part-b" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]}) base_cfg.entities))});
  ("reject-unknown-field", iq {base_cfg with extra_fields=[("unexpectedField", true)]});
  ("reject-duplicate-kind", iq {base_cfg with kinds="Part"::base_cfg.kinds});
  ("reject-duplicate-dict-key", iq {base_cfg with semantic_names=[{sem_key="proj-1"; sem_val="One"}; {sem_key="proj-1"; sem_val="Two"}]});
  ("reject-negative-cap", iq {base_cfg with policies = [{main_policy with roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=(-10)}; {role_key="stage1"; commit=true; propagate=false; cap_tenths=30}]}]});
  ("reject-fractional-cap", iq {base_cfg with policies = [{main_policy with roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=15}; {role_key="stage1"; commit=true; propagate=false; cap_tenths=30}]}]});
  ("reject-nested-project", iq {base_cfg with entities =
    replace_ent "proj-1" (fun e -> {e with children = mk_g "Project" false [mk_m "proj-2"] :: e.children}) base_cfg.entities @
    [{(mk_term "proj-2" "Project" "type-proj" []) with ent_refs=[mk_ref "pol-main"]}]});
  ("reject-subproject-under-vehicle", iq {base_cfg with
    entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Subproject" false [mk_m "sub-1"]]}) base_cfg.entities @
               [{(mk_term "sub-1" "Subproject" "type-sub" []) with ent_refs=[mk_ref "pol-sub"]}];
    policies = [main_policy; sub_policy_ok]});
  ("reject-policy-on-vehicle", iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with ent_refs=[mk_ref "pol-main"]}) base_cfg.entities});
  ("reject-project-no-policy",owner_policy base_cfg "proj-1" []);
  ("reject-project-empty-roles",iq {base_cfg with policies=[{main_policy with roles=[]}]});
  ("reject-project-two-policies",owner_policy {base_cfg with policies=[main_policy;sub_policy_ok]}
    "proj-1" [mk_ref "pol-main";mk_ref "pol-sub"]);
  ("reject-subproject-no-policy",owner_policy (with_subproject sub_policy_ok) "sub-1" []);
  ("reject-subproject-conditional-policy",owner_policy (with_subproject sub_policy_ok) "sub-1"
    [{ref_id="pol-sub";ref_params=[{dim="dim";allowed=["v1"]}]}]);
  ("reject-prefix-empty",iq (with_subproject {sub_policy_ok with roles=[]}));
  ("reject-prefix-role-mismatch", iq (with_subproject {sub_policy_ok with roles=[{role_key="other0"; commit=true; propagate=true; cap_tenths=20}]}));
  ("reject-prefix-capability-mismatch", iq (with_subproject {sub_policy_ok with roles=[{role_key="stage0"; commit=true; propagate=false; cap_tenths=20}]}));
  ("reject-prefix-cap-mismatch", iq (with_subproject {sub_policy_ok with roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=90}]}))
]

let import_spec : specification import_query import_outcome = {
  title = "validateContainment";
  extent = "Configuration containment validation, type/term inheritance and wholesale empty override, view-broken vs traversable cycles, shared DAG materialisation, wire validation and project/subproject lifecycle prefix rules over concrete configuration graphs.";
  input = {
    shape = record_of [("config",config_codec.shape);("inspectTerm",text.shape);
                       ("rootProject",text.shape);("materialiseViews",array_of text.shape)] [];
    encode = (fun q -> JObj [("config",config_codec.encode q.config);("inspectTerm",JStr q.inspect_term);
                             ("rootProject",JStr q.root_project);("materialiseViews",arr JStr q.materialise_views)])
  };
  output = {
    shape = nullable (record_of [("termChildren",array_of text.shape);("dagLeaves",integer.shape)] []);
    encode = (function None -> JNull | Some o -> JObj [
      ("termChildren",arr JStr o.term_children);("dagLeaves",JInt o.dag_leaves)])
  };
  valid = import_valid; answer = import_witness; unique = import_unique;
  controls = [
    ("empty override suppresses inherited children",
      (inherited_children (iq {base_cfg with entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Part" false []]}) base_cfg.entities})) = [] &&
      inherited_children (iq base_cfg) = ["part-a"; "part-b"]);
    ("effective groups inherit when term omits kind",
      L.length (effective_groups base_cfg (mk_term "veh-1" "Vehicle" "type-veh" [])) = 1 &&
      L.length (effective_groups base_cfg (mk_term "veh-1" "Vehicle" "type-veh" [mk_g "Part" false []])) = 1);
    ("relation permits rejects missing target entity",
      not (relation_permits base_cfg [("dim","v1")] (mk_m "ghost-entity")));
    ("dfs cycle handles zero fuel, missing node and excluded node",
      dfs_cycle base_cfg [("dim","v1")] 0 [] "proj-1" &&
      not (dfs_cycle base_cfg [("dim","v1")] 2 [] "ghost") &&
      (let gated = {base_cfg with entities =
        replace_ent "part-a" (fun e -> {e with ent_params=[{dim="dim";allowed=["v2"]}]; children=[mk_g "Part" false [mk_m "part-a"]]}) base_cfg.entities} in
       not (dfs_cycle gated [("dim","v1")] 4 [] "part-a")));
    ("materialised count returns zero on invalid view selection",
      materialised_count {(iq base_cfg) with materialise_views=[]} = 0 &&
      materialised_count (iq base_cfg) = 2);
    ("same entity reused is one nominal owner",
      unique_nominals (two_branches true) && not (unique_nominals (two_branches false)));
    ("unique nominals applies only to permitted term dispatch roots",
      (let dup_on_type = {base_cfg with entities =
        replace_ent "veh-1" (fun e -> {e with children=[mk_g "Part" false []]})
        (L.map (fun e -> if e.ent_id = "part-a" || e.ent_id = "part-b" then {e with nominal_id=Some "dup"} else e) base_cfg.entities)} in
       unique_nominals dup_on_type) &&
      (let dup_unpermitted_dispatch = {base_cfg with entities =
        replace_ent "veh-1" (fun e -> {e with ent_params=[{dim="dim";allowed=["v1"]}]})
        (L.map (fun e -> if e.ent_id = "part-a" || e.ent_id = "part-b" then {e with nominal_id=Some "dup"; ent_params=[{dim="dim";allowed=["v2"]}]} else e) base_cfg.entities)} in
       unique_nominals dup_unpermitted_dispatch) &&
      (let dup_under_non_dispatch = {base_cfg with entities =
        replace_ent "proj-1" (fun e -> {e with children=[mk_g "Vehicle" false [mk_m "veh-1"; mk_m "veh-2"]]})
        (replace_ent "veh-1" (fun e -> {e with nominal_id=Some "same-veh"}) base_cfg.entities) @
        [{(mk_term "veh-2" "Vehicle" "type-veh" []) with nominal_id=Some "same-veh"}]} in
       unique_nominals dup_under_non_dispatch));
    ("disjoint views break structural cycle",
      cycle_free {base_cfg with entities =
        replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]})
        (replace_ent "part-a" (fun e -> {e with children=[mk_g "Part" false [{target_id="part-b"; edge_params=[{dim="dim"; allowed=["v2"]}]; edge_refs=[]}]]})
        (replace_ent "part-b" (fun e -> {e with children=[mk_g "Part" false [{target_id="part-a"; edge_params=[{dim="dim"; allowed=["v1"]}]; edge_refs=[]}]]}) base_cfg.entities))} &&
      not (cycle_free {base_cfg with entities =
        replace_ent "type-veh" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]})
        (replace_ent "part-a" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-b"]]})
        (replace_ent "part-b" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-a"]]}) base_cfg.entities))}));
    ("import config rejects duplicate kinds, views, values, entities, policies, semantic names, extra fields and invalid policies",
      not (valid_import_config {base_cfg with kinds="Part"::base_cfg.kinds}) &&
      not (valid_import_config {base_cfg with views={dim_id="dim";values=["v3"]}::base_cfg.views}) &&
      not (valid_import_config {base_cfg with views=[{dim_id="dim";values=["v1";"v1"]}]}) &&
      not (valid_import_config {base_cfg with entities=mk_type "part-a" "Part" []::base_cfg.entities}) &&
      not (valid_import_config {base_cfg with policies=main_policy::base_cfg.policies}) &&
      not (valid_import_config {base_cfg with semantic_names={sem_key="proj-1";sem_val="Dup"}::base_cfg.semantic_names}) &&
      not (valid_import_config {base_cfg with extra_fields=[("extra", true)]}) &&
      not (valid_import_config {base_cfg with policies=[{main_policy with dispatch_kind="MissingKind"}]}) &&
      format_role_label [{label_role_index=0;role_aliases=["r1";"r2"]}] {label_role_index=0;role_aliases=["r1";"r2"]} = Some "Stage 1 · R1 / R2");
    ("project lifecycles require project root, clean edges and valid boundary refs",
      not (valid_project_lifecycles {base_cfg with entities=[mk_type "type-veh" "Vehicle" []]}) &&
      not (valid_project_lifecycles {base_cfg with entities =
        replace_ent "proj-1" (fun e -> {e with children=[mk_g "Vehicle" false [{target_id="veh-1";edge_params=[];edge_refs=[mk_ref "pol-main"]}]]}) base_cfg.entities}) &&
      not (valid_project_lifecycles {(with_subproject sub_policy_ok) with entities =
        replace_ent "sub-1" (fun e -> {e with ent_refs=[mk_ref "ghost-pol"]}) (with_subproject sub_policy_ok).entities}) &&
      not (valid_project_lifecycles (with_subproject {sub_policy_ok with roles=[]})) &&
      not (valid_project_lifecycles {(with_subproject sub_policy_ok) with entities =
        replace_ent "proj-1" (fun e -> {e with children=[mk_g "Vehicle" false [mk_m "veh-1"]]}) (with_subproject sub_policy_ok).entities}) &&
      not (valid_project_lifecycles {base_cfg with
        entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Subproject" false [mk_m "sub-1"]]}) base_cfg.entities @
                   [{(mk_term "sub-1" "Subproject" "type-sub" []) with ent_refs=[mk_ref "pol-sub"]}];
        policies = [main_policy; sub_policy_ok]}));
    ("subproject prefix validated entry for entry",
      valid_import_config (with_subproject sub_policy_ok) &&
      not (valid_import_config (with_subproject {sub_policy_ok with roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=90}]})))
  ];
  fixtures = import_fixtures
}

(* ---- Operation 2: evaluateProjection (11.2.1-6, 11.3.1-2) ---- *)

let proj_cfg : global_config = {
  views=[{dim_id="dim0"; values=["a1";"a2"]}; {dim_id="dim1"; values=["b1";"b2"]}];
  kinds=["Project";"Unit";"Vehicle";"Component";"Panel"];
  entities=[
    mk_type "type-proj" "Project" [mk_g "Unit" true [mk_m "type-unit"]];
    mk_type "type-unit" "Unit" [mk_g "Vehicle" true [mk_m "type-v0"; mk_m "type-v1"]];
    mk_type "type-v0" "Vehicle" [];
    mk_type "type-v1" "Vehicle" [mk_g "Component" false [
      mk_m "comp-all"; mk_m "comp-conj"; mk_m "comp-empty";
      {target_id="comp-term"; edge_params=[{dim="dim1"; allowed=["b2"]}]; edge_refs=[]}];
      mk_g "Panel" false [mk_m "outside-component-group"]];
    mk_type "outside-component-group" "Panel" [];
    mk_type "type-comp" "Component" [];
    {(mk_type "type-comp-a1" "Component" []) with ent_params=[{dim="dim0"; allowed=["a1"]}]};
    mk_term "proj-1" "Project" "type-proj" [mk_g "Unit" true [mk_m "unit-1"]];
    mk_term "unit-1" "Unit" "type-unit" [mk_g "Vehicle" true [mk_m "veh-0"; mk_m "veh-1"]];
    mk_term "veh-0" "Vehicle" "type-v0" [];
    mk_term "veh-1" "Vehicle" "type-v1" [];
    mk_type "comp-all" "Component" [];
    {(mk_type "comp-conj" "Component" []) with ent_params=[{dim="dim0"; allowed=["a1"]}; {dim="dim1"; allowed=["b1";"b2"]}]};
    {(mk_type "comp-empty" "Component" []) with ent_params=[{dim="dim0"; allowed=[]}]};
    {(mk_term "comp-term" "Component" "type-comp-a1" []) with ent_params=[{dim="dim0"; allowed=["a1";"a2"]}]}
  ];
  semantic_names=[];
  policies=[{pol_id="pol-p"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
             roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=20}]}];
  extra_fields=[]
}

let st (id:string) (idx:option int) : path_step = {step_id=id; supplied_index=idx}
let pq (vs:list string) (p:list path_step) : projection_query = {
  proj_config=proj_cfg; proj_policy_id="pol-p"; selected_views=vs;
  admissible_parent="veh-1"; admissible_kind="Component"; path=p;
  ordered_parent="unit-1"; ordered_child_type="type-v1";
  unordered_parent="veh-1"; unordered_child_type="comp-all"
}
let good_path = [st "proj-1" None; st "unit-1" (Some 0); st "veh-1" (Some 1)]

let step_codec : codec path_step = {
  shape = record_of [("id",text.shape);("index",nullable integer.shape)] [];
  encode = (fun s -> JObj [("id",JStr s.step_id);("index",opt_int s.supplied_index)])
}

let projection_spec : specification projection_query projection_outcome = {
  title = "evaluateProjection";
  extent = "View selection validation, multi-dimension parameter evaluation, entity/type/relation intersection, dispatch path resolution and ordered/unordered constituent indices over concrete configuration records.";
  input = {
    shape = record_of [("config",config_codec.shape);("policyId",text.shape);
                       ("selectedViews",array_of text.shape);("admissibleParent",text.shape);
                       ("admissibleKind",text.shape);("path",array_of step_codec.shape);
                       ("orderedParent",text.shape);("orderedChildType",text.shape);
                       ("unorderedParent",text.shape);("unorderedChildType",text.shape)] [];
    encode = (fun q -> JObj [
      ("config",config_codec.encode q.proj_config);("policyId",JStr q.proj_policy_id);
      ("selectedViews",arr JStr q.selected_views);("admissibleParent",JStr q.admissible_parent);
      ("admissibleKind",JStr q.admissible_kind);("path",arr step_codec.encode q.path);
      ("orderedParent",JStr q.ordered_parent);("orderedChildType",JStr q.ordered_child_type);
      ("unorderedParent",JStr q.unordered_parent);("unorderedChildType",JStr q.unordered_child_type)])
  };
  output = {
    shape = record_of [("selectionValid",boolean.shape);("parentPermitted",boolean.shape);
                       ("admissibleChildren",array_of text.shape);
                       ("allChildren",array_of (record_of [("kind",text.shape);("id",text.shape)] []));
                       ("materialised",array_of text.shape);("resolvedPath",nullable (array_of step_codec.shape));
                       ("orderedIndex",nullable integer.shape);("unorderedIndex",nullable integer.shape)] [];
    encode = (fun o -> JObj [
      ("selectionValid",JBool o.selection_valid);
      ("parentPermitted",JBool o.parent_permitted);
      ("admissibleChildren",arr JStr o.admissible_children);
      ("allChildren",arr (fun (kind,id) -> JObj [("kind",JStr kind);("id",JStr id)]) o.all_children);
      ("materialised",arr JStr o.materialised);
      ("resolvedPath",(match o.resolved_path with None -> JNull | Some ps -> arr step_codec.encode ps));
      ("orderedIndex",opt_int o.ordered_index);
      ("unorderedIndex",opt_int o.unordered_index)])
  };
  valid = projection_valid; answer = projection_witness; unique = projection_unique;
  controls = [
    ("intersection requires term, type and relation to agree",
      (projection_witness (pq ["a1";"b2"] good_path)).admissible_children = ["comp-all";"comp-conj";"comp-term"] &&
      (projection_witness (pq ["a1";"b1"] good_path)).admissible_children = ["comp-all";"comp-conj"] &&
      (projection_witness (pq ["a2";"b2"] good_path)).admissible_children = ["comp-all"]);
    ("unpermitted parent rejects subtree uniformly across child projections",
      (let restricted = {proj_cfg with entities =
        replace_ent "type-v1" (fun e -> {e with ent_params=[{dim="dim0";allowed=["a1"]}]}) proj_cfg.entities} in
       let q = {(pq ["a2";"b2"] good_path) with proj_config=restricted} in
       let o = projection_witness q in
       o.selection_valid && not o.parent_permitted && o.admissible_children = [] && o.all_children = [] && o.materialised = []));
    ("dispatch root must be a permitted term",
      resolve_dispatch proj_cfg "pol-p" ["a1";"b1"] [st "type-proj" None; st "unit-1" (Some 0); st "veh-1" (Some 1)] = None &&
      resolve_dispatch {proj_cfg with entities = replace_ent "proj-1" (fun e -> {e with ent_params=[{dim="dim0";allowed=["a2"]}]}) proj_cfg.entities}
        "pol-p" ["a1";"b1"] good_path = None);
    ("below dispatch and wrong constituent index rejected",
      (projection_witness (pq ["a1";"b1"] (good_path @ [st "comp-all" None]))).resolved_path = None &&
      (projection_witness (pq ["a1";"b1"] [st "proj-1" None; st "unit-1" (Some 0); st "veh-1" (Some 0)])).resolved_path = None &&
      (projection_witness (pq ["a1";"b1"] [st "proj-1" None; st "unit-1" None; st "veh-1" (Some 1)])).resolved_path = None)
  ];
  fixtures = [
    ("a1-b1-valid-path", pq ["a1";"b1"] good_path);
    ("a1-b2-term-type-relation-intersection", pq ["a1";"b2"] [st "proj-1" None; st "unit-1" (Some 0); st "veh-1" (Some 1)]);
    ("a2-b2-excludes-a1-children", pq ["a2";"b2"] [st "proj-1" None; st "unit-1" (Some 0); st "veh-0" (Some 0)]);
    ("parent-type-view-excluded", {(pq ["a2";"b2"] good_path) with proj_config =
      {proj_cfg with entities = replace_ent "type-v1" (fun e -> {e with ent_params=[{dim="dim0";allowed=["a1"]}]}) proj_cfg.entities}});
    ("same-parent-other-kind", {(pq ["a1";"b2"] good_path) with admissible_kind="Panel"});
    ("reject-wrong-dimension-count", pq ["a1"] good_path);
    ("reject-undeclared-view-value", pq ["a1";"b9"] good_path);
    ("reject-root-with-index", pq ["a1";"b1"] [st "proj-1" (Some 0); st "unit-1" (Some 0); st "veh-1" (Some 1)]);
    ("reject-below-dispatch-kind", pq ["a1";"b1"] (good_path @ [st "comp-all" None]));
    ("reject-wrong-constituent-index", pq ["a1";"b1"] [st "proj-1" None; st "unit-1" (Some 0); st "veh-1" (Some 0)]);
    ("reject-missing-constituent-index", pq ["a1";"b1"] [st "proj-1" None; st "unit-1" None; st "veh-1" (Some 1)])
  ]
}

(* ---- Operation 3: scopeAndFlatten (11.3.3-6, 11.5.4) ---- *)

let two_proj_cfg : global_config = {
  views=[{dim_id="dim"; values=["v1";"v2"]}];
  kinds=["Project";"Vehicle";"Component"];
  entities=[
    mk_type "type-proj" "Project" [];
    mk_type "type-veh" "Vehicle" [mk_g "Component" false [mk_m "comp-a"]];
    mk_type "type-comp" "Component" [];
    {(mk_term "proj-a" "Project" "type-proj" [mk_g "Vehicle" false [mk_m "veh-a"]]) with
      ent_params=[{dim="dim"; allowed=["v1"]}]; ent_refs=[mk_ref "pol-a"]};
    mk_term "veh-a" "Vehicle" "type-veh" [];
    mk_type "comp-a" "Component" [];
    {(mk_term "proj-b" "Project" "type-proj" [mk_g "Vehicle" false [mk_m "veh-b"]]) with
      ent_params=[{dim="dim"; allowed=["v2"]}]; ent_refs=[mk_ref "pol-b"]};
    mk_term "veh-b" "Vehicle" "type-veh" [mk_g "Component" false []]
  ];
  semantic_names=[
    {sem_key="proj-a"; sem_val="Alpha"}; {sem_key="proj-b"; sem_val="Beta"};
    {sem_key="veh-a"; sem_val="Veh A"}; {sem_key="veh-b"; sem_val="Veh B"};
    {sem_key="comp-a"; sem_val="Comp A"}; {sem_key="v1"; sem_val="V1"};
    {sem_key="v2"; sem_val="V2"}; {sem_key="stage0"; sem_val="Opening"};
    {sem_key="stage1"; sem_val="Review"}; {sem_key="unused"; sem_val="Orphan"}
  ];
  policies=[
    {pol_id="pol-a"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
     roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=20};
            {role_key="stage1"; commit=true; propagate=false; cap_tenths=30}]};
    {pol_id="pol-b"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
     roles=[{role_key="stage0"; commit=true; propagate=true; cap_tenths=40};
            {role_key="stage1"; commit=true; propagate=false; cap_tenths=10}]}
  ];
  extra_fields=[]
}

(* The type order is [hidden, retained]. The term overrides that order and
   only the second type remains reachable. Renumbering it to zero is wrong. *)
let cropped = {
  two_proj_cfg with
  views=[{dim_id="dim";values=["v1";"v2"]};{dim_id="zone";values=["outer";"inner";"middle"]}];
  entities=mk_type "hidden-type" "Vehicle" [] ::
    replace_ent "type-proj" (fun e -> {e with children=[mk_g "Vehicle" true [mk_m "hidden-type"; mk_m "type-veh"]];
      ent_params=[{dim="zone";allowed=["inner";"middle"]}]})
    (replace_ent "proj-a" (fun e -> {e with ent_params={dim="zone";allowed=["outer";"middle"]}::e.ent_params})
      two_proj_cfg.entities)
}

let label_set_uuid : list label_spec = [
  {label_role_index=0; role_aliases=["opening"]};
  {label_role_index=1; role_aliases=["00000000-0000-4000-8000-000000000001"]};
  {label_role_index=2; role_aliases=["closing"]}
]
let label_set_dup : list label_spec = [
  {label_role_index=0; role_aliases=["review"]};
  {label_role_index=1; role_aliases=["Review"]};
  {label_role_index=2; role_aliases=["closing"]}
]
let label_set_multi : list label_spec = [
  {label_role_index=0; role_aliases=["opening"]};
  {label_role_index=1; role_aliases=["check";"audit"]};
  {label_role_index=2; role_aliases=["closing"]}
]

let label_spec_codec : codec label_spec = {
  shape = record_of [("roleIndex",integer.shape);("labels",array_of text.shape)] [];
  encode = (fun r -> JObj [("roleIndex",JInt r.label_role_index);("labels",arr JStr r.role_aliases)])
}
let admission_codec : codec admission_row = {
  shape = record_of [("roleIndex",integer.shape);("labels",array_of text.shape);("cap",integer.shape)] [];
  encode = (fun r -> JObj [("roleIndex",JInt r.adm_role_index);("labels",arr JStr r.adm_labels);("cap",JInt r.adm_cap)])
}

let position_codec : codec coordinate = {
  shape=record_of [("parentTypeId",text.shape);("childTypeId",text.shape);("index",integer.shape)] [];
  encode=(fun x -> JObj [("parentTypeId",JStr x.parent_type);("childTypeId",JStr x.child_type);("index",JInt x.position)])
}
let graph_codec : codec projection_graph = {
  shape=record_of [("nodes",array_of entity_codec.shape);("dimensions",array_of view_dim_codec.shape);
    ("kinds",array_of text.shape);("names",array_of sem_codec.shape);
    ("indices",array_of position_codec.shape);("domains",array_of (array_of view_param_codec.shape))] [];
  encode=(fun g -> JObj [("nodes",arr entity_codec.encode g.nodes);
    ("dimensions",arr view_dim_codec.encode g.dimensions);("kinds",arr JStr g.vocabulary);
    ("names",arr sem_codec.encode g.names);("indices",arr position_codec.encode g.indices);
    ("domains",arr (arr view_param_codec.encode) g.domains)])
}
let scoped_codec : codec scoped = {
  shape=record_of [("entryId",text.shape);("graph",graph_codec.shape);("policies",array_of policy_codec.shape)] [];
  encode=(fun s -> JObj [("entryId",JStr s.entry);("graph",graph_codec.encode s.graph);
    ("policies",arr policy_codec.encode s.definitions)])
}

let scope_spec : specification scope_query scope_outcome = {
  title = "scopeAndFlatten";
  extent = "Two complete scoped graphs and their runtime projection, including original positions, all view domains, names, role display and admission inputs.";
  input = {
    shape = record_of [("config",config_codec.shape);("entryRoot",text.shape);("labelRoles",array_of label_spec_codec.shape)] [];
    encode = (fun q -> JObj [("config",config_codec.encode q.scope_config);("entryRoot",JStr q.entry_root);
                             ("labelRoles",arr label_spec_codec.encode q.label_roles)])
  };
  output = {
    shape = record_of [("once",scoped_codec.shape);("twice",scoped_codec.shape);
                       ("runtime",graph_codec.shape);("formattedLabels",array_of (nullable text.shape));
                       ("admissionInputs",array_of admission_codec.shape)] [];
    encode = (fun o -> JObj [
      ("once",scoped_codec.encode o.first_scope);
      ("twice",scoped_codec.encode o.repeated_scope);
      ("runtime",graph_codec.encode o.runtime);
      ("formattedLabels",arr opt_str o.formatted_labels);
      ("admissionInputs",arr admission_codec.encode o.admission_inputs)])
  };
  valid = scope_valid; answer = scope_witness; unique = scope_unique;
  controls = [
    ("retained type position and entry domains survive cropping",
      (scoped_contents cropped "proj-a").graph.indices = [{parent_type="type-proj";child_type="type-veh";position=1}] &&
      restricted_views cropped "proj-a" = [{dim_id="dim";values=["v1"]};{dim_id="zone";values=["middle"]}]);
    ("admission follows the configured order and account caps",
      admission_rows_of base_cfg main_policy.roles 0 =
      [{adm_role_index=0;adm_labels=["stage0"];adm_cap=2};{adm_role_index=1;adm_labels=["stage1"];adm_cap=3}]);
    ("case-insensitive duplicate aliases receive stage prefixes",
      L.map (format_role_label label_set_dup) label_set_dup = [Some "Stage 1 · Review"; Some "Stage 2 · Review"; Some "Closing"]);
    ("mixed valid and uuid alias retains stage prefix",
      (let mixed = [{label_role_index=0; role_aliases=["opening";"00000000-0000-4000-8000-000000000001"]}] in
       format_role_label mixed (L.hd mixed) = Some "Stage 1 · Opening"));
    ("uuid alias omitted while ordinary aliases capitalised",
      L.map (format_role_label label_set_uuid) label_set_uuid = [Some "Opening"; None; Some "Closing"])
  ];
  fixtures = [
    ("unrestricted-policy", {scope_config=base_cfg;entry_root="proj-1";label_roles=label_set_uuid});
    ("unrestricted-subproject", {scope_config=with_subproject sub_policy_ok;entry_root="proj-1";label_roles=label_set_multi});
    ("unnamed-view-values", {scope_config={cropped with semantic_names=[
      {sem_key="proj-a";sem_val="Project name"};{sem_key="stage0";sem_val="First role"}]};
      entry_root="proj-a";label_roles=label_set_dup});
    ("unnamed-empty-override", {scope_config={two_proj_cfg with semantic_names=[]};
      entry_root="proj-b";label_roles=label_set_multi});
    ("project-a-uuid-alias", {scope_config=two_proj_cfg; entry_root="proj-a"; label_roles=label_set_uuid});
    ("project-b-empty-override-duplicate-labels", {scope_config=two_proj_cfg; entry_root="proj-b"; label_roles=label_set_dup});
    ("cropped-sibling-and-second-dimension", {scope_config=cropped;entry_root="proj-a";label_roles=label_set_dup});
    ("project-a-multi-alias", {scope_config=two_proj_cfg; entry_root="proj-a"; label_roles=label_set_multi})
  ]
}

(* ---- Operation 4: configurationIdentity (11.4.1-4) ---- *)

let id_base : global_config = {
  views=[{dim_id="d0"; values=["x1";"x2"]}; {dim_id="d1"; values=["y1";"y2"]}];
  kinds=["Project";"Vehicle";"Part"];
  entities=[
    mk_type "type-proj" "Project" [];
    mk_type "type-veh" "Vehicle" [];
    mk_type "type-part" "Part" [];
    {(mk_term "proj-a" "Project" "type-proj" [mk_g "Vehicle" true [mk_m "veh-1"; mk_m "veh-2"]]) with
      aliases=["al-1";"al-2"]; ent_refs=[mk_ref "pol-a"]};
    {(mk_term "veh-1" "Vehicle" "type-veh" [mk_g "Part" false [mk_m "part-1"; mk_m "part-2"]]) with
      ent_params=[{dim="d0"; allowed=["x1";"x2"]}]};
    mk_term "veh-2" "Vehicle" "type-veh" [];
    mk_type "part-1" "Part" [];
    mk_type "part-2" "Part" [];
    {(mk_term "proj-b" "Project" "type-proj" [mk_g "Vehicle" false [mk_m "veh-2"]]) with ent_refs=[mk_ref "pol-b"]}
  ];
  semantic_names=[
    {sem_key="proj-a"; sem_val="Alpha"}; {sem_key="proj-b"; sem_val="Beta"};
    {sem_key="veh-1"; sem_val="One"}; {sem_key="veh-2"; sem_val="Two"}
  ];
  policies=[
    {pol_id="pol-a"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
     roles=[{role_key="r0"; commit=true; propagate=true; cap_tenths=20};
            {role_key="r1"; commit=true; propagate=false; cap_tenths=20}]};
    {pol_id="pol-b"; dispatch_kind="Vehicle"; photo_cap=4; capability_keys=[];
     roles=[{role_key="r0"; commit=true; propagate=false; cap_tenths=10};
            {role_key="r1"; commit=true; propagate=true; cap_tenths=10}]}
  ];
  extra_fields=[]
}

let pair_with (r:global_config) : identity_pair =
  {left_cfg=id_base; right_cfg=r; runtime_root="proj-a"; runtime_policy="pol-a"}

let historic_pair : identity_pair =
  let multiple refs = {id_base with entities=replace_ent "proj-a"
      (fun e -> {e with ent_refs=refs}) id_base.entities} in
  { (pair_with (multiple [mk_ref "pol-b";mk_ref "pol-a"])) with
    left_cfg=multiple [mk_ref "pol-a";mk_ref "pol-b"] }

let identity_fixtures : list (string * identity_pair) = [
  ("permute-unordered-members", pair_with {id_base with entities = replace_ent "veh-1" (fun e -> {e with children=[mk_g "Part" false [mk_m "part-2"; mk_m "part-1"]]}) id_base.entities});
  ("permute-capability-dictionary", pair_with {id_base with policies=L.map (fun p ->
    if p.pol_id = "pol-a" then {p with capability_keys=["r1";"r0"]} else p) id_base.policies});
  ("permute-entities", pair_with {id_base with entities = L.rev id_base.entities});
  ("permute-kinds", pair_with {id_base with kinds = L.rev id_base.kinds});
  ("permute-semantic-names", pair_with {id_base with semantic_names = L.rev id_base.semantic_names});
  ("permute-view-param-values", pair_with {id_base with entities = replace_ent "veh-1" (fun e -> {e with ent_params=[{dim="d0"; allowed=["x2";"x1"]}]}) id_base.entities});
  ("swap-role-order", pair_with {id_base with policies = L.map (fun p -> if p.pol_id = "pol-a" then {p with roles=L.rev p.roles} else p) id_base.policies});
  ("swap-view-dimension-order", pair_with {id_base with views = L.rev id_base.views});
  ("swap-view-value-order", pair_with {id_base with views = [{dim_id="d0"; values=["x2";"x1"]}; {dim_id="d1"; values=["y1";"y2"]}]});
  ("swap-ordered-members", pair_with {id_base with entities = replace_ent "proj-a" (fun e -> {e with children=[mk_g "Vehicle" true [mk_m "veh-2"; mk_m "veh-1"]]}) id_base.entities});
  ("swap-entity-aliases", pair_with {id_base with entities = replace_ent "proj-a" (fun e -> {e with aliases=["al-2";"al-1"]}) id_base.entities});
  ("change-commit-capability", pair_with {id_base with policies = L.map (fun p ->
    if p.pol_id = "pol-a" then {p with roles=[{role_key="r0"; commit=false; propagate=true; cap_tenths=20};
      {role_key="r1"; commit=true; propagate=false; cap_tenths=20}]} else p) id_base.policies});
  ("change-propagate-capability", pair_with {id_base with policies = L.map (fun p ->
    if p.pol_id = "pol-a" then {p with roles=[{role_key="r0"; commit=true; propagate=false; cap_tenths=20};
      {role_key="r1"; commit=true; propagate=false; cap_tenths=20}]} else p) id_base.policies});
  ("mutate-sibling-project", pair_with {id_base with semantic_names = L.map (fun s -> if s.sem_key = "proj-b" then {s with sem_val="Beta Renamed"} else s) id_base.semantic_names});
  ("swap-work-config-refs", historic_pair);
  ("excluded-view-value", {left_cfg=cropped; right_cfg={cropped with views=[
      {dim_id="dim";values=["v1";"v2"]}; {dim_id="zone";values=["outer";"middle";"inner"]}]};
      runtime_root="proj-a";runtime_policy="pol-a"});
  ("unreachable-child", {left_cfg=cropped; right_cfg={cropped with
      entities=replace_ent "type-proj" (fun e -> {e with children=[
        mk_g "Vehicle" true [mk_m "hidden-type";mk_m "type-veh";mk_m "excluded-type"]]}) cropped.entities @
        [mk_type "excluded-type" "Vehicle" []]};
      runtime_root="proj-a";runtime_policy="pol-a"})
]

let identity_spec : specification identity_pair identity_outcome = {
  title = "configurationIdentity";
  extent = "Canonical runtime, global and legacy global configuration identity invariance and order sensitivity computed directly over concrete configuration pairs.";
  input = {
    shape = record_of [("left",config_codec.shape);("right",config_codec.shape);
                       ("runtimeRoot",text.shape);("runtimePolicy",text.shape)] [];
    encode = (fun x -> JObj [("left",config_codec.encode x.left_cfg);("right",config_codec.encode x.right_cfg);
                             ("runtimeRoot",JStr x.runtime_root);("runtimePolicy",JStr x.runtime_policy)])
  };
  output = {
    shape = record_of [("runtime",array_of integer.shape);("global",array_of integer.shape);
                       ("legacyGlobal",array_of integer.shape)] [];
    encode = (fun o -> JObj [("runtime",arr JInt o.runtime_keys);
                             ("global",arr JInt o.global_keys);
                             ("legacyGlobal",arr JInt o.legacy_keys)])
  };
  valid = identity_valid; answer = identity_witness; unique = identity_unique;
  controls = [
    ("role reordering distinguishes runtime and publication, with matching historical encoding",
      (let x = pair_with {id_base with policies=L.map (fun p -> {p with roles=L.rev p.roles}) id_base.policies} in
        runtime_aliases x=[0;1] && global_aliases x=[2;3] && legacy_aliases x=[2;3]));
    ("sibling project changes global but preserves runtime pin",
      (let x = pair_with {id_base with semantic_names = L.map (fun s -> if s.sem_key = "proj-b" then {s with sem_val="Beta Renamed"} else s) id_base.semantic_names} in
       runtime_equal x && not (global_equal x)));
    ("multiple work-config ref order differs from legacy hash",
      not (global_equal historic_pair) && legacy_equal historic_pair);
    ("distinct multi-ref pairs allocate distinct legacy slots",
      (let multiple refs = {id_base with entities=replace_ent "proj-a" (fun e -> {e with ent_refs=refs}) id_base.entities} in
       let both_diff = {historic_pair with right_cfg={(multiple [mk_ref "pol-b";mk_ref "pol-a"]) with semantic_names=[]}} in
       let right_only = pair_with (multiple [mk_ref "pol-a";mk_ref "pol-b"]) in
       legacy_aliases both_diff = [4;5] && legacy_aliases right_only = [1;3]));
    ("view params sort without deduplication",
      canonical_view_params [{dim="d0";allowed=["x2";"x1";"x2"]}] = [{dim="d0";allowed=["x1";"x2";"x2"]}])
  ];
  fixtures = identity_fixtures
}

(* Invalid imports have no graph to project. Name the first violated
   structural invariant so overlapping malformed inputs have one owner.
   Successful imports constrain child order and occurrences separately. *)
type refusal = | UnknownKind | BadType | BadCycle | BadNames | BadOwner | BadLifecycle | BadPrefix | BadWire
let failure (cfg:global_config) =
  if not (L.for_all (fun e -> L.mem e.ent_kind cfg.kinds &&
       L.for_all (fun g -> L.mem g.child_kind cfg.kinds) e.children) cfg.entities &&
       L.for_all (fun p -> L.mem p.dispatch_kind cfg.kinds) cfg.policies)
  then UnknownKind
  else if not (L.for_all (fun e -> match e.cat,e.type_id with
    | EType,None -> true
    | ETerm,Some id -> (match find_entity cfg.entities id with
       | Some t -> t.cat = EType && t.ent_kind = e.ent_kind | None -> false)
    | _,_ -> false) cfg.entities) then BadType
  else if not (cycle_free cfg) then BadCycle
  else if not (unique_nominals cfg) then BadNames
  else if L.existsb (fun e ->
    (e.cat = ETerm && e.ent_kind = "Project" && boundary_parents_of cfg e.ent_id <> []) ||
    (e.cat = ETerm && e.ent_kind = "Subproject" &&
      (match boundary_parents_of cfg e.ent_id with [p] -> not (is_boundary_kind p.ent_kind) | _ -> true)) ||
    (not (is_boundary_kind e.ent_kind && e.cat = ETerm) && e.ent_refs <> []) ||
    L.existsb (fun g -> L.existsb (fun m -> m.edge_refs <> []) g.members) e.children) cfg.entities then BadOwner
  else if L.existsb (fun e ->
    e.cat = ETerm && is_boundary_kind e.ent_kind &&
    (match e.ent_refs with
     | [r] -> r.ref_params <> [] ||
       (match find_policy cfg.policies r.ref_id with None -> true | Some p -> p.roles = [])
     | _ -> true)) cfg.entities then BadLifecycle
  else if not (valid_project_lifecycles cfg) && L.existsb (fun e ->
     e.cat = ETerm && e.ent_kind = "Subproject") cfg.entities then BadPrefix
  else BadWire

let refusal_law (r:rule) (issue:refusal) : clause import_query import_outcome =
  {requirement=r; enabled=(fun q -> not (valid_import_config q.config) && failure q.config = issue);
   holds=(fun _ o -> None? o); violate=(fun _ _ -> Some {term_children=[];dag_leaves=0})}

let overrides (q:import_query) = match find_entity q.config.entities q.inspect_term with
  | Some e -> e.children <> [] | None -> false
let guarded (q:import_query) =
  L.existsb (fun e -> L.existsb (fun g -> L.existsb (fun m -> m.edge_params <> []) g.members)
    e.children) q.config.entities
let repeated (q:import_query) =
  match find_entity q.config.entities q.inspect_term,zip_views q.config.views q.materialise_views with
  | Some e,Some a -> not (no_dups (descendants q.config a e (L.length q.config.entities)))
  | _,_ -> false
let child_law (r:rule) (overridden:bool) : clause import_query import_outcome =
  {requirement=r;enabled=(fun q -> valid_import_config q.config && overrides q = overridden);
   holds=(fun q o -> match o with
     | None -> false
     | Some result -> result.term_children = inherited_children q);
   violate=(fun _ o -> match o with None -> None | Some result ->
     Some {result with term_children="unexpected"::result.term_children})}
let leaves_law (r:rule) (guard:import_query -> Tot bool) : clause import_query import_outcome =
  {requirement=r;enabled=(fun q -> valid_import_config q.config && guard q);
   holds=(fun q o -> match o with None -> false | Some result -> result.dag_leaves = materialised_count q);
   violate=(fun _ o -> match o with None -> None | Some result -> Some {result with dag_leaves=result.dag_leaves+1})}

let import_laws = [
  refusal_law Ears.r_11_1_1 BadType; refusal_law Ears.r_11_1_2 UnknownKind;
  child_law Ears.r_11_1_3 false; child_law Ears.r_11_1_4 true;
  refusal_law Ears.r_11_1_5 BadCycle;
  leaves_law Ears.r_11_1_6 (fun q -> not (repeated q));
  leaves_law Ears.r_11_1_7 repeated; refusal_law Ears.r_11_1_8 BadNames;
  refusal_law Ears.r_11_5_1 BadWire; refusal_law Ears.r_11_5_2 BadOwner;
  refusal_law Ears.r_11_5_3 BadPrefix; refusal_law Ears.r_11_5_5 BadLifecycle
]
module T = FStar.Tactics
let import_complete (q:import_query) (o:import_outcome)
  : Lemma (requires clauses_hold import_laws q o) (ensures import_valid q o) =
  expand_tests import_laws q o;
  assert (each_test import_laws q o ==> import_valid q o) by
    (T.norm [iota;zeta;delta_only [`%import_laws;`%each_test;`%enabled_test;`%import_valid;`%refusal_law;`%child_law;`%leaves_law]];
     T.smt ())
let import_consistent (q:import_query)
  : Lemma (ensures clauses_hold import_laws q (import_witness q)) =
  expand_tests import_laws q (import_witness q);
  assert (each_test import_laws q (import_witness q)) by
    (T.norm [iota;zeta;delta_only [`%import_laws;`%each_test;`%enabled_test;`%import_witness;`%refusal_law;`%child_law;`%leaves_law]];
     T.smt ())

let toggle_option (#a:Type0) (fallback:a) (x:option a) : option a =
  match x with None -> Some fallback | Some _ -> None
let valid_route (q:projection_query) = Some? (projected_path q)
let projection_laws : list (clause projection_query projection_outcome) = [
  {requirement=Ears.r_11_2_1; enabled=(fun q -> not (valid_selection q));
   holds=(fun q o -> not o.selection_valid && o.parent_permitted = parent_permitted q &&
     o.admissible_children = requested_children q &&
     o.all_children = permitted_children q && o.materialised = L.map snd (permitted_children q) &&
     o.resolved_path = projected_path q);
   violate=(fun _ o -> {o with selection_valid=true})};
  {requirement=Ears.r_11_2_2;enabled=valid_selection;
   holds=(fun q o -> o.selection_valid && o.parent_permitted = parent_permitted q &&
     o.admissible_children = requested_children q);
   violate=(fun _ o -> {o with admissible_children="unexpected"::o.admissible_children})};
  {requirement=Ears.r_11_2_3;enabled=valid_selection;
   holds=(fun q o -> o.materialised = L.map snd (permitted_children q));
   violate=(fun _ o -> {o with materialised="unexpected"::o.materialised})};
  {requirement=Ears.r_11_2_4;enabled=valid_selection;
   holds=(fun q o -> o.all_children = permitted_children q);
   violate=(fun _ o -> {o with all_children=("unexpected","child")::o.all_children})};
  {requirement=Ears.r_11_2_5;enabled=(fun q -> valid_selection q &&
      (valid_route q || (match q.path with h::_ -> Some? h.supplied_index | _ -> false)));
   holds=(fun q o -> o.resolved_path = projected_path q);
   violate=(fun _ o -> {o with resolved_path=toggle_option [] o.resolved_path})};
  {requirement=Ears.r_11_2_6;enabled=(fun q -> valid_selection q && not (valid_route q) &&
      (match q.path with h::_ -> None? h.supplied_index | _ -> true));
   holds=(fun _ o -> None? o.resolved_path);
   violate=(fun q o -> {o with resolved_path=Some q.path})};
  {requirement=Ears.r_11_3_1;enabled=(fun _ -> true);
   holds=(fun q o -> o.ordered_index = ordered_position q);
   violate=(fun _ o -> {o with ordered_index=toggle_option 0 o.ordered_index})};
  {requirement=Ears.r_11_3_2;enabled=(fun _ -> true);
   holds=(fun q o -> o.unordered_index = unordered_position q);
   violate=(fun _ o -> {o with unordered_index=toggle_option 0 o.unordered_index})}
]
let projection_complete (q:projection_query) (o:projection_outcome)
  : Lemma (requires clauses_hold projection_laws q o) (ensures projection_valid q o) =
  expand_tests projection_laws q o;
  assert (each_test projection_laws q o ==> projection_valid q o) by
    (T.norm [iota;zeta;delta_only [`%projection_laws;`%each_test;`%enabled_test;`%projection_valid]];
     T.smt ())
let projection_consistent (q:projection_query)
  : Lemma (ensures clauses_hold projection_laws q (projection_witness q)) =
  expand_tests projection_laws q (projection_witness q);
  assert (each_test projection_laws q (projection_witness q)) by
    (T.norm [iota;zeta;delta_only [`%projection_laws;`%each_test;`%enabled_test;`%projection_witness;`%valid_route]];
     T.smt ())

let scope_laws : list (clause scope_query scope_outcome) = [
  {requirement=Ears.r_11_3_3;enabled=(fun _ -> true);
   holds=(fun q o -> o.first_scope = scoped_contents q.scope_config q.entry_root);
   violate=(fun _ o -> let altered = {o.first_scope with entry=o.first_scope.entry ^ "-other"} in
     {o with first_scope=altered;repeated_scope=altered})};
  {requirement=Ears.r_11_3_4;enabled=(fun _ -> true);
   holds=(fun _ o -> o.repeated_scope = o.first_scope);
   violate=(fun _ o -> {o with repeated_scope={o.repeated_scope with entry=o.repeated_scope.entry ^ "-other"}})};
  {requirement=Ears.r_11_3_5;enabled=(fun _ -> true);
   holds=(fun q o -> o.runtime = flattened q);
   violate=(fun _ o -> {o with runtime={o.runtime with dimensions={dim_id="other";values=[]}::o.runtime.dimensions}})};
  {requirement=Ears.r_11_3_6;enabled=(fun _ -> true);
   holds=(fun q o -> o.formatted_labels = L.map (format_role_label q.label_roles) q.label_roles);
   violate=(fun _ o -> {o with formatted_labels=None::o.formatted_labels})};
  {requirement=Ears.r_11_5_4;enabled=(fun _ -> true);
   holds=(fun q o -> o.admission_inputs = admission q);
   violate=(fun _ o -> {o with admission_inputs={adm_role_index=0;adm_labels=[];adm_cap=0}::o.admission_inputs})}
]
let scope_complete (q:scope_query) (o:scope_outcome)
  : Lemma (requires clauses_hold scope_laws q o) (ensures scope_valid q o) =
  expand_tests scope_laws q o;
  assert (each_test scope_laws q o ==> scope_valid q o) by
    (T.norm [iota;zeta;delta_only [`%scope_laws;`%each_test;`%enabled_test;`%scope_valid]];
     T.smt ())
let scope_consistent (q:scope_query)
  : Lemma (ensures clauses_hold scope_laws q (scope_witness q)) =
  expand_tests scope_laws q (scope_witness q);
  assert (each_test scope_laws q (scope_witness q)) by
    (T.norm [iota;zeta;delta_only [`%scope_laws;`%each_test;`%enabled_test;`%scope_witness]];
     T.smt ())

let current_pair (x:identity_pair) = not (multi_references x.left_cfg || multi_references x.right_cfg)
let runtime_change (x:identity_pair) = not (runtime_equal x)
let publication_only (x:identity_pair) = runtime_equal x && not (global_equal x)
let excluded_view_only (x:identity_pair) = publication_only x && x.left_cfg.views <> x.right_cfg.views
let unreachable_child_only (x:identity_pair) =
  publication_only x && x.left_cfg.views = x.right_cfg.views && x.left_cfg.entities <> x.right_cfg.entities
let sibling_project_only (x:identity_pair) =
  publication_only x && x.left_cfg.views = x.right_cfg.views && x.left_cfg.entities = x.right_cfg.entities
let identity_laws : list (clause identity_pair identity_outcome) = [
  {requirement=Ears.r_11_4_1;enabled=(fun x -> current_pair x && runtime_equal x && global_equal x);
   holds=(fun x o -> o.runtime_keys = [0;0] && o.global_keys = global_aliases x && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with runtime_keys=[0;1]})};
  {requirement=Ears.r_11_4_2;enabled=(fun x -> current_pair x && runtime_change x);
   holds=(fun x o -> o.runtime_keys = [0;1] && o.global_keys = global_aliases x && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with runtime_keys=[0;0]})};
  {requirement=Ears.r_11_3_5;enabled=(fun x -> current_pair x && excluded_view_only x);
   holds=(fun x o -> o.runtime_keys = [0;0] && o.global_keys = [1;2] && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with runtime_keys=[0;1]})};
  {requirement=Ears.r_11_3_3;enabled=(fun x -> current_pair x && unreachable_child_only x);
   holds=(fun x o -> o.runtime_keys = [0;0] && o.global_keys = [1;2] && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with runtime_keys=[0;1]})};
  {requirement=Ears.r_11_4_3;enabled=(fun x -> current_pair x && sibling_project_only x);
   holds=(fun x o -> o.runtime_keys = [0;0] && o.global_keys = [1;2] && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with global_keys=[1;1]})};
  {requirement=Ears.r_11_4_4;enabled=(fun x -> not (current_pair x));
   holds=(fun x o -> o.runtime_keys = runtime_aliases x && o.global_keys = global_aliases x && o.legacy_keys = legacy_aliases x);
   violate=(fun _ o -> {o with global_keys=o.legacy_keys})}
]
let identity_complete (q:identity_pair) (o:identity_outcome)
  : Lemma (requires clauses_hold identity_laws q o) (ensures identity_valid q o) =
  expand_tests identity_laws q o;
  assert (each_test identity_laws q o ==> identity_valid q o) by
    (T.norm [iota;zeta;delta_only [`%identity_laws;`%each_test;`%enabled_test;`%identity_valid;`%current_pair;`%runtime_change;`%publication_only;`%excluded_view_only;`%unreachable_child_only;`%sibling_project_only;`%runtime_aliases;`%global_aliases;`%global_start]];
     T.smt ())
let identity_consistent (q:identity_pair)
  : Lemma (ensures clauses_hold identity_laws q (identity_witness q)) =
  expand_tests identity_laws q (identity_witness q);
  assert (each_test identity_laws q (identity_witness q)) by
    (T.norm [iota;zeta;delta_only [`%identity_laws;`%each_test;`%enabled_test;`%identity_witness;`%current_pair;`%runtime_change;`%publication_only;`%excluded_view_only;`%unreachable_child_only;`%sibling_project_only;`%runtime_aliases;`%global_aliases;`%global_start]];
     T.smt ())

let operations = [
  distinguish import_spec import_laws import_complete import_consistent;
  distinguish projection_spec projection_laws projection_complete projection_consistent;
  distinguish scope_spec scope_laws scope_complete scope_consistent;
  distinguish identity_spec identity_laws identity_complete identity_consistent
]
