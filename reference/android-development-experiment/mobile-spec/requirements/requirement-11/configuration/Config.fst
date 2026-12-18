module Config
open FStar.List.Tot
module L = FStar.List.Tot
module S = FStar.String
module C = FStar.Char

(* Pure behavioural specification of Requirement 11 over concrete configuration
   domain structures. Every validity, inheritance, view-admissibility, cycle,
   constituent-index, dispatch-path, scoping, flattening, role-label and
   canonical-identity predicate is computed directly over arbitrary domain data. *)

type view_dim = { dim_id:string; values:list string }
type view_param = { dim:string; allowed:list string }
type work_ref = { ref_id:string; ref_params:list view_param }
type child_member = { target_id:string; edge_params:list view_param; edge_refs:list work_ref }
type child_group = { child_kind:string; ordered:bool; members:list child_member }
type entity_cat = | EType | ETerm
type entity = {
  ent_id:string;
  cat:entity_cat;
  ent_kind:string;
  type_id:option string;
  nominal_id:option string;
  aliases:list string;
  ent_params:list view_param;
  ent_refs:list work_ref;
  children:list child_group
}
type role_spec = { role_key:string; commit:bool; propagate:bool; cap_tenths:int }
type work_policy = {
  pol_id:string;
  dispatch_kind:string;
  roles:list role_spec;
  (* A dictionary has an independent traversal order, never a stage order. *)
  capability_keys:list string;
  photo_cap:int
}
type sem_entry = { sem_key:string; sem_val:string }

type global_config = {
  views:list view_dim;
  kinds:list string;
  entities:list entity;
  semantic_names:list sem_entry;
  policies:list work_policy;
  extra_fields:list (string * bool)
}

(* ---- Cross-boundary compatibility proof (testing-thesis-pt2 §6) ----
   Every valid work policy with unique non-empty role keys maps directly to a
   valid Policy.pinned accepted at every stage ordinal by Policy / Readiness / Handover. *)
let policy_stage_of (r:role_spec) : Policy.stage =
  { Policy.key = r.role_key;
    Policy.grants = { Policy.commit = r.commit; Policy.propagate = r.propagate } }

let rec map_stage_keys (rs:list role_spec)
  : Lemma (ensures L.map Policy.stage_key (L.map policy_stage_of rs) == L.map (fun (r:role_spec) -> r.role_key) rs)
  = match rs with [] -> () | _::tl -> map_stage_keys tl

let to_policy (runtime_id:string) (p:work_policy{L.noRepeats (L.map (fun (r:role_spec) -> r.role_key) p.roles)}) : Policy.pinned =
  map_stage_keys p.roles;
  { Policy.identity = runtime_id; Policy.stages = L.map policy_stage_of p.roles }

let rec map_stage_length (rs:list role_spec)
  : Lemma (ensures L.length (L.map policy_stage_of rs) = L.length rs)
  = match rs with [] -> () | _::tl -> map_stage_length tl

let flattened_policy_active (runtime_id:string)
  (p:work_policy{L.length p.roles > 0 /\ L.noRepeats (L.map (fun (r:role_spec) -> r.role_key) p.roles)})
  (i:nat{i < L.length p.roles})
  : Lemma (ensures Policy.active { Policy.pin = to_policy runtime_id p; Policy.position = i })
  = map_stage_length p.roles

(* ---- Generic list & lookup utilities ---- *)

let rec no_dups (#a:eqtype) (xs:list a) : bool =
  match xs with
  | [] -> true
  | h::tl -> not (L.mem h tl) && no_dups tl

let rec dedup (#a:eqtype) (xs:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> if L.mem h tl then dedup tl else h :: dedup tl

let rec dedup_keep_first (#a:eqtype) (xs:list a) (seen:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> if L.mem h seen then dedup_keep_first tl seen else h :: dedup_keep_first tl (h::seen)

let rec insert_by (#a:Type) (cmp:a -> a -> Tot int) (x:a) (xs:list a) : list a =
  match xs with
  | [] -> [x]
  | h::tl -> if cmp x h <= 0 then x :: h :: tl else h :: insert_by cmp x tl

let rec sort_by (#a:Type) (cmp:a -> a -> Tot int) (xs:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> insert_by cmp h (sort_by cmp tl)

let sort_strings (xs:list string) : list string = sort_by S.compare xs

let rec find_assoc (#v:Type) (k:string) (xs:list (string * v)) : option v =
  match xs with
  | [] -> None
  | (a,b)::tl -> if a = k then Some b else find_assoc k tl

let rec find_entity (es:list entity) (id:string) : option entity =
  match es with
  | [] -> None
  | e::tl -> if e.ent_id = id then Some e else find_entity tl id

let rec find_policy (ps:list work_policy) (id:string) : option work_policy =
  match ps with
  | [] -> None
  | p::tl -> if p.pol_id = id then Some p else find_policy tl id

let rec find_sem (ss:list sem_entry) (k:string) : option string =
  match ss with
  | [] -> None
  | s::tl -> if s.sem_key = k then Some s.sem_val else find_sem tl k

let rec index_of (#a:eqtype) (x:a) (xs:list a) (i:nat) : option nat =
  match xs with
  | [] -> None
  | h::tl -> if h = x then Some i else index_of x tl (i + 1)

let type_id_of (e:entity) : string =
  match e.cat, e.type_id with
  | ETerm, Some tid -> tid
  | _, _ -> e.ent_id

(* ---- 11.1.3 & 11.1.4: Containment inheritance & wholesale kind override ---- *)

let effective_groups (cfg:global_config) (e:entity) : list child_group =
  match e.cat, e.type_id with
  | ETerm, Some tid ->
    (match find_entity cfg.entities tid with
     | Some ty ->
       let overridden = L.map (fun g -> g.child_kind) e.children in
       let inherited = L.filter (fun g -> not (L.mem g.child_kind overridden)) ty.children in
       inherited @ e.children
     | None -> e.children)
  | _, _ -> e.children

(* ---- 11.2.1-4: View-domain algebra ---- *)

type assignment = list (string * string)

let rec zip_views (dims:list view_dim) (sel:list string) : option assignment =
  match dims, sel with
  | [], [] -> Some []
  | d::dt, v::vt ->
    if L.mem v d.values then
      (match zip_views dt vt with
       | Some rest -> Some ((d.dim_id, v) :: rest)
       | None -> None)
    else None
  | _, _ -> None

let param_permits (a:assignment) (p:view_param) : bool =
  match find_assoc p.dim a with
  | Some chosen -> L.mem chosen p.allowed
  | None -> false

let params_permit (a:assignment) (ps:list view_param) : bool =
  L.for_all (param_permits a) ps

let entity_permits (cfg:global_config) (a:assignment) (e:entity) : bool =
  params_permit a e.ent_params &&
  (match e.cat, e.type_id with
   | ETerm, Some tid ->
     (match find_entity cfg.entities tid with
      | Some ty -> params_permit a ty.ent_params
      | None -> false)
   | _, _ -> true)

let relation_permits (cfg:global_config) (a:assignment) (edge:child_member) : bool =
  params_permit a edge.edge_params &&
  (match find_entity cfg.entities edge.target_id with
   | Some child -> entity_permits cfg a child
   | None -> false)

let rec all_assignments (dims:list view_dim) : list assignment =
  match dims with
  | [] -> [[]]
  | d::dt ->
    let rest = all_assignments dt in
    L.concatMap (fun v -> L.map (fun a -> (d.dim_id, v) :: a) rest) d.values

(* ---- 11.1.5-7: View-guarded cycle check & DAG leaf materialisation ---- *)

let rec dfs_cycle (cfg:global_config) (a:assignment) (fuel:nat) (anc:list string) (id:string)
  : Tot bool (decreases fuel) =
  if fuel = 0 then true
  else if L.mem id anc then true
  else match find_entity cfg.entities id with
  | None -> false
  | Some e ->
    if not (entity_permits cfg a e) then false
    else
      let edges = L.concatMap (fun g -> g.members) (effective_groups cfg e) in
      L.existsb (fun edge ->
        relation_permits cfg a edge && dfs_cycle cfg a (fuel - 1) (id :: anc) edge.target_id) edges

let cycle_free_under (cfg:global_config) (a:assignment) : bool =
  let fuel = L.length cfg.entities + 1 in
  L.for_all (fun e -> not (dfs_cycle cfg a fuel [] e.ent_id)) cfg.entities

let cycle_free (cfg:global_config) : bool =
  L.for_all (cycle_free_under cfg) (all_assignments cfg.views)

let rec count_leaves_aux (cfg:global_config) (a:assignment) (fuel:nat) (is_root:bool) (id:string)
  : Tot nat (decreases fuel) =
  if fuel = 0 then 0 else
  match find_entity cfg.entities id with
  | None -> 0
  | Some e ->
    let edges = L.filter (relation_permits cfg a) (L.concatMap (fun g -> g.members) (effective_groups cfg e)) in
    match edges with
    | [] -> if is_root then 0 else 1
    | _ ->
      L.fold_left (fun (acc:nat) edge -> (acc + count_leaves_aux cfg a (fuel - 1) false edge.target_id <: nat)) 0 edges

(* ---- 11.1.1-2 & 11.5.1-3: Full persisted global configuration validator ---- *)

let is_boundary_kind (k:string) : bool = k = "Project" || k = "Subproject"

let valid_wire_params (cfg:global_config) (ps:list view_param) : bool =
  no_dups (L.map (fun p -> p.dim) ps) &&
  L.for_all (fun p ->
    match L.find (fun (d:view_dim) -> d.dim_id = p.dim) cfg.views with
    | Some d -> L.for_all (fun v -> L.mem v d.values) p.allowed
    | None -> false) ps

let valid_refs (cfg:global_config) (rs:list work_ref) : bool =
  L.for_all (fun r -> Some? (find_policy cfg.policies r.ref_id) && valid_wire_params cfg r.ref_params) rs

let valid_policy (cfg:global_config) (p:work_policy) : bool =
  L.mem p.dispatch_kind cfg.kinds &&
  no_dups (L.map (fun r -> r.role_key) p.roles) &&
  (p.capability_keys = [] || sort_strings p.capability_keys = sort_strings (L.map (fun r -> r.role_key) p.roles)) &&
  p.photo_cap >= 0 &&
  L.for_all (fun r -> r.cap_tenths >= 0 && r.cap_tenths % 10 = 0) p.roles

let valid_entity (cfg:global_config) (e:entity) : bool =
  e.ent_id <> "" &&
  L.mem e.ent_kind cfg.kinds &&
  (match e.cat, e.type_id with
   | EType, None -> true
   | ETerm, Some tid ->
     (match find_entity cfg.entities tid with
      | Some ty -> ty.cat = EType && ty.ent_kind = e.ent_kind
      | None -> false)
   | _, _ -> false) &&
  valid_wire_params cfg e.ent_params &&
  valid_refs cfg e.ent_refs &&
  no_dups (L.map (fun g -> g.child_kind) e.children) &&
  L.for_all (fun g ->
    L.mem g.child_kind cfg.kinds &&
    no_dups (L.map (fun m -> m.target_id) g.members) &&
    L.for_all (fun m ->
      (match find_entity cfg.entities m.target_id with
       | Some ch -> ch.ent_kind = g.child_kind
       | None -> false) &&
      valid_wire_params cfg m.edge_params &&
      valid_refs cfg m.edge_refs) g.members) e.children

let uses_project_lifecycles (cfg:global_config) : bool =
  L.existsb (fun e ->
    e.cat = ETerm && e.ent_kind = "Project" &&
    (match e.ent_refs with [r] -> r.ref_params = [] | _ -> false)) cfg.entities

let rec role_prefix (child_roles parent_roles:list role_spec) : bool =
  match child_roles, parent_roles with
  | [], _ -> true
  | c::ct, p::pt ->
    c.role_key = p.role_key && c.commit = p.commit &&
    c.propagate = p.propagate && c.cap_tenths = p.cap_tenths &&
    role_prefix ct pt
  | _::_, [] -> false

let boundary_parents_of (cfg:global_config) (child_id:string) : list entity =
  L.filter (fun p ->
    p.cat = ETerm &&
    L.existsb (fun g -> L.existsb (fun m -> m.target_id = child_id) g.members) (effective_groups cfg p))
    cfg.entities

let boundary_policy (cfg:global_config) (e:entity) : option work_policy =
  if e.cat = ETerm && is_boundary_kind e.ent_kind then
    match e.ent_refs with
    | [r] -> if r.ref_params = [] then find_policy cfg.policies r.ref_id else None
    | _ -> None
  else None

let valid_project_lifecycles (cfg:global_config) : bool =
  uses_project_lifecycles cfg &&
  L.for_all (fun e ->
    L.for_all (fun g -> L.for_all (fun m -> m.edge_refs = []) g.members) e.children &&
    (if e.cat <> ETerm || not (is_boundary_kind e.ent_kind) then e.ent_refs = []
     else match boundary_policy cfg e with
       | None -> false
       | Some child_pol ->
         L.length child_pol.roles > 0 &&
         (let parents = boundary_parents_of cfg e.ent_id in
          if e.ent_kind = "Project" then parents = []
          else match parents with
            | [par] ->
              (match boundary_policy cfg par with
               | Some par_pol -> role_prefix child_pol.roles par_pol.roles
               | None -> false)
            | _ -> false))) cfg.entities

(* The same entity may occur down multiple branches. Deduplicate identities
   before checking names, and never union mutually exclusive view contexts. *)
let rec descendants (cfg:global_config) (a:assignment) (e:entity) (fuel:nat)
  : Tot (list string) (decreases fuel) =
  if fuel = 0 then [] else
  L.concatMap (fun g -> L.concatMap (fun m ->
    if not (relation_permits cfg a m) then [] else
    match find_entity cfg.entities m.target_id with
    | None -> []
    | Some child -> child.ent_id :: descendants cfg a child (fuel-1)) g.members) (effective_groups cfg e)

let unique_nominals (cfg:global_config) =
  L.for_all (fun a ->
    L.for_all (fun dispatch ->
      if not (dispatch.cat = ETerm && entity_permits cfg a dispatch &&
              L.existsb (fun p -> p.dispatch_kind = dispatch.ent_kind) cfg.policies) then true else
      let ids = descendants cfg a dispatch (L.length cfg.entities) in
      let names = L.concatMap (fun e -> match e.nominal_id with
        | Some name -> if L.mem e.ent_id ids then [name] else []
        | None -> []) cfg.entities in
      no_dups names) cfg.entities) (all_assignments cfg.views)

let valid_import_config (cfg:global_config) : bool =
  cfg.extra_fields = [] &&
  no_dups cfg.kinds &&
  no_dups (L.map (fun d -> d.dim_id) cfg.views) &&
  L.for_all (fun d -> no_dups d.values) cfg.views &&
  no_dups (L.map (fun e -> e.ent_id) cfg.entities) &&
  no_dups (L.map (fun s -> s.sem_key) cfg.semantic_names) &&
  no_dups (L.map (fun p -> p.pol_id) cfg.policies) &&
  L.for_all (valid_policy cfg) cfg.policies &&
  L.for_all (valid_entity cfg) cfg.entities &&
  cycle_free cfg && unique_nominals cfg &&
  valid_project_lifecycles cfg

type import_query = {
  config:global_config;
  inspect_term:string;
  root_project:string;
  materialise_views:list string
}
type imported = { term_children:list string; dag_leaves:int }
type import_outcome = option imported

let inherited_children (q:import_query) =
  match find_entity q.config.entities q.inspect_term with
  | Some e -> L.concatMap (fun g -> L.map (fun m -> m.target_id) g.members) (effective_groups q.config e)
  | None -> []

let graph_fuel (cfg:global_config) : nat = L.length cfg.entities + 1

let materialised_count (q:import_query) =
  match zip_views q.config.views q.materialise_views with
  | Some a -> count_leaves_aux q.config a (graph_fuel q.config) true q.inspect_term
  | None -> 0

let import_valid (q:import_query) (o:import_outcome) : bool =
  match o with
  | None -> not (valid_import_config q.config)
  | Some r -> valid_import_config q.config && r.term_children = inherited_children q &&
              r.dag_leaves = materialised_count q

let import_witness (q:import_query) : o:import_outcome{import_valid q o} =
  if valid_import_config q.config
  then Some {term_children=inherited_children q; dag_leaves=materialised_count q}
  else None

let import_unique (q:import_query) (a b:import_outcome)
  : Lemma (requires import_valid q a /\ import_valid q b) (ensures a == b) =
    match a,b with Some _,Some _ -> () | _,_ -> ()

(* ---- 11.2.1-6 & 11.3.1-2: Constituent index, admissible children & dispatch path ---- *)

let constituent_index_of (cfg:global_config) (parent_id child_type_id:string) : option int =
  match find_entity cfg.entities parent_id, find_entity cfg.entities child_type_id with
  | Some parent, Some child ->
    let ptid = type_id_of parent in
    let ctid = type_id_of child in
    (match find_entity cfg.entities ptid with
     | Some ptype ->
       (match L.find (fun (g:child_group) -> g.child_kind = child.ent_kind) ptype.children with
        | Some g ->
          if g.ordered then
            (match index_of ctid (L.map (fun m -> m.target_id) g.members) 0 with
             | Some i -> Some i
             | None -> None)
          else None
        | None -> None)
     | None -> None)
  | _, _ -> None

let admissible_children_of (cfg:global_config) (a:assignment) (parent_id child_kind:string) : list string =
  match find_entity cfg.entities parent_id with
  | None -> []
  | Some parent ->
    if not (entity_permits cfg a parent) then [] else
    match L.find (fun (g:child_group) -> g.child_kind = child_kind) (effective_groups cfg parent) with
    | None -> []
    | Some g ->
      L.map (fun m -> m.target_id) (L.filter (relation_permits cfg a) g.members)

type path_step = { step_id:string; supplied_index:option int }

let rec resolve_steps (cfg:global_config) (a:assignment) (dispatch_kind:string)
    (prev:entity) (steps:list path_step) : Tot (option (list path_step)) (decreases steps) =
  match steps with
  | [] -> if prev.ent_kind = dispatch_kind then Some [] else None
  | s::tl ->
    if prev.ent_kind = dispatch_kind then None else
    let edges = L.concatMap (fun g -> g.members) (effective_groups cfg prev) in
    match L.find (fun (m:child_member) -> m.target_id = s.step_id) edges with
    | None -> None
    | Some edge ->
      if not (relation_permits cfg a edge) then None else
      match find_entity cfg.entities s.step_id with
      | None -> None
      | Some cur ->
        let auth_idx = constituent_index_of cfg prev.ent_id (type_id_of cur) in
        let idx_ok = (s.supplied_index = auth_idx) in
        if not idx_ok then None else
        match resolve_steps cfg a dispatch_kind cur tl with
        | None -> None
        | Some rest -> Some ({step_id=cur.ent_id; supplied_index=auth_idx} :: rest)

let resolve_dispatch (cfg:global_config) (policy_id:string) (sel:list string) (path:list path_step)
  : option (list path_step) =
  match zip_views cfg.views sel, find_policy cfg.policies policy_id, path with
  | Some a, Some pol, root_step::rest ->
    if Some? root_step.supplied_index then None else
    (match find_entity cfg.entities root_step.step_id with
     | Some root ->
       if root.cat <> ETerm || not (entity_permits cfg a root) then None else
       (match resolve_steps cfg a pol.dispatch_kind root rest with
        | Some tail -> Some ({step_id=root.ent_id; supplied_index=None} :: tail)
        | None -> None)
     | None -> None)
  | _, _, _ -> None

type projection_query = {
  proj_config:global_config;
  proj_policy_id:string;
  selected_views:list string;
  admissible_parent:string;
  admissible_kind:string;
  path:list path_step;
  ordered_parent:string;
  ordered_child_type:string;
  unordered_parent:string;
  unordered_child_type:string
}
type projection_outcome = {
  selection_valid:bool;
  parent_permitted:bool;
  admissible_children:list string;
  all_children:list (string * string);
  materialised:list string;
  resolved_path:option (list path_step);
  ordered_index:option int;
  unordered_index:option int
}

let requested_children (q:projection_query) =
  match zip_views q.proj_config.views q.selected_views with
  | Some a -> admissible_children_of q.proj_config a q.admissible_parent q.admissible_kind
  | None -> []

let parent_permitted (q:projection_query) : bool =
  match zip_views q.proj_config.views q.selected_views, find_entity q.proj_config.entities q.admissible_parent with
  | Some a, Some p -> entity_permits q.proj_config a p
  | _, _ -> false

let permitted_children (q:projection_query) =
  let cfg = q.proj_config in
  match zip_views cfg.views q.selected_views, find_entity cfg.entities q.admissible_parent with
  | Some a, Some p ->
    if not (entity_permits cfg a p) then [] else
    L.concatMap (fun g ->
      L.map (fun edge -> (g.child_kind,edge.target_id))
        (L.filter (relation_permits cfg a) g.members)) (effective_groups cfg p)
  | _,_ -> []

let valid_selection (q:projection_query) = Some? (zip_views q.proj_config.views q.selected_views)
let projected_path (q:projection_query) = resolve_dispatch q.proj_config q.proj_policy_id q.selected_views q.path
let ordered_position (q:projection_query) = constituent_index_of q.proj_config q.ordered_parent q.ordered_child_type
let unordered_position (q:projection_query) = constituent_index_of q.proj_config q.unordered_parent q.unordered_child_type

let projection_valid (q:projection_query) (o:projection_outcome) : bool =
  o.selection_valid = valid_selection q && o.parent_permitted = parent_permitted q &&
  o.admissible_children = requested_children q &&
  o.all_children = permitted_children q && o.materialised = L.map snd (permitted_children q) && o.resolved_path = projected_path q &&
  o.ordered_index = ordered_position q && o.unordered_index = unordered_position q

let projection_witness (q:projection_query) : o:projection_outcome{projection_valid q o} =
  { selection_valid = valid_selection q; parent_permitted = parent_permitted q;
    admissible_children = requested_children q;
    all_children = permitted_children q; materialised=L.map snd (permitted_children q); resolved_path = projected_path q;
    ordered_index = ordered_position q; unordered_index = unordered_position q }

let projection_unique (q:projection_query) (a b:projection_outcome)
  : Lemma (requires projection_valid q a /\ projection_valid q b) (ensures a == b) = ()

(* ---- 11.3.3-6 & 11.5.4: General scoping, flattening, role labels & admission ---- *)

(* A path is traversed in one complete assignment. Unioning independent
   per-edge matches would retain impossible paths with contradictory guards.
   The group owner matters when the effective edge was inherited. *)
type coordinate = { parent_type:string; child_type:string; position:int }
type reached_edge = { owner:string; target:string; original:option coordinate }

let rec reached (cfg:global_config) (a:assignment) (fuel:nat) (e:entity)
  : Tot (list reached_edge) (decreases fuel) =
  if fuel = 0 then [] else
  L.concatMap (fun g ->
    let owner = if L.existsb (fun h -> h.child_kind = g.child_kind) e.children
      then e.ent_id else type_id_of e in
    L.concatMap (fun m ->
      if not (relation_permits cfg a m) then [] else
      match find_entity cfg.entities m.target_id with
      | None -> []
      | Some child ->
        let original = match constituent_index_of cfg e.ent_id (type_id_of child) with
          | None -> None
          | Some i -> Some {parent_type=type_id_of e;child_type=type_id_of child;position=i} in
        {owner=owner;target=m.target_id;original=original} ::
          reached cfg a (fuel-1) child) g.members) (effective_groups cfg e)

let entry_assignments (cfg:global_config) (root_id:string) =
  match find_entity cfg.entities root_id with
  | None -> []
  | Some root -> L.filter (fun a -> entity_permits cfg a root) (all_assignments cfg.views)

let restricted_views (cfg:global_config) (root_id:string) : list view_dim =
  let assignments = entry_assignments cfg root_id in
  L.map (fun d -> {d with values=L.filter (fun v ->
    L.existsb (fun a -> find_assoc d.dim_id a = Some v) assignments) d.values}) cfg.views

let entry_domains (cfg:global_config) (root_id:string) : list (list view_param) =
  if entry_assignments cfg root_id = [] then [] else
  [L.concatMap (fun d ->
    if L.mem d cfg.views then [] else [{dim=d.dim_id;allowed=d.values}])
    (restricted_views cfg root_id)]

let scoped_edges (cfg:global_config) (root_id:string) : list reached_edge =
  match find_entity cfg.entities root_id with
  | None -> []
  | Some root ->
    L.concatMap (fun a -> reached cfg a (L.length cfg.entities + 1) root)
      (entry_assignments cfg root_id)

let original_positions (edges:list reached_edge) =
  let cs = L.concatMap (fun e -> match e.original with Some c -> [c] | None -> []) edges in
  sort_by (fun a b -> if a.parent_type = b.parent_type
    then S.compare a.child_type b.child_type else S.compare a.parent_type b.parent_type) (dedup cs)

let scope_entities (cfg:global_config) (root_id:string) (edges:list reached_edge) =
  let ids = root_id :: L.map (fun e -> e.target) edges in
  let types = L.map type_id_of (L.filter (fun e -> L.mem e.ent_id ids) cfg.entities) in
  let visible = L.filter (fun e -> L.mem e.ent_id (ids @ types)) cfg.entities in
  L.map (fun e -> {e with children=L.map (fun g -> {g with members=L.filter (fun m ->
    L.existsb (fun edge -> edge.owner = e.ent_id && edge.target = m.target_id) edges) g.members}) e.children}) visible

let delivery_graph (cfg:global_config) =
  if not (uses_project_lifecycles cfg) then cfg else
  let lift (e:entity) =
    if not (e.cat = ETerm && is_boundary_kind e.ent_kind) then e else
    { e with ent_refs=[]; children=L.map (fun g -> if is_boundary_kind g.child_kind then g
        else {g with members=L.map (fun m -> {m with edge_refs=e.ent_refs}) g.members}) (effective_groups cfg e) } in
  {cfg with entities=L.map lift cfg.entities}

let names_for (cfg:global_config) (entities:list entity) (views:list view_dim)
              (kinds roles:list string) =
  let entity_keys = L.concatMap (fun e ->
    [e.ent_id] @ (match e.nominal_id with Some n -> [n] | None -> []) @ e.aliases) entities in
  let view_keys = L.concatMap (fun d -> d.dim_id :: d.values) views in
  let allowed = entity_keys @ kinds @ view_keys @ roles in
  sort_by (fun a b -> S.compare a.sem_key b.sem_key)
    (L.filter (fun s -> L.mem s.sem_key allowed) cfg.semantic_names)

let kinds_for (cfg:global_config) (entities:list entity) =
  let ks = L.concatMap (fun e -> e.ent_kind :: L.map (fun g -> g.child_kind) e.children) entities in
  L.filter (fun k -> L.mem k ks) cfg.kinds

let remove_refs (e:entity) =
  {e with ent_refs=[]; children=L.map (fun g -> {g with members=L.map (fun m ->
    {m with edge_refs=[]}) g.members}) e.children}

type projection_graph = {
  nodes:list entity; dimensions:list view_dim; vocabulary:list string;
  names:list sem_entry; indices:list coordinate; domains:list (list view_param)
}
type scoped = { entry:string; graph:projection_graph; definitions:list work_policy }

let scoped_contents (cfg:global_config) (root_id:string) : scoped =
  let source = delivery_graph cfg in
  let edges = scoped_edges source root_id in
  let nodes = scope_entities source root_id edges in
  let vocabulary = kinds_for cfg nodes in
  let refs = L.concatMap (fun e -> e.ent_refs @
      L.concatMap (fun g -> L.concatMap (fun m -> m.edge_refs) g.members) e.children) nodes in
  let defs = sort_by (fun a b -> S.compare a.pol_id b.pol_id)
    (L.filter (fun p -> L.existsb (fun r -> r.ref_id = p.pol_id) refs) cfg.policies) in
  let roles = L.concatMap (fun p -> L.map (fun r -> r.role_key) p.roles) defs in
  {entry=root_id;definitions=defs;graph={nodes;dimensions=cfg.views;vocabulary;
    names=names_for cfg nodes cfg.views vocabulary roles;
    indices=original_positions edges;domains=entry_domains cfg root_id}}

let runtime_graph (cfg:global_config) (root_id:string) (pol:option work_policy) : projection_graph =
  let scoped = (scoped_contents cfg root_id).graph in
  let views = restricted_views cfg root_id in
  let roles = match pol with None -> [] | Some p -> L.map (fun r -> r.role_key) p.roles in
  {scoped with nodes=L.map remove_refs scoped.nodes;dimensions=views;
    names=names_for cfg scoped.nodes views scoped.vocabulary roles}

(* General ASCII role label formatter (11.3.6):
   trims whitespace, drops RFC-4122 UUIDs, capitalises ASCII first letter,
   deduplicates preserving order, and prefixes duplicates/multi-alias/missing-alias with Stage (i+1). *)
let is_space (c:S.char) : bool = c = ' ' || c = '\t' || c = '\n' || c = '\r'
let rec trim_left (cs:list S.char) : list S.char =
  match cs with [] -> [] | c::tl -> if is_space c then trim_left tl else cs
let trim_chars (cs:list S.char) : list S.char = L.rev (trim_left (L.rev (trim_left cs)))

let ascii_lower (c:S.char) : S.char =
  let n = C.int_of_char c in
  if n >= 65 && n <= 90 then C.char_of_int (n + 32) else c

let ascii_upper (c:S.char) : S.char =
  let n = C.int_of_char c in
  if n >= 97 && n <= 122 then C.char_of_int (n - 32) else c

let is_hex (c:S.char) : bool =
  let n = C.int_of_char c in
  (n >= 48 && n <= 57) || (n >= 65 && n <= 70) || (n >= 97 && n <= 102)

let rec check_uuid_chars (cs:list S.char) (pos:nat) : bool =
  match cs with
  | [] -> pos = 36
  | c::tl ->
    if pos = 8 || pos = 13 || pos = 18 || pos = 23 then c = '-' && check_uuid_chars tl (pos + 1)
    else pos < 36 && is_hex c && check_uuid_chars tl (pos + 1)

let format_single_alias (raw:string) : string =
  let cs = trim_chars (S.list_of_string raw) in
  if check_uuid_chars cs 0 then "" else
  match cs with
  | [] -> ""
  | h::tl -> S.string_of_list (ascii_upper h :: tl)

let lower_str (s:string) : string = S.string_of_list (L.map ascii_lower (S.list_of_string s))

let rec join_with (sep:string) (xs:list string) : string =
  match xs with
  | [] -> ""
  | [x] -> x
  | x::tl -> x ^ sep ^ join_with sep tl

type label_spec = { label_role_index:nat; role_aliases:list string }

let format_role_label (all_roles:list label_spec) (r:label_spec) : option string =
  let formatted = L.map format_single_alias r.role_aliases in
  let non_empty = dedup_keep_first (L.filter (fun s -> s <> "") formatted) [] in
  match non_empty with
  | [] -> None
  | first::_ ->
    let all_non_empty = L.for_all (fun s -> s <> "") formatted in
    let no_dup_other = not (L.existsb (fun other ->
      other.label_role_index <> r.label_role_index &&
      L.existsb (fun a -> lower_str (format_single_alias a) = lower_str first) other.role_aliases) all_roles) in
    let unique = L.length non_empty = 1 && all_non_empty && no_dup_other in
    Some (if unique then first else "Stage " ^ string_of_int (r.label_role_index + 1) ^ " · " ^ join_with " / " non_empty)

type admission_row = { adm_role_index:nat; adm_labels:list string; adm_cap:int }

let rec admission_rows_of (cfg:global_config) (rs:list role_spec) (i:nat) : list admission_row =
  match rs with
  | [] -> []
  | r::tl ->
    let lbl = match find_sem cfg.semantic_names r.role_key with Some v -> v | None -> r.role_key in
    { adm_role_index=i; adm_labels=[lbl]; adm_cap=r.cap_tenths / 10 } :: admission_rows_of cfg tl (i + 1)

type scope_query = {
  scope_config:global_config;
  entry_root:string;
  label_roles:list label_spec
}
type scope_outcome = {
  first_scope:scoped;
  repeated_scope:scoped;
  runtime:projection_graph;
  formatted_labels:list (option string);
  admission_inputs:list admission_row
}

let project_policy (cfg:global_config) (root_id:string) =
  match find_entity cfg.entities root_id with
  | Some root -> (match root.ent_refs with [r] -> find_policy cfg.policies r.ref_id | _ -> None)
  | None -> None
let flattened (q:scope_query) =
  runtime_graph q.scope_config q.entry_root (project_policy q.scope_config q.entry_root)
let admission (q:scope_query) =
  match project_policy q.scope_config q.entry_root with
  | Some p -> admission_rows_of q.scope_config p.roles 0
  | None -> []

let scope_valid (q:scope_query) (o:scope_outcome) =
  o.first_scope = scoped_contents q.scope_config q.entry_root &&
  o.repeated_scope = o.first_scope && o.runtime = flattened q &&
  o.formatted_labels = L.map (format_role_label q.label_roles) q.label_roles &&
  o.admission_inputs = admission q

let scope_witness (q:scope_query) : o:scope_outcome{scope_valid q o} =
  let scope = scoped_contents q.scope_config q.entry_root in
  {first_scope=scope; repeated_scope=scope; runtime=flattened q;
   formatted_labels=L.map (format_role_label q.label_roles) q.label_roles;
   admission_inputs=admission q}

let scope_unique (q:scope_query) (a b:scope_outcome)
  : Lemma (requires scope_valid q a /\ scope_valid q b) (ensures a == b) = ()

(* ---- 11.4.1-4: General canonical configuration equivalence ---- *)

let canonical_view_params (ps:list view_param) : list view_param =
  let norm = L.map (fun p -> { dim=p.dim; allowed=sort_strings p.allowed }) ps in
  sort_by (fun a b -> S.compare a.dim b.dim) norm

let canonical_refs (sort_refs:bool) (rs:list work_ref) : list work_ref =
  let norm = L.map (fun r -> { ref_id=r.ref_id; ref_params=canonical_view_params r.ref_params }) rs in
  if sort_refs then sort_by (fun a b -> S.compare a.ref_id b.ref_id) norm else norm

let canonical_group (strip_refs:bool) (sort_refs:bool) (g:child_group) : child_group =
  let norm_m (m:child_member) : child_member =
    { target_id=m.target_id;
      edge_params=canonical_view_params m.edge_params;
      edge_refs=if strip_refs then [] else canonical_refs sort_refs m.edge_refs } in
  let ms = L.map norm_m g.members in
  { g with members = if g.ordered then ms else sort_by (fun a b -> S.compare a.target_id b.target_id) ms }

let canonical_entity (strip_refs:bool) (sort_refs:bool) (e:entity) : entity =
  let gs = L.map (canonical_group strip_refs sort_refs) e.children in
  { e with
    ent_params = canonical_view_params e.ent_params;
    ent_refs = if strip_refs then [] else canonical_refs sort_refs e.ent_refs;
    children = sort_by (fun a b -> S.compare a.child_kind b.child_kind) gs }

let canonical_policy (p:work_policy) : work_policy =
  (* Role order is significant. Capability-key order is not. *)
  {p with capability_keys=[]}

let canonical_global_form (sort_refs:bool) (cfg:global_config) : global_config =
  { views = cfg.views;
    kinds = sort_strings cfg.kinds;
    entities = sort_by (fun a b -> S.compare a.ent_id b.ent_id)
      (L.map (canonical_entity false sort_refs) cfg.entities);
    semantic_names = sort_by (fun a b -> S.compare a.sem_key b.sem_key) cfg.semantic_names;
    policies = sort_by (fun a b -> S.compare a.pol_id b.pol_id) (L.map canonical_policy cfg.policies);
    extra_fields = [] }

let canonical_runtime_entity (e:entity) : entity =
  canonical_entity true false e

let canonical_runtime_form (cfg:global_config) (root_id pol_id:string) =
  let policy = find_policy cfg.policies pol_id in
  let graph = runtime_graph cfg root_id policy in
  let contents = {graph with vocabulary=sort_strings graph.vocabulary;
    domains=L.map canonical_view_params graph.domains;
    nodes=sort_by (fun a b -> S.compare a.ent_id b.ent_id)
      (L.map canonical_runtime_entity graph.nodes)} in
  (contents,(match policy with None -> None | Some p -> Some {(canonical_policy p) with pol_id=""}))

type identity_pair = {
  left_cfg:global_config;
  right_cfg:global_config;
  runtime_root:string;
  runtime_policy:string
}
(* Content-addressed identifiers are opaque. The observer interns the six
   returned digests in traversal order. This preserves aliasing both across
   publications and between current and historical identity domains. *)
type identity_outcome = { runtime_keys:list int; global_keys:list int; legacy_keys:list int }

let multi_references (cfg:global_config) =
  L.existsb (fun e -> L.length e.ent_refs > 1 ||
    L.existsb (fun g -> L.existsb (fun m -> L.length m.edge_refs > 1) g.members) e.children) cfg.entities

let runtime_equal (x:identity_pair) =
  canonical_runtime_form x.left_cfg x.runtime_root x.runtime_policy =
  canonical_runtime_form x.right_cfg x.runtime_root x.runtime_policy
let global_equal (x:identity_pair) =
  canonical_global_form false x.left_cfg = canonical_global_form false x.right_cfg
let legacy_equal (x:identity_pair) =
  canonical_global_form true x.left_cfg = canonical_global_form true x.right_cfg

let runtime_aliases (x:identity_pair) : list int = [0; if runtime_equal x then 0 else 1]
let global_start (x:identity_pair) : int = if runtime_equal x then 1 else 2
let global_aliases (x:identity_pair) : list int =
  let start = global_start x in
  [start; if global_equal x then start else start+1]
let legacy_aliases (x:identity_pair) : list int =
  let left = global_start x in
  let right = if global_equal x then left else left+1 in
  let first = if multi_references x.left_cfg then right+1 else left in
  let second = if legacy_equal x then first else if multi_references x.right_cfg
    then (if multi_references x.left_cfg then first+1 else right+1) else right in
  [first;second]

let identity_valid (x:identity_pair) (o:identity_outcome) =
  o.runtime_keys = runtime_aliases x && o.global_keys = global_aliases x &&
  o.legacy_keys = legacy_aliases x
let identity_witness (x:identity_pair) : o:identity_outcome{identity_valid x o} =
  {runtime_keys=runtime_aliases x;global_keys=global_aliases x;legacy_keys=legacy_aliases x}
let identity_unique (x:identity_pair) (a b:identity_outcome)
  : Lemma (requires identity_valid x a /\ identity_valid x b) (ensures a == b) = ()
