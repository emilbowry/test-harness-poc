module Suite
open Conformance
open Access
module L = FStar.List.Tot

(* This projection carries one direct local phase scope. The same holdings
   feed the workflow opening and the node status. *)
let row_shape = record_of [
  ("id",text.shape); ("createdAt",text.shape);
  ("delta",integer.shape); ("witness",text.shape)
] ["delta";"witness"]
let local_shape = record_of [
  ("configuration_id",text.shape); ("workflow_id",text.shape);
  ("members",array_of text.shape);
  ("entityTree",array_of (record_of [("parent",text.shape);("child",text.shape)] []));
  ("datums",array_of row_shape);
  ("holdings",array_of (record_of [("node",text.shape);("datum",text.shape)] []))
] []
let state_shape = record_of [
  ("localData",local_shape); ("configuration",Pin.policy.shape);
  ("signOffMarkers",array_of (record_of [
    ("workflow_id",text.shape);("boundary_datum_id",text.shape)] []));
  ("dispatchNode",text.shape); ("phaseScope",record_of [("localData",local_shape)] [])
] []
let timestamp (a:age) = JStr (match a with
  | Earlier -> "2026-01-01T01:00:00Z"
  | AtOpening -> "2026-01-01T02:00:00Z"
  | Later -> "2026-01-01T03:00:00Z")
let placement (node id:string) (a:age) (delta:option int) (seen:bool) =
  let data = [("id",JStr id);("createdAt",timestamp a)] @
    (match delta with None -> [] | Some d -> [("delta",JInt d)]) @
    (if seen then [("witness",JStr "worker@example.invalid")] else []) in
  [(JObj data, JObj [("node",JStr node);("datum",JStr id)])]
let encode_local (s:context) =
  let root_entry = placement "root" "opening" AtOpening in
  let prior = L.concatMap (fun (id,d) -> placement "root" id Earlier (Some d) true)
    (identities "prior" s.prior_roots) in
  let root_rows = match s.root with
    | Missing -> []
    | Archived -> root_entry None true
    | Provisional -> root_entry (Some 0) false
    | Live d -> root_entry (Some d) true @ prior in
  let item_rows = L.concatMap (fun (id,i) ->
    let item_entry = placement "item" id in match i with
    | Draft -> item_entry Later None false
    | Submitted -> item_entry Later (Some 1) false
    | Witnessed a d -> item_entry a (Some d) true) (identities "entry" s.held) in
  let rows = root_rows @ item_rows in
  JObj [
    ("configuration_id",JStr s.role.pin.identity); ("workflow_id",JStr "inspection");
    ("members",JArr [JStr (if s.member then "worker" else "other")]);
    ("entityTree",JArr [JObj [("parent",JStr "root");("child",JStr "item")]]);
    ("datums",arr fst rows); ("holdings",arr snd rows)
  ]
let encode_input (s:context) =
  let local = encode_local s in
  JObj [
    ("state",JObj [
      ("localData",local); ("configuration",Pin.policy.encode s.role.pin);
      ("signOffMarkers",arr (fun (w,id) -> JObj [
        ("workflow_id",JStr w);("boundary_datum_id",JStr id)]) s.markers);
      ("dispatchNode",JStr "root"); ("phaseScope",JObj [("localData",local)])
    ]);
    ("actor",JObj [("actor",JStr "worker"); ("roleIndex",JInt s.role.position)]);
    ("node",JStr "item")
  ]
let input_codec : codec context = {
  shape=record_of [
    ("state",state_shape);
    ("actor",record_of [("actor",text.shape);("roleIndex",integer.shape)] []);
    ("node",text.shape)
  ] [];
  encode=encode_input
}
let output_codec : codec observation = {
  shape=record_of [("createEdit",boolean.shape);("controls",array_of text.shape)] [];
  encode=(fun o -> JObj [
    ("createEdit",JBool o.create_edit);
    ("controls",JArr (match o.controls with
       | NoneOffered -> []
       | Complete -> [JStr "complete"]
       | PassFail -> [JStr "pass";JStr "fail"]
       | FailPass -> [JStr "fail";JStr "pass"]))
  ])
}

(* Retain both keys and positions while varying the second stage's grants.
   Change the keys independently to test reliance on a particular label. *)
let entry (key:string) (commit propagate:bool) : Policy.stage =
  {key=key; grants={commit=commit; propagate=propagate}}
let policy (name:string) (commit propagate:bool) : Policy.pinned =
  {identity=name; stages=[entry "first" true true; entry "second" commit propagate]}
let both = policy "both" true true
let commits = policy "commit" true false
let forwards = policy "propagate" false true
let neither = policy "neither" false false
let renamed : Policy.pinned =
  {identity="renamed"; stages=[entry "cold" true true; entry "warm" true true]}
let at (p:Policy.pinned) (i:int) (member:bool) (root:opening) (held:list item) : context =
  {role={pin=p;position=i};member=member;root=root;prior_roots=[];held=held;markers=[]}
let active_member (p:Policy.pinned) = at p 1 true (Live 1)
let prior = [Witnessed Earlier 1]

(* The fixed controls are independent of both the witness and the laws. *)
let controls : list (string * context * bool * decision) = [
  ("both", active_member both prior, true, PassFail);
  ("renamed", active_member renamed prior, true, PassFail);
  ("commit", active_member commits prior, false, Complete);
  ("propagate", active_member forwards prior, true, PassFail);
  ("neither", active_member neither prior, false, NoneOffered);
  ("before-join", at both 1 false (Live 1) prior, true, NoneOffered);
  ("commit-before-join", at commits 1 false (Live 1) [Draft], false, NoneOffered);
  ("no-item", active_member both [], true, NoneOffered);
  ("draft", active_member both [Draft], true, Complete);
  ("submitted", active_member both [Submitted], true, Complete);
  ("propagate-draft", active_member forwards [Draft], true, NoneOffered);
  ("same-time", active_member both [Witnessed AtOpening 1], true, Complete);
  ("after", active_member both [Witnessed Later 1], true, Complete);
  ("behind", active_member both [Witnessed Earlier 0], true, NoneOffered);
  ("behind-at-opening", active_member both [Witnessed AtOpening 0], true, NoneOffered);
  ("later-lower", active_member both [Witnessed Later 0], true, Complete);
  ("ahead", at both 0 true (Live 0) prior, true, Complete);
  ("live-zero", at both 0 true (Live 0) [Witnessed Earlier 0], true, PassFail);
  ("no-root", at both 0 true Missing [], false, NoneOffered);
  ("provisional-zero", at both 0 true Provisional [], false, NoneOffered);
  ("closed", at both 0 true Archived [], false, NoneOffered);
  ("stage-too-early", at both 1 true (Live 0) prior, false, NoneOffered);
  ("stage-too-late", at both 0 true (Live 1) prior, false, NoneOffered);
  ("terminal", at both 2 true (Live 2) [Draft], false, NoneOffered);
  ("sum-two-witnesses", active_member both [Witnessed Earlier 1;Witnessed Earlier 0],true,PassFail);
  ("cancel-to-zero", at both 0 true (Live 0) [Witnessed Earlier 1;Witnessed Earlier (-1)],true,PassFail);
  ("later-neutral-ends-inheritance", active_member both (prior @ [Witnessed Later 0]),true,Complete);
  ("equal-neutral-not-inherited", active_member both (prior @ [Witnessed AtOpening 0]),true,Complete);
  ("mixed-private-pending", active_member both (prior @ [Draft;Submitted]),true,PassFail);
  ("pending-beats-hidden", active_member both [Witnessed Earlier 0;Submitted],true,Complete);
  ("draft-beats-hidden", active_member both [Witnessed Earlier 0;Draft],true,Complete);
  ("signed-still-member",{(active_member both prior) with markers=[("inspection","opening")]},true,PassFail);
  ("signed-departed",{(active_member both prior) with member=false;markers=[("inspection","opening")]},true,NoneOffered);
  ("previous-visit",{(at both 1 true (Live 0) prior) with prior_roots=[1];
      markers=[("inspection","prior0");("different","opening")]},true,PassFail)
]
let observations = L.concatMap (fun b -> L.map (fun c -> {create_edit=b;controls=c})
  [NoneOffered;Complete;PassFail;FailPass]) [false;true]
let obligation_for (id:string) (s:context) : obligation context observation =
  let result = witness s in
  let other = if result.controls = PassFail then [{result with controls=FailPass}] else [] in
  {label=id;stimulus=s;first=result;also=other;alternatives=observations}
let actions : operation context observation = {
  name="actionAffordances"; domain=input_codec; codomain=output_codec;
  coverage="One root and one child, multiple contributions, sign-off markers and cancellation. Role grants, membership, live and missing authority, status and inheritance at the opening boundary.";
  clauses=[
    (Ears.r_4_2_4_1,no_saving); (Ears.r_4_2_4_2,no_propagation); (Ears.r_4_2_4_3,allow_create);
    (Ears.r_6_3_2,no_status); (Ears.r_6_3_3,pass_fail); (Ears.r_6_3_4,complete); (Ears.r_6_3_5,no_action)
  ];
  checks=L.map (fun (id,s,b,c) -> (id,witness s = {create_edit=b;controls=c})) controls;
  cases=L.map (fun (id,s,_,_) -> obligation_for id s) controls
}

(* Measure direct calls. An unassigned position has no capability pair.
   Classify inheritance only where a matching opening and item status
   make it relevant to a decision. *)
let selected (commit propagate:bool) (s:context) =
  let c = grants s.role in
  Policy.active s.role && c.commit = commit && c.propagate = propagate
let current_item (s:context) = saving s && has_status s
let action_scope : measures context observation = {
  partitions=[
    ("member", (fun s -> s.member));
    ("local marker", (fun s -> L.mem ("inspection","opening") s.markers));
    ("multiple root contributions", (fun s -> s.prior_roots <> []));
    ("multiple witnessed contributions", (fun s -> L.length (witnessed s) > 1));
    ("nonmember", (fun s -> not s.member));
    ("both capabilities", selected true true);
    ("commit only", selected true false);
    ("propagate only", selected false true);
    ("neither capability", selected false false);
    ("terminal position", (fun s -> Policy.terminal s.role));
    ("missing opening", (fun s -> s.root = Missing));
    ("unwitnessed opening", (fun s -> s.root = Provisional));
    ("closed opening", (fun s -> s.root = Archived));
    ("witnessed zero", (fun s -> s.root = Live 0));
    ("opening below role", (fun s -> match s.root with Live d -> d < s.role.position | _ -> false));
    ("opening above role", (fun s -> match s.root with Live d -> d > s.role.position | _ -> false));
    ("matching opening without item status", (fun s -> saving s && not (has_status s)));
    ("inherited item", (fun s -> current_item s && inherited s));
    ("non-inherited item", (fun s -> current_item s && not (inherited s)));
    ("witness at opening time", (fun s -> L.existsb (function Witnessed AtOpening _ -> true | _ -> false) s.held))
  ];
  transitions=[
    ("no saving authority to no actions", (fun s o -> not (saving s) && o = disabled));
    ("nonmember to Create and Edit only", (fun s o ->
      saving s && not s.member && o.create_edit && o.controls = NoneOffered));
    ("nonmember with saving authority to no actions", (fun s o ->
      saving s && not s.member && o = disabled));
    ("member without item status to no decision", (fun s o ->
      saving s && s.member && not (has_status s) && o.controls = NoneOffered));
    ("member with status to no decision", (fun s o ->
      current_item s && s.member && o.controls = NoneOffered));
    ("inherited item to Pass and Fail", (fun s o ->
      current_item s && inherited s && (canonical o).controls = PassFail));
    ("inherited item to Complete", (fun s o ->
      current_item s && inherited s && o.controls = Complete));
    ("non-inherited item to Complete", (fun s o ->
      current_item s && not (inherited s) && o.controls = Complete))
  ]
}
(* The UI may offer both verdicts in either order. Prove uniqueness modulo
   order and enumerate the complete codomain to check the actual lists. *)
let canonical_unique (x:context) (v w:observation) :
  Lemma (requires (accepts actions x v /\ accepts actions x w))
        (ensures (canonical v == canonical w)) =
  AccessProof.exact_result x v; AccessProof.exact_result x w

let complete_table = L.for_all (fun (c:obligation context observation) ->
  L.for_all (fun o -> accepts actions c.stimulus o = L.mem o (c.first::c.also))
            observations) actions.cases

let select_active (s:context) : list rule =
  (if not (saving s) then [Ears.r_4_2_4_1]
   else if not (propagates s) then [Ears.r_4_2_4_2]
   else [Ears.r_4_2_4_3]) @
  (if not (has_status s) then [Ears.r_6_3_2]
   else if verdict s then [Ears.r_6_3_3]
   else if completion s then [Ears.r_6_3_4]
   else [Ears.r_6_3_5])

let operations : list projection =
  [if complete_table then project_measured_active action_scope select_active actions else rejected]
