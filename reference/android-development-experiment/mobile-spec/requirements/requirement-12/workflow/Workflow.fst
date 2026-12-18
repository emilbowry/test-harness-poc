module Workflow
open FStar.List.Tot
module L = FStar.List.Tot
module S = FStar.String
module C = FStar.Char

(* Pure behavioural specification of Requirement 12 over concrete workflow
   domain structures: workflow/datum intents, structured notes, relational
   packets, work-sync admission payloads, and UTC timestamp strings. *)

(* ---- Generic helpers ---- *)

let rec insert_by (#a:Type) (cmp:a -> a -> Tot int) (x:a) (xs:list a) : list a =
  match xs with
  | [] -> [x]
  | h::tl -> if cmp x h <= 0 then x :: h :: tl else h :: insert_by cmp x tl

let rec sort_by (#a:Type) (cmp:a -> a -> Tot int) (xs:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> insert_by cmp h (sort_by cmp tl)

let rec dedup (#a:eqtype) (xs:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> if L.mem h tl then dedup tl else h :: dedup tl

let sort_unique (xs:list string) : list string = sort_by S.compare (dedup xs)

(* ---- 12.1.1-6: Deterministic workflow & datum identity laws ---- *)

type wf_intent = {
  hierarchy:list string;
  views:list string;
  sem_label:string;
  cfg_tag:string;
  stage:int
}

type datum_intent = {
  d_note:option string;
  d_created_at:string;
  d_created_by:string;
  d_photos:list string;
  d_witness:option string;
  d_delta:option int;
  d_place:string;
  d_severity:string;
  d_location:list int
}

type identity_pair = {
  wf_left:wf_intent;
  wf_right:wf_intent;
  d_left:datum_intent;
  d_right:datum_intent
}

let same_workflow_intent (a b:wf_intent) : bool =
  a.hierarchy = b.hierarchy && a.views = b.views

let same_datum_intent (a b:datum_intent) : bool =
  a.d_note = b.d_note &&
  a.d_created_at = b.d_created_at &&
  a.d_created_by = b.d_created_by &&
  sort_unique a.d_photos = sort_unique b.d_photos

type identity_outcome = { workflow_left:string; workflow_right:string; datum_left:string; datum_right:string }

let workflow_id (x:wf_intent) = Address.workflow x.hierarchy x.views
let datum_id (x:datum_intent) = Address.datum x.d_note (sort_unique x.d_photos) x.d_created_at x.d_created_by
let workflow_addresses (x:identity_pair) (o:identity_outcome) =
  o.workflow_left = workflow_id x.wf_left && o.workflow_right = workflow_id x.wf_right
let datum_addresses (x:identity_pair) (o:identity_outcome) =
  o.datum_left = datum_id x.d_left && o.datum_right = datum_id x.d_right
let identity_valid (x:identity_pair) (o:identity_outcome) =
  workflow_addresses x o && datum_addresses x o
let identity_witness (x:identity_pair) : o:identity_outcome{identity_valid x o} =
  { workflow_left=workflow_id x.wf_left; workflow_right=workflow_id x.wf_right;
    datum_left=datum_id x.d_left; datum_right=datum_id x.d_right }
let identity_unique (x:identity_pair) (a b:identity_outcome)
  : Lemma (requires identity_valid x a /\ identity_valid x b) (ensures a == b) = ()

(* ---- 12.2.1-6: Structured note metadata codec ---- *)

type material_entry = { mat_name:string; mat_cost:int; mat_finite:bool }
type note_meta = {
  m_verdict:option string;
  m_materials:list material_entry;
  m_time:option int;
  m_time_finite:bool
}
type raw_note_input =
  | ActCompose : meta:note_meta -> prose:option string -> raw_note_input
  | ActMerge : base_meta:note_meta -> prose:option string -> patch_meta:note_meta -> raw_note_input
  | ActParseMalformed : raw:string -> raw_note_input
  | ActParseWithMeta : meta:note_meta -> prose:string -> raw_note_input

type note_outcome = {
  composed_is_null:bool;
  composed_has_prefix:bool;
  verdict:option string;
  material_names:list string;
  material_costs:list int;
  time_spent:option int;
  text:string;
  extracted_text:string;
  extracted_verdict:option string
}

let valid_verdict (v:option string) : option string =
  if v=Some "pass" || v=Some "fail" then v else None

let sanitise_meta (m:note_meta) : note_meta =
  { m_verdict = valid_verdict m.m_verdict;
    m_materials = L.filter (fun x -> x.mat_finite) m.m_materials;
    m_time = (if m.m_time_finite then m.m_time else None);
    m_time_finite = m.m_time_finite }

let empty_meta (m:note_meta) : bool =
  None? m.m_verdict && m.m_materials = [] && None? m.m_time

let merge_meta (base patch:note_meta) : note_meta =
  { m_verdict = (match patch.m_verdict with Some v -> Some v | None -> base.m_verdict);
    m_materials = (if patch.m_materials <> [] then patch.m_materials else base.m_materials);
    m_time = (match patch.m_time with Some t -> Some t | None -> base.m_time);
    m_time_finite = (match patch.m_time with Some _ -> patch.m_time_finite | None -> base.m_time_finite) }

(* Full leading [[META {...}]] parser matching note-meta.ts so untagged prose
   beginning with a valid metadata block parses identically to production. *)
let nm_ws (c:C.char) = c = ' ' || c = '\t' || c = '\n' || c = '\r'
let nm_digit (c:C.char) = let k = C.int_of_char c in 48 <= k && k <= 57
let nm_hex (c:C.char) =
  let k = C.int_of_char c in
  (48 <= k && k <= 57) || (65 <= k && k <= 70) || (97 <= k && k <= 102)
let rec nm_drop_ws (cs:list C.char) : Tot (list C.char) (decreases cs) =
  match cs with c::t -> if nm_ws c then nm_drop_ws t else cs | [] -> []
let rec nm_eat (pat cs:list C.char) : Tot (option (list C.char)) (decreases pat) =
  match pat, cs with
  | [], _ -> Some cs
  | p::pt, c::ct -> if p = c then nm_eat pt ct else None
  | _ -> None
let rec nm_parse_str_body (cs:list C.char) (acc:list C.char)
  : Tot (option (string & list C.char)) (decreases (L.length cs)) =
  match cs with
  | [] -> None
  | '"'::t -> Some (S.string_of_list (L.rev acc), t)
  | '\\'::c::t ->
    if c = '"' then nm_parse_str_body t ('"'::acc)
    else if c = '\\' then nm_parse_str_body t ('\\'::acc)
    else if c = '/' then nm_parse_str_body t ('/'::acc)
    else if c = 'n' then nm_parse_str_body t ('\n'::acc)
    else if c = 'r' then nm_parse_str_body t ('\r'::acc)
    else if c = 't' then nm_parse_str_body t ('\t'::acc)
    else if c = 'b' || c = 'f' then nm_parse_str_body t (c::acc)
    else if c = 'u' then
      (match t with
       | a::b::d::e::rest ->
         if nm_hex a && nm_hex b && nm_hex d && nm_hex e then nm_parse_str_body rest acc else None
       | _ -> None)
    else None
  | c::t -> if C.int_of_char c < 32 then None else nm_parse_str_body t (c::acc)
let nm_parse_str (cs:list C.char) : Tot (option (string & list C.char)) =
  match cs with '"'::t -> nm_parse_str_body t [] | _ -> None
let rec nm_read_uint (cs:list C.char) (acc:nat) : Tot (nat & list C.char) (decreases cs) =
  match cs with
  | c::t -> if nm_digit c then nm_read_uint t (op_Multiply acc 10 + (C.int_of_char c - 48)) else (acc, cs)
  | [] -> (acc, [])
let rec nm_skip_digits (cs:list C.char) : Tot (list C.char) (decreases cs) =
  match cs with c::t -> if nm_digit c then nm_skip_digits t else cs | [] -> []
let nm_parse_num (cs:list C.char) : Tot (option ((int & bool) & list C.char)) =
  let neg, r0 = match cs with '-'::t -> true, t | _ -> false, cs in
  let int_res = match r0 with
    | '0'::t -> Some (0, t)
    | c::t -> if nm_digit c then Some (nm_read_uint r0 0) else None
    | [] -> None in
  match int_res with
  | None -> None
  | Some (n, r1) ->
    let frac_res = match r1 with
      | '.'::c::t -> if nm_digit c then Some (nm_skip_digits t) else None
      | '.'::[] -> None
      | _ -> Some r1 in
    match frac_res with
    | None -> None
    | Some r2 ->
      let v : int = if neg then 0 - n else n in
      match r2 with
      | 'e'::rest | 'E'::rest ->
        let exp_neg, r3 = match rest with '-'::t -> true, t | '+'::t -> false, t | _ -> false, rest in
        (match r3 with
         | c::_ ->
           if nm_digit c then
             let exp, r4 = nm_read_uint r3 0 in
             let finite = exp_neg || exp <= 308 in
             Some ((v, finite), r4)
           else None
         | [] -> None)
      | _ -> Some ((v, true), r2)
noeq type jval =
  | JStrV : string -> jval
  | JNumV : int -> bool -> jval
  | JArrV : list jval -> jval
  | JObjV : list (string & jval) -> jval
  | JOtherV : jval
let rec nm_parse_val (fuel:nat) (cs:list C.char) : Tot (option (jval & list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  let cs = nm_drop_ws cs in
  match cs with
  | '"'::_ ->
    (match nm_parse_str cs with Some (s, rest) -> Some (JStrV s, rest) | None -> None)
  | '{'::t -> nm_parse_obj (fuel - 1) (nm_drop_ws t) true []
  | '['::t -> nm_parse_arr (fuel - 1) (nm_drop_ws t) true []
  | 't'::_ -> (match nm_eat ['t';'r';'u';'e'] cs with Some r -> Some (JOtherV, r) | None -> None)
  | 'f'::_ -> (match nm_eat ['f';'a';'l';'s';'e'] cs with Some r -> Some (JOtherV, r) | None -> None)
  | 'n'::_ -> (match nm_eat ['n';'u';'l';'l'] cs with Some r -> Some (JOtherV, r) | None -> None)
  | _ -> (match nm_parse_num cs with Some ((n, fin), r) -> Some (JNumV n fin, r) | None -> None)
and nm_parse_obj (fuel:nat) (cs:list C.char) (first:bool) (acc:list (string & jval))
  : Tot (option (jval & list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  match cs with
  | '}'::t -> if first then Some (JObjV (L.rev acc), t) else None
  | _ ->
    match nm_parse_str cs with
    | None -> None
    | Some (k, r1) ->
      match nm_drop_ws r1 with
      | ':'::r2 ->
        (match nm_parse_val (fuel - 1) r2 with
         | None -> None
         | Some (v, r3) ->
           let acc' = (k, v)::acc in
           match nm_drop_ws r3 with
           | '}'::t -> Some (JObjV (L.rev acc'), t)
           | ','::t -> nm_parse_obj (fuel - 1) (nm_drop_ws t) false acc'
           | _ -> None)
      | _ -> None
and nm_parse_arr (fuel:nat) (cs:list C.char) (first:bool) (acc:list jval)
  : Tot (option (jval & list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  match cs with
  | ']'::t -> if first then Some (JArrV (L.rev acc), t) else None
  | _ ->
    match nm_parse_val (fuel - 1) cs with
    | None -> None
    | Some (v, r1) ->
      let acc' = v::acc in
      match nm_drop_ws r1 with
      | ']'::t -> Some (JArrV (L.rev acc'), t)
      | ','::t -> nm_parse_arr (fuel - 1) (nm_drop_ws t) false acc'
      | _ -> None
let rec jlookup (k:string) (fs:list (string & jval)) : Tot (option jval) (decreases fs) =
  match fs with
  | [] -> None
  | (key, v)::t ->
    match jlookup k t with
    | Some found -> Some found
    | None -> if key = k then Some v else None
let jmaterial (v:jval) : list material_entry =
  match v with
  | JObjV fs ->
    (match jlookup "name" fs, jlookup "cost" fs with
     | Some (JStrV name), Some (JNumV cost fin) ->
       if fin then [{mat_name=name; mat_cost=cost; mat_finite=true}] else []
     | _, _ -> [])
  | _ -> []
let empty_note_meta : note_meta = {m_verdict=None; m_materials=[]; m_time=None; m_time_finite=true}
let meta_of_jval (v:jval) : note_meta =
  match v with
  | JObjV fs ->
    let verdict = match jlookup "verdict" fs with Some (JStrV s) -> valid_verdict (Some s) | _ -> None in
    let mats = match jlookup "materials" fs with Some (JArrV xs) -> L.concatMap jmaterial xs | _ -> [] in
    let t, tf = match jlookup "time_spent" fs with Some (JNumV n fin) -> (if fin then Some n else None), fin | _ -> None, true in
    {m_verdict=verdict; m_materials=mats; m_time=t; m_time_finite=tf}
  | _ -> empty_note_meta
let parse_raw_note (s:string) : (note_meta & string) =
  let cs = S.list_of_string s in
  match nm_eat ['[';'[';'M';'E';'T';'A';' '] cs with
  | None -> (empty_note_meta, s)
  | Some after_open ->
    match nm_drop_ws after_open with
    | '{'::body ->
      (match nm_parse_obj (L.length body + 2) (nm_drop_ws body) true [] with
       | Some (obj, ']'::']'::rest) -> (meta_of_jval obj, S.string_of_list rest)
       | _ -> (empty_note_meta, s))
    | _ -> (empty_note_meta, s)

let prefixed (s:string) =
  match S.list_of_string s with
  | '['::'['::'M'::'E'::'T'::'A'::' '::_ -> true
  | _ -> false
let prose_of (p:option string) = match p with None -> "" | Some s -> s
let eval_compose (m:note_meta) (p:option string) : (bool & bool & note_meta & string) =
  if empty_meta m then
    let txt = prose_of p in
    let pm, pt = parse_raw_note txt in
    (None? p, prefixed txt, pm, pt)
  else (false, true, sanitise_meta m, prose_of p)
let eval_note (x:raw_note_input) : (bool & bool & note_meta & string) =
  match x with
  | ActCompose m p -> eval_compose m p
  | ActMerge bm p pm ->
    let _, _, m0, t0 = eval_compose bm p in
    let merged = merge_meta m0 pm in
    let p_next = if t0 = "" then None else Some t0 in
    eval_compose merged p_next
  | ActParseMalformed raw ->
    let pm, pt = parse_raw_note raw in
    (false, prefixed raw, pm, pt)
  | ActParseWithMeta m s ->
    (false, true, sanitise_meta m, s)
let null_note (x:raw_note_input) = let is_null, _, _, _ = eval_note x in is_null
let has_prefix (x:raw_note_input) = let _, pfx, _, _ = eval_note x in pfx
let parsed_meta (x:raw_note_input) = let _, _, m, _ = eval_note x in m
let prose (x:raw_note_input) = let _, _, _, t = eval_note x in t
let text_law (x:raw_note_input) (o:note_outcome) =
  o.text = prose x && o.extracted_text = prose x
let meta_law (x:raw_note_input) (o:note_outcome) =
  let m = parsed_meta x in
  o.verdict = m.m_verdict && o.extracted_verdict = m.m_verdict &&
  o.material_names = L.map (fun e -> e.mat_name) m.m_materials &&
  o.material_costs = L.map (fun e -> e.mat_cost) m.m_materials &&
  o.time_spent = m.m_time && o.composed_is_null = null_note x && o.composed_has_prefix = has_prefix x
let note_valid (x:raw_note_input) (o:note_outcome) = text_law x o && meta_law x o
let note_witness (x:raw_note_input) : o:note_outcome{note_valid x o} =
  let m = parsed_meta x in
  {composed_is_null=null_note x;composed_has_prefix=has_prefix x;verdict=m.m_verdict;
   material_names=L.map (fun e -> e.mat_name) m.m_materials;
   material_costs=L.map (fun e -> e.mat_cost) m.m_materials;
   time_spent=m.m_time;text=prose x;extracted_text=prose x;extracted_verdict=m.m_verdict}
let note_unique (x:raw_note_input) (a b:note_outcome)
  : Lemma (requires note_valid x a /\ note_valid x b) (ensures a == b) = ()

(* ---- 12.3.1-6: keyed relational packet operations ---- *)
type pkt_node = {
  pn_id:string; pn_nominal:option string; pn_views:list string;
  pn_severity:string; pn_location:option (int * int * int); pn_index:option int
}
type pkt_rel = { pr_parent:string; pr_child:string }
type sync_datum = {
  sd_id:string; sd_note:option string; sd_photos:list string; sd_created_at:string;
  sd_created_by:string; sd_delta:option int; sd_witness:option string
}
type pkt_holding = { ph_node:string; ph_datum:string }
type packet = {
  p_nodes:list pkt_node; p_rels:list pkt_rel; p_datums:list sync_datum; p_holdings:list pkt_holding
}

let rec lookup (#a:Type0) (#k:eqtype) (key:a -> Tot k) (id:k) (xs:list a) : option a =
  match xs with
  | [] -> None
  | h::tl -> if key h = id then Some h else lookup key id tl
let rec union_by (#a:Type0) (#k:eqtype) (key:a -> Tot k) (left right:list a) : list a =
  match left with
  | [] -> right
  | h::tl ->
    if Some? (lookup key (key h) right)
    then union_by key tl right
    else h :: union_by key tl right
let node_key (n:pkt_node) = n.pn_id
let edge_key (r:pkt_rel) = r.pr_parent,r.pr_child
let datum_key (d:sync_datum) = d.sd_id
let holding_key (h:pkt_holding) = h.ph_node,h.ph_datum
let join_packet (a b:packet) : packet = {
  p_nodes = union_by node_key a.p_nodes b.p_nodes;
  p_rels = union_by edge_key a.p_rels b.p_rels;
  p_datums = union_by datum_key a.p_datums b.p_datums;
  p_holdings = union_by holding_key a.p_holdings b.p_holdings
}

(* The four laws quantify over every identity in the actual joined packet.
   Relation and holding identities are pairs, with no reserved delimiter. *)
let prefer (#a:Type0) (l r:option a) = match r with None -> l | Some _ -> r
let rec lookup_union_by (#a:Type0) (#k:eqtype) (key:a -> Tot k) (id:k) (left right:list a)
  : Lemma (ensures lookup key id (union_by key left right) ==
                   prefer (lookup key id left) (lookup key id right))
  = match left with
    | [] -> ()
    | h::tl -> lookup_union_by key id tl right;
      match lookup key (key h) right with None -> () | Some _ -> ()
type packet_key = | Node : string -> packet_key | Edge : (string * string) -> packet_key
                | Contribution : string -> packet_key | Placement : (string * string) -> packet_key
type packet_value = | Vertex : pkt_node -> packet_value | Relation : pkt_rel -> packet_value
                  | Evidence : sync_datum -> packet_value | Holding : pkt_holding -> packet_value
let lift (#a:Type0) (f:a -> Tot packet_value) (x:option a) =
  match x with None -> None | Some v -> Some (f v)
let packet_lookup (k:packet_key) (p:packet) =
  match k with
  | Node n -> lift Vertex (lookup node_key n p.p_nodes)
  | Edge r -> lift Relation (lookup edge_key r p.p_rels)
  | Contribution d -> lift Evidence (lookup datum_key d p.p_datums)
  | Placement h -> lift Holding (lookup holding_key h p.p_holdings)
let lookup_join (k:packet_key) (a b:packet)
  : Lemma (ensures packet_lookup k (join_packet a b) == prefer (packet_lookup k a) (packet_lookup k b))
  = match k with
    | Node n -> lookup_union_by node_key n a.p_nodes b.p_nodes
    | Edge r -> lookup_union_by edge_key r a.p_rels b.p_rels
    | Contribution d -> lookup_union_by datum_key d a.p_datums b.p_datums
    | Placement h -> lookup_union_by holding_key h a.p_holdings b.p_holdings
let join_lookup_idempotent (k:packet_key) (a:packet)
  : Lemma (ensures packet_lookup k (join_packet a a) == packet_lookup k a)
  = lookup_join k a a
let join_lookup_associative (k:packet_key) (a b c:packet)
  : Lemma (ensures packet_lookup k (join_packet (join_packet a b) c) ==
                   packet_lookup k (join_packet a (join_packet b c)))
  = lookup_join k (join_packet a b) c; lookup_join k a b;
    lookup_join k a (join_packet b c); lookup_join k b c
let join_lookup_disjoint_commutes (k:packet_key) (a b:packet)
  : Lemma (requires ~(Some? (packet_lookup k a) /\ Some? (packet_lookup k b)))
          (ensures packet_lookup k (join_packet a b) == packet_lookup k (join_packet b a))
  = lookup_join k a b; lookup_join k b a
let join_lookup_right_biased (k:packet_key) (a b:packet) (v:packet_value)
  : Lemma (requires packet_lookup k b == Some v)
          (ensures packet_lookup k (join_packet a b) == Some v)
  = lookup_join k a b

let rec expand_descendants (rels:list pkt_rel) (fuel:nat) (frontier:list string) : Tot (list string) (decreases fuel) =
  if fuel = 0 then frontier else
  let next = L.concatMap (fun id -> L.map (fun r -> r.pr_child) (L.filter (fun r -> r.pr_parent = id) rels)) frontier in
  expand_descendants rels (fuel - 1) (dedup (frontier @ next))

let rec expand_ancestors (rels:list pkt_rel) (fuel:nat) (frontier:list string) : Tot (list string) (decreases fuel) =
  if fuel = 0 then frontier else
  let next = L.concatMap (fun id -> L.map (fun r -> r.pr_parent) (L.filter (fun r -> r.pr_child = id) rels)) frontier in
  expand_ancestors rels (fuel - 1) (dedup (frontier @ next))

let project_for_nodes (p:packet) (keep:list string) : packet =
  let hs = L.filter (fun h -> L.mem h.ph_node keep) p.p_holdings in
  let dids = L.map (fun h -> h.ph_datum) hs in
  { p_nodes = L.filter (fun n -> L.mem n.pn_id keep) p.p_nodes;
    p_rels = L.filter (fun r -> L.mem r.pr_parent keep && L.mem r.pr_child keep) p.p_rels;
    p_datums = L.filter (fun d -> L.mem d.sd_id dids) p.p_datums;
    p_holdings = hs }

let descendent_packet (p:packet) (anchors:list string) : packet =
  project_for_nodes p (expand_descendants p.p_rels (L.length p.p_nodes + 1) anchors)

let rooted_descendent_packet (p:packet) (anchors cuts:list string) : packet =
  let fuel = L.length p.p_nodes + 1 in
  let prefix_nodes = expand_ancestors p.p_rels fuel (cuts @ anchors) in
  join_packet (project_for_nodes p prefix_nodes) (descendent_packet p anchors)

type packet_query = {
  pkt_a:packet;
  pkt_b:packet;
  pkt_c:packet;
  anchors:list string;
  cut:string
}
let compare_pair (a b:string * string) =
  let cmp = S.compare (fst a) (fst b) in if cmp = 0 then S.compare (snd a) (snd b) else cmp
let canonical (p:packet) : packet = {
  p_nodes=sort_by (fun a b -> S.compare a.pn_id b.pn_id) p.p_nodes;
  p_rels=sort_by (fun a b -> compare_pair (edge_key a) (edge_key b)) p.p_rels;
  p_datums=sort_by (fun a b -> S.compare a.sd_id b.sd_id) p.p_datums;
  p_holdings=sort_by (fun a b -> compare_pair (holding_key a) (holding_key b)) p.p_holdings
}
let rec lineage (rels:list pkt_rel) (id:string) (fuel:nat) : Tot (list string) (decreases fuel) =
  if fuel = 0 then [] else
  match lookup (fun r -> r.pr_child) id rels with
  | None -> [id]
  | Some r -> lineage rels r.pr_parent (fuel-1) @ [id]
let prefix_address (q:packet_query) =
  let p = q.pkt_a in
  let views = match lookup node_key q.cut p.p_nodes with None -> [] | Some n -> n.pn_views in
  Address.workflow (lineage p.p_rels q.cut (L.length p.p_nodes)) views

let disjoint (a b:packet) =
  L.for_all (fun n -> None? (lookup node_key n.pn_id b.p_nodes)) a.p_nodes &&
  L.for_all (fun d -> None? (lookup datum_key d.sd_id b.p_datums)) a.p_datums &&
  L.for_all (fun r -> not (L.mem r b.p_rels)) a.p_rels &&
  L.for_all (fun h -> not (L.mem h b.p_holdings)) a.p_holdings
type packet_outcome = {
  self_join:packet; left_group:packet; right_group:packet; joined_ab:packet; joined_ba:packet;
  descendant:packet; rooted:packet; workflow_id:string
}
let self_law (q:packet_query) (o:packet_outcome) = o.self_join = canonical q.pkt_a
let group_law (q:packet_query) (o:packet_outcome) =
  o.left_group = o.right_group &&
  o.left_group = canonical (join_packet q.pkt_a (join_packet q.pkt_b q.pkt_c))
let union_law (q:packet_query) (o:packet_outcome) =
  o.joined_ab = canonical (join_packet q.pkt_a q.pkt_b) &&
  o.joined_ba = canonical (join_packet q.pkt_b q.pkt_a)
let descendants_law (q:packet_query) (o:packet_outcome) =
  o.descendant = canonical (descendent_packet q.pkt_a q.anchors)
let rooted_law (q:packet_query) (o:packet_outcome) =
  o.rooted = canonical (rooted_descendent_packet q.pkt_a q.anchors [q.cut]) &&
  o.workflow_id = prefix_address q
let packet_valid (q:packet_query) (o:packet_outcome) =
  self_law q o && group_law q o && union_law q o && descendants_law q o && rooted_law q o
let packet_witness (q:packet_query) : o:packet_outcome{packet_valid q o} =
  let grouped = canonical (join_packet q.pkt_a (join_packet q.pkt_b q.pkt_c)) in
  { self_join=canonical q.pkt_a; left_group=grouped; right_group=grouped;
    joined_ab=canonical (join_packet q.pkt_a q.pkt_b);joined_ba=canonical (join_packet q.pkt_b q.pkt_a);
    descendant=canonical (descendent_packet q.pkt_a q.anchors);
    rooted=canonical (rooted_descendent_packet q.pkt_a q.anchors [q.cut]);workflow_id=prefix_address q }
let packet_unique (x:packet_query) (a b:packet_outcome)
  : Lemma (requires packet_valid x a /\ packet_valid x b) (ensures a == b) = ()

(* ---- 12.4: lifecycle types and the service acceptance boundary ---- *)
let admissible (d:sync_datum) =
  Some? d.sd_witness || (match d.sd_delta with Some n -> -1 <= n && n <= 1 | None -> false)
type private_draft = d:sync_datum{None? d.sd_witness /\ None? d.sd_delta}
type pending = d:sync_datum{None? d.sd_witness /\ admissible d}
type witnessed = d:sync_datum{Some? d.sd_witness /\ Some? d.sd_delta}
type historical = d:sync_datum{Some? d.sd_witness /\ None? d.sd_delta}
type proposal = p:packet{L.for_all admissible p.p_datums}
let is_proto (d:sync_datum) = None? d.sd_witness && Some? d.sd_delta
let rec find_datum (id:string) (ds:list sync_datum) : option sync_datum =
  match ds with [] -> None | h::tl -> if h.sd_id = id then Some h else find_datum id tl

let rec apply_push (held:list sync_datum) (push:list sync_datum) (email:string)
  : Tot (list sync_datum * list string) (decreases push) =
  match push with
  | [] -> (held, [])
  | d::tl ->
    (match find_datum d.sd_id held with
     | Some _ -> apply_push held tl email
     | None ->
       let admitted = if is_proto d then { d with sd_witness = Some email } else d in
       let (rest_held, rest_trans) = apply_push (held @ [admitted]) tl email in
       (rest_held, (if is_proto d then d.sd_id :: rest_trans else rest_trans)))

let rec held_ids_unique (hs:list pkt_holding) (seen:list string) : list string =
  match hs with
  | [] -> []
  | h::tl ->
    if L.mem h.ph_datum seen then held_ids_unique tl seen
    else h.ph_datum :: held_ids_unique tl (h.ph_datum :: seen)

let rec project_datums (ids:list string) (pool:list sync_datum) : list sync_datum =
  match ids with
  | [] -> []
  | id::tl ->
    (match find_datum id pool with
     | Some d -> d :: project_datums tl pool
     | None -> project_datums tl pool)

(* Cross-boundary compatibility proofs (testing-thesis-pt2 §6):
   1. Already-held datum IDs are NEVER re-witnessed or placed in transitioned.
   2. Every transitioned datum ID receives a witness and carries a delta.
   These are local properties of the admission pool prior to projection. *)
let rec find_datum_append (id:string) (xs ys:list sync_datum)
  : Lemma (ensures Some? (find_datum id xs) ==> find_datum id (xs @ ys) == find_datum id xs)
  = match xs with [] -> () | h::tl -> if h.sd_id = id then () else find_datum_append id tl ys

let rec apply_push_skips_held (held push:list sync_datum) (email:string) (id:string)
  : Lemma (requires Some? (find_datum id held))
          (ensures not (L.mem id (snd (apply_push held push email))))
          (decreases push)
  = match push with
    | [] -> ()
    | d::tl ->
      (match find_datum d.sd_id held with
       | Some _ -> apply_push_skips_held held tl email id
       | None ->
         let admitted = if is_proto d then { d with sd_witness = Some email } else d in
         find_datum_append id held [admitted];
         apply_push_skips_held (held @ [admitted]) tl email id)

let rec apply_push_witnesses_transitioned (held push:list sync_datum) (email:string) (id:string)
  : Lemma (requires L.mem id (snd (apply_push held push email)))
          (ensures (match find_datum id (fst (apply_push held push email)) with
                    | Some d -> Some? d.sd_witness /\ Some? d.sd_delta
                    | None -> False))
          (decreases push)
  = match push with
    | [] -> ()
    | d::tl ->
      (match find_datum d.sd_id held with
       | Some _ -> apply_push_witnesses_transitioned held tl email id
       | None ->
         let admitted = if is_proto d then { d with sd_witness = Some email } else d in
         if is_proto d && id = d.sd_id then (
           let rec find_at_end (xs:list sync_datum) (y:sync_datum)
             : Lemma (requires None? (find_datum y.sd_id xs))
                     (ensures find_datum y.sd_id (xs @ [y]) == Some y)
             = match xs with [] -> () | _::t -> find_at_end t y in
           find_at_end held admitted;
           let rec preserved (h p:list sync_datum) (em:string) (k:string) (v:sync_datum)
             : Lemma (requires find_datum k h == Some v)
                     (ensures find_datum k (fst (apply_push h p em)) == Some v)
                     (decreases p)
             = match p with
               | [] -> ()
               | x::xt ->
                 (match find_datum x.sd_id h with
                  | Some _ -> preserved h xt em k v
                  | None ->
                    let ax = if is_proto x then { x with sd_witness = Some em } else x in
                    find_datum_append k h [ax];
                    preserved (h @ [ax]) xt em k v) in
           preserved (held @ [admitted]) tl email id admitted
         ) else
           apply_push_witnesses_transitioned (held @ [admitted]) tl email id)

(* 12.4.1. A configuration column names all ordered terms at a depth,
   including siblings that are not selected. Each type column follows the
   same constituent order. No upper bound on path depth or view dimensions. *)
type depth = { kind:string; terms:list string; chosen:string }
type dimension = { dimension_id:string; values:list string; selected:string }
type dispatch = { pin:string; levels:list depth; dimensions:list dimension }
let rec idx_of (x:string) (xs:list string) (i:nat) : option int =
  match xs with [] -> None | h::tl -> if h = x then Some i else idx_of x tl (i + 1)
let selected_views (cfg:dispatch) = L.map (fun d -> d.selected) cfg.dimensions
let path (cfg:dispatch) = L.map (fun level -> level.chosen) cfg.levels
type prefix_node = {
  prefix_id:string; prefix_nominal:option string; prefix_pin:string; prefix_workflow:string;
  prefix_index:option int; prefix_views:list string; datum_count:int; child_count:int
}
let nominal (id:string) = "name-" ^ id
let rec prefix_nodes (cfg:dispatch) (levels:list depth) (root:bool) : Tot (list prefix_node) (decreases levels) =
  match levels with
  | [] -> []
  | h::tl ->
    let views = selected_views cfg in
    {prefix_id=h.chosen;prefix_nominal=Some (nominal h.chosen);prefix_pin=cfg.pin;
     prefix_workflow=Address.workflow (path cfg) views;
     prefix_index=(if root then None else idx_of h.chosen h.terms 0);
     prefix_views=views;datum_count=0;child_count=(if tl = [] then 0 else 1)}
    :: prefix_nodes cfg tl false

type boundary = { boundary_time:string; boundary_witness:string; boundary_delta:int }
let system_author = "workflow@visaris.system"
let boundary_evidence (b:boundary) : witnessed =
  {sd_id=Address.datum None [] b.boundary_time system_author;sd_note=None;sd_photos=[];
   sd_created_at=b.boundary_time;sd_created_by=system_author;sd_delta=Some b.boundary_delta;
   sd_witness=Some b.boundary_witness}
type admission_input = {
  configuration:dispatch;
  opening:boundary;
  held:option packet;
  push:proposal;
  author_email:string
}
let stored (x:admission_input) = match x.held with None -> [] | Some p -> p.p_datums
let pool (x:admission_input) = apply_push (stored x) x.push.p_datums x.author_email
let retained (x:admission_input) = project_datums (held_ids_unique x.push.p_holdings []) (fst (pool x))
type admission_outcome = {
  prefix:list prefix_node; marker:sync_datum; rows:packet; transitioned:list string
}
let initial_law (x:admission_input) (o:admission_outcome) =
  o.prefix = prefix_nodes x.configuration x.configuration.levels true
let boundary_law (x:admission_input) (o:admission_outcome) =
  let b = x.opening in let d = o.marker in
  d.sd_created_by = system_author && d.sd_note = None && d.sd_photos = [] &&
  d.sd_created_at = b.boundary_time && d.sd_witness = Some b.boundary_witness &&
  d.sd_delta = Some b.boundary_delta &&
  d.sd_id = Address.datum None [] b.boundary_time system_author
let transitioned_law (x:admission_input) (o:admission_outcome) =
  o.transitioned = snd (pool x)
let retention_law (x:admission_input) (o:admission_outcome) =
  o.rows.p_nodes = x.push.p_nodes && o.rows.p_rels = x.push.p_rels &&
  o.rows.p_holdings = x.push.p_holdings && o.rows.p_datums = retained x
let admission_valid (x:admission_input) (o:admission_outcome) =
  initial_law x o && boundary_law x o && transitioned_law x o && retention_law x o
let admission_witness (x:admission_input) : o:admission_outcome{admission_valid x o} =
  {prefix=prefix_nodes x.configuration x.configuration.levels true;marker=boundary_evidence x.opening;
   rows={x.push with p_datums=retained x};transitioned=snd (pool x)}
let admission_unique (x:admission_input) (a b:admission_outcome)
  : Lemma (requires admission_valid x a /\ admission_valid x b) (ensures a == b) = ()

(* Raw input reaches request decoding before the ordinary typed proposal
   boundary. Rejection has no decoded packet. Successful decoding must
   preserve all evidence, including the distinction between zero and absent. *)
let decoding_valid (p:packet) (out:option packet) =
  if L.for_all admissible p.p_datums then out = Some p else None? out
let decoding_witness (p:packet) : out:option packet{decoding_valid p out} =
  if L.for_all admissible p.p_datums then Some p else None
let decoding_unique (p:packet) (a b:option packet)
  : Lemma (requires decoding_valid p a /\ decoding_valid p b) (ensures a == b) = ()
(* ---- 12.5.1-2: General mixed-precision UTC chronology comparator ---- *)

let strip_trailing_z (cs:list S.char) : list S.char =
  match L.rev cs with
  | 'Z'::rest -> L.rev rest
  | _ -> cs

let rec drop_leading_zeros (cs:list S.char) : list S.char =
  match cs with
  | '0'::tl -> drop_leading_zeros tl
  | _ -> cs

let rec split_dot (cs:list S.char) : (list S.char * list S.char) =
  match cs with
  | [] -> ([], [])
  | '.'::tl -> ([], tl)
  | c::tl -> let (a, b) = split_dot tl in (c::a, b)

let comparable_instant (ts:string) : string =
  let body = strip_trailing_z (S.list_of_string ts) in
  let (secs, frac) = split_dot body in
  let trimmed_frac = L.rev (drop_leading_zeros (L.rev frac)) in
  S.string_of_list (secs @ ('.' :: trimmed_frac))

type instant_pair = { left_ts:string; right_ts:string }

let compare_utc (x:instant_pair) : int =
  let c = S.compare (comparable_instant x.left_ts) (comparable_instant x.right_ts) in
  if c < 0 then (-1) else if c > 0 then 1 else 0

let chrono_valid (x:instant_pair) (sign:int) : bool = sign = compare_utc x
let chrono_answer (x:instant_pair) : s:int{chrono_valid x s} = compare_utc x
let chrono_unique (x:instant_pair) (a b:int)
  : Lemma (requires chrono_valid x a /\ chrono_valid x b) (ensures a == b) = ()
