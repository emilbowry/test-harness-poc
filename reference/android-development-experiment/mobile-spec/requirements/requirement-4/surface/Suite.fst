module Suite
open FStar.List.Tot
open Conformance
open Surface
module L = FStar.List.Tot
module C = LocalCatalogue

let strings = vector text
let point = vector integer
let photo_values = vector integer
let level_filter_codec : codec level_filter = {
  shape=record_of [("kind",text.shape);("values",strings.shape)] [];
  encode=(fun (g:level_filter) -> JObj [("kind",JStr g.kind);("values",strings.encode g.values)])
}
let menu_codec : codec menu = {
  shape=record_of [("hierarchy",array_of level_filter_codec.shape);("severity",strings.shape);
                   ("grid",strings.shape);("status",strings.shape)] [];
  encode=(fun f -> JObj [("hierarchy",arr level_filter_codec.encode f.hierarchy);
                         ("severity",strings.encode f.severity);("grid",strings.encode f.grid);
                         ("status",strings.encode f.status)])
}

(* Locations in quarters of a vehicle. A missing location has no coordinates.
   Input storage order deliberately differs from the order on screen. *)
let stimulus (item:finding) =
  let (ids,nodes,s,location,minute,note,attrs) = match item with
    | DoorCrack -> (["d"],["door";"crack"],"low",[0;0;0],"01","Latch",[
        ("delta",JInt 1); ("witness",JStr "worker@example.invalid")])
    | SeatTear -> (["c"],["seat";"tear"],"medium",[4;4;0],"02","Upholstery",[
        ("delta",JInt 1); ("witness",JStr "worker@example.invalid")])
    | DoorTear -> (["b";"b-copy"],["door";"tear"],"low",[],"03","Seal",[("delta",JInt 1)])
    | WindowCrack -> (["a"],["window";"crack"],"high",[1;2;0],"04","Glass",[("hours",JInt 1)])
    | SeatHandleTear -> (["d"],["seat";"handle";"tear"],"low",[0;0;0],"01","Handle strap",[
        ("delta",JInt 1); ("witness",JStr "worker@example.invalid")])
    | DoorDoorTear -> (["c"],["door";"sub-door";"tear"],"medium",[4;4;0],"02","Inner door",[
        ("delta",JInt 1); ("witness",JStr "worker@example.invalid")])
    | DoorHingeCrack -> (["b";"b-copy"],["door";"hinge";"crack"],"low",[],"03","Hinge pin",[("delta",JInt 1)])
    | DoorHandleCrack -> (["a"],["door";"handle";"crack"],"high",[1;2;0],"04","Handle glass",[("hours",JInt 1)])
  in JObj [("placings", strings.encode ids); ("path",strings.encode nodes);
           ("severity",JStr s);("point",point.encode location);
           ("entries",JArr [JObj ([("id",JStr ("entry-" ^ minute)); ("note",JStr note);
                           ("createdBy",JStr "worker");("photos",JArr []);
                           ("createdAt",JStr ("2026-01-01T00:" ^ minute ^ ":00.000Z"))] @ attrs)])]
let finding_shape = record_of [
  ("placings",strings.shape);("path",strings.shape);
  ("severity",text.shape);("point",point.shape);("entries",array_of (record_of [
      ("id",text.shape);("note",text.shape);("createdAt",text.shape);
      ("createdBy",text.shape);("photos",photo_values.shape);
      ("delta",integer.shape);("witness",text.shape);("hours",integer.shape)] ["delta";"witness";"hours"]))] []
let common_shape = [("context",C.catalogue.shape);("actor",text.shape);("roleIndex",integer.shape);
  ("members",strings.shape);("opening",record_of [("id",text.shape);("createdAt",text.shape);
    ("createdBy",text.shape);("delta",integer.shape);("witness",text.shape)] [])]
let common (context:C.context) (actor:string) (members:list string) =
  [("context",C.catalogue.encode context);("actor",JStr actor);("roleIndex",JInt 0);
   ("members",strings.encode members);("opening",JObj [("id",JStr "opening");
    ("createdAt",JStr "2026-01-01T00:00:00.000Z");("createdBy",JStr "worker");("delta",JInt 0);
    ("witness",JStr "worker@example.invalid")])]
let name_shape = record_of [("key",text.shape);("label",text.shape)] []
let named_entry (k l:string) = JObj [("key",JStr k);("label",JStr l)]
let depth_kinds = function
  | TwoLevel -> ["Component";"Defect"]
  | ThreeLevel -> ["Component";"Subcomponent";"Defect"]
let depth_names = function
  | TwoLevel -> [("door","Door");("seat","Seat");("window","Window");("crack","Crack");("tear","Tear")]
  | ThreeLevel -> [("door","Door");("seat","Seat");("handle","Handle");("hinge","Hinge");
                   ("sub-door","Door");("crack","Crack");("tear","Tear")]
let depth_findings (q:query) = match q.depth with
  | TwoLevel -> [SeatTear;DoorCrack] @ (if q.cleared then [] else [WindowCrack]) @ [DoorTear]
  | ThreeLevel -> [DoorDoorTear;SeatHandleTear] @ (if q.cleared then [] else [DoorHandleCrack]) @ [DoorHingeCrack]
let input : codec query = {
  shape=record_of (common_shape @ [
    ("hierarchyKinds",strings.shape);
    ("hierarchyNames",array_of name_shape);
    ("filters",menu_codec.shape);
    ("findings",array_of finding_shape)]) [];
  encode=(fun q -> JObj (common C.base "worker" ["worker"] @ [
      ("hierarchyKinds",strings.encode (depth_kinds q.depth));
      ("hierarchyNames",arr (fun (k,l) -> named_entry k l) (depth_names q.depth));
      ("filters",menu_codec.encode q.filters);
      ("findings",arr stimulus (depth_findings q))]))
}
let points = vector point
let paths = vector strings
let numbers : codec (list (option int)) = {
  shape=array_of (one_of [integer.shape;JStr "null"]);
  encode=arr (function None -> JNull | Some n -> JInt n)}
let witnesses : codec (list (option string)) = {
  shape=array_of (one_of [text.shape;JStr "null"]);
  encode=arr (function None -> JNull | Some name -> JStr name)}
let output : codec presentation = {
  shape=record_of [
    ("count",integer.shape);
    ("ids",strings.shape);
    ("paths",paths.shape);
    ("quantities",point.shape);
    ("statuses",strings.shape);
    ("severities",strings.shape);
    ("notes",strings.shape);
    ("numbers",numbers.shape);
    ("grids",numbers.shape);
    ("times",strings.shape);
    ("witnesses",witnesses.shape);
    ("pins",strings.shape);
    ("positions",points.shape);
    ("titles",strings.shape);
    ("values",strings.shape);
    ("options",menu_codec.shape);
    ("selections",menu_codec.shape)] [];
  encode=(fun o -> JObj [
    ("count",integer.encode o.count);
    ("ids",strings.encode o.ids);
    ("paths",paths.encode o.paths);
    ("quantities",point.encode o.quantities);
    ("statuses",strings.encode o.statuses);
    ("severities",strings.encode o.severities);
    ("notes",strings.encode o.notes);
    ("numbers",numbers.encode o.numbers);
    ("grids",numbers.encode o.grids);
    ("times",strings.encode o.times);
    ("witnesses",witnesses.encode o.witnesses);
    ("pins",strings.encode o.pins);
    ("positions",points.encode o.positions);
    ("titles",strings.encode o.titles);
    ("values",strings.encode o.values);
    ("options",menu_codec.encode o.options);
    ("selections",menu_codec.encode o.selections)])
}
let with_levels (d:hierarchy_depth) (picks:list (string * list string)) : menu =
  let pick k = match L.find (fun (name,_) -> name = k) picks with Some (_,vs) -> vs | None -> [] in
  {(all_for d) with hierarchy=L.map (fun k -> {kind=k; values=pick k}) (kinds_of d)}
let current (f:menu) = {depth=TwoLevel; cleared=false; filters=f}
let cleared (f:menu) = {depth=TwoLevel; cleared=true; filters=f}
let deep (f:menu) = {depth=ThreeLevel; cleared=false; filters=f}
let cases = [
  ("all",current all);
  ("door",current (with_levels TwoLevel [("component",["Door"])]));
  ("tear",current (with_levels TwoLevel [("defect",["Tear"])]));
  ("two-components",current (with_levels TwoLevel [("component",["Door";"Window"])]));
  ("door-tear",current (with_levels TwoLevel [("component",["Door"]);("defect",["Tear"])]));
  ("crossed",current (with_levels TwoLevel [("component",["Window"]);("defect",["Tear"])]));
  ("low",current {all with severity=["low"]});
  ("medium-or-high",current {all with severity=["medium";"high"]});
  ("boundary",current {all with grid=["6"]});
  ("bottom-right",current {all with grid=["8"]});
  ("all-placed",current {all with grid=["1";"6";"8"]});
  ("saved",current {all with status=["Saved"]});
  ("completed",current {all with status=["Completed"]});
  ("pending",current {all with status=["Pending Sync"]});
  ("intersection",current {(with_levels TwoLevel [("component",["Seat";"Door"]);("defect",["Tear"])])
                           with severity=["medium"]; grid=["6";"8"]; status=["Completed"]});
  ("last-saved-cleared",cleared {all with status=["Saved"]});
  ("retained-window",cleared (with_levels TwoLevel [("component",["Window"])]));
  ("retained-grid",cleared {all with grid=["6"]});
  ("retained-high",cleared {all with severity=["high"]; status=["Saved"]});
  ("retained-subset",cleared (with_levels TwoLevel [("component",["Window";"Seat"])]));
  ("deep-all",deep (all_for ThreeLevel));
  ("deep-middle-handle",deep (with_levels ThreeLevel [("subcomponent",["Handle"])]));
  ("deep-middle-hinge",deep (with_levels ThreeLevel [("subcomponent",["Hinge"])]));
  ("deep-middle-shared-label",deep (with_levels ThreeLevel [("subcomponent",["Door"])]));
  ("deep-component-and-middle",deep (with_levels ThreeLevel [("component",["Door"]);("subcomponent",["Handle"])]))
]
let finite : specification query presentation = {
  title="surface"; extent="Findings after filter choices over two- and three-level configured hierarchies and after clearing the last private finding";
  input=input;output=output; valid=permits; answer=render; unique=unique; fixtures=cases;
  controls=[
    ("all four groups newest first",(render (current all)).ids = ["a";"b";"c";"d"]);
    ("explicit grids omit the unplaced pair",
      (render (current {all with grid=["1";"6";"8"]})).ids = ["a";"c";"d"]);
    ("options survive an empty list",
      (let unshown = render (current (with_levels TwoLevel [("component",["Seat"]);("defect",["Crack"])])) in
      unshown.ids = [] && lookup_level "component" unshown.options.hierarchy = ["Window";"Door";"Seat"] &&
      unshown.pins = ["a";"c";"d"]));
    ("expired status differs from retained component",
      (render (cleared {all with status=["Saved"]})).ids = ["b";"c";"d"] &&
      (render (cleared (with_levels TwoLevel [("component",["Window"])]))).ids = []);
    ("filtering does not select by a different path",
      (render (current (with_levels TwoLevel [("component",["Door"]);("defect",["Tear"])]))).ids = ["b"]);
    ("middle kind distinguishes subcomponent selections and shared labels",
      (render (deep (with_levels ThreeLevel [("subcomponent",["Handle"])]))).ids = ["a";"d"] &&
      (render (deep (with_levels ThreeLevel [("subcomponent",["Hinge"])]))).ids = ["b"] &&
      (render (deep (with_levels ThreeLevel [("subcomponent",["Door"])]))).ids = ["c"])
  ]
}

let boundary (q:query) = L.mem WindowCrack (shown q) || L.mem DoorHandleCrack (shown q)
let unplaced (q:query) = L.mem DoorTear (shown q) || L.mem DoorHingeCrack (shown q)
let hierarchy (q:query) = L.existsb (fun (g:level_filter) -> g.values <> []) q.filters.hierarchy
let whole (q:query) = not (hierarchy q) && q.filters.severity = [] && q.filters.grid = [] && q.filters.status = []
let crossed (q:query) = hierarchy q && (q.filters.grid <> [] || q.filters.status <> [] || q.filters.severity <> [])
let multiple (q:query) = L.length (shown q) > 1
let rec level_filters_equal (xs ys:list level_filter) : Lemma
    (requires (L.map (fun (g:level_filter) -> g.kind) xs == L.map (fun (g:level_filter) -> g.kind) ys /\
               L.map (fun (g:level_filter) -> g.values) xs == L.map (fun (g:level_filter) -> g.values) ys))
    (ensures (xs == ys)) (decreases xs) =
  match xs, ys with
  | [], [] -> ()
  | _::tx, _::ty -> level_filters_equal tx ty
module T = FStar.Tactics
let surface_laws : list (clause query presentation) = [
  {requirement=Ears.r_4_5_4;enabled=(fun q -> boundary q);
    holds=(fun q o -> o.grids = (L.map grid_number (shown q)));
    violate=(fun _ o -> {o with grids=None::o.grids})};
  {requirement=Ears.r_4_5_5;enabled=(fun q -> not (boundary q || unplaced q));
    holds=(fun q o -> o.grids = (L.map grid_number (shown q)));
    violate=(fun _ o -> {o with grids=None::o.grids})};
  {requirement=Ears.r_4_5_6;enabled=(fun q -> unplaced q && not (boundary q));
    holds=(fun q o -> o.grids = (L.map grid_number (shown q)));
    violate=(fun _ o -> {o with grids=None::o.grids})};
  {requirement=Ears.r_4_5_12;enabled=(fun q -> true);
    holds=(fun q o -> o.titles = (L.map joined (map_pins q)) &&
      o.values = (L.map status_of (map_pins q)));
    violate=(fun _ o -> {o with titles="extra"::o.titles})};
  {requirement=Ears.r_4_6_1;enabled=(fun q -> true);
    holds=(fun q o -> o.count = (L.length (newest q)));
    violate=(fun _ o -> {o with count=o.count+1})};
  {requirement=Ears.r_4_6_4;enabled=(fun q -> true);
    holds=(fun q o -> o.numbers = (L.map number (shown q)));
    violate=(fun _ o -> {o with numbers=None::o.numbers})};
  {requirement=Ears.r_4_6_6;enabled=(fun q -> true);
    holds=(fun q o -> o.paths = (L.map path_of (shown q)));
    violate=(fun _ o -> {o with paths=[]::o.paths})};
  {requirement=Ears.r_4_6_7;enabled=(fun q -> true);
    holds=(fun q o -> o.quantities = (L.map quantity (shown q)));
    violate=(fun _ o -> {o with quantities=0::o.quantities})};
  {requirement=Ears.r_4_6_8;enabled=(fun q -> true);
    holds=(fun q o -> o.statuses = (L.map status_of (shown q)));
    violate=(fun _ o -> {o with statuses="unknown"::o.statuses})};
  {requirement=Ears.r_4_6_9;enabled=(fun q -> true);
    holds=(fun q o -> o.severities = (L.map severity (shown q)));
    violate=(fun _ o -> {o with severities="unknown"::o.severities})};
  {requirement=Ears.r_4_6_10;enabled=(fun q -> true);
    holds=(fun q o -> o.notes = (L.map note (shown q)));
    violate=(fun _ o -> {o with notes="extra"::o.notes})};
  {requirement=Ears.r_4_6_15;enabled=(fun q -> true);
    holds=(fun q o -> o.times = (L.map entered (shown q)) &&
      o.witnesses = (L.map witness (shown q)));
    violate=(fun _ o -> {o with times="extra"::o.times})};
  {requirement=Ears.r_4_7_2;enabled=(fun q -> true);
    holds=(fun q o -> o.options.status = (choices q).status &&
      o.options.severity = (choices q).severity);
    violate=(fun _ o -> {o with options={o.options with status="extra"::o.options.status}})};
  {requirement=Ears.r_4_7_5;enabled=(fun q -> true);
    holds=(fun q o -> o.selections.status = (restriction q).status);
    violate=(fun _ o -> {o with selections={o.selections with status="extra"::o.selections.status}})};
  {requirement=Ears.r_4_7_6;enabled=(fun q -> true);
    holds=(fun q o -> L.map (fun (g:level_filter) -> g.kind) o.options.hierarchy = L.map (fun (g:level_filter) -> g.kind) (choices q).hierarchy);
    violate=(fun _ o -> {o with options={o.options with hierarchy=
      L.map (fun (g:level_filter) -> {kind=g.kind ^ "!"; values=g.values}) o.options.hierarchy}})};
  {requirement=Ears.r_4_7_7;enabled=(fun q -> true);
    holds=(fun q o -> L.map (fun (g:level_filter) -> g.values) o.options.hierarchy = L.map (fun (g:level_filter) -> g.values) (choices q).hierarchy);
    violate=(fun _ o -> {o with options={o.options with hierarchy=
      L.map (fun (g:level_filter) -> {kind=g.kind; values="extra"::g.values}) o.options.hierarchy}})};
  {requirement=Ears.r_4_7_8;enabled=(fun q -> true);
    holds=(fun q o -> o.selections.hierarchy = (restriction q).hierarchy);
    violate=(fun _ o -> {o with selections={o.selections with hierarchy=
      {kind="extra"; values=[]}::o.selections.hierarchy}})};
  {requirement=Ears.r_4_7_10;enabled=(fun q -> true);
    holds=(fun q o -> o.options.grid = (choices q).grid);
    violate=(fun _ o -> {o with options={o.options with grid="extra"::o.options.grid}})};
  {requirement=Ears.r_4_7_11;enabled=(fun q -> true);
    holds=(fun q o -> o.selections.severity = (restriction q).severity &&
      o.selections.grid = (restriction q).grid);
    violate=(fun _ o -> {o with selections={o.selections with severity="extra"::o.selections.severity}})};
  {requirement=Ears.r_4_6_2;enabled=(fun q -> unplaced q && not (multiple q));
    holds=(fun q o -> o.ids = (L.map identity (shown q)));
    violate=(fun _ o -> {o with ids="extra"::o.ids})};
  {requirement=Ears.r_4_6_5;enabled=(fun q -> whole q && (multiple q || not (unplaced q)));
    holds=(fun q o -> o.ids = (L.map identity (shown q)));
    violate=(fun _ o -> {o with ids=L.rev o.ids})};
  {requirement=Ears.r_4_7_16;enabled=(fun q -> not (whole q) && unplaced q && multiple q);
    holds=(fun q o -> o.ids = (L.map identity (shown q)));
    violate=(fun _ o -> {o with ids="extra"::o.ids})};
  {requirement=Ears.r_4_7_17;enabled=(fun q -> not (whole q || crossed q || unplaced q));
    holds=(fun q o -> o.ids = (L.map identity (shown q)));
    violate=(fun _ o -> {o with ids="extra"::o.ids})};
  {requirement=Ears.r_4_7_18;enabled=(fun q -> not (whole q || unplaced q) && crossed q);
    holds=(fun q o -> o.ids = (L.map identity (shown q)));
    violate=(fun _ o -> {o with ids="extra"::o.ids})};
  {requirement=Ears.r_4_7_20;enabled=(fun q -> true);
    holds=(fun q o -> o.pins = (L.map identity (map_pins q)) &&
      o.positions = (L.map location (map_pins q)));
    violate=(fun _ o -> {o with pins="extra"::o.pins})}]
let complete_surface (q:query) (o:presentation)
  : Lemma (requires (clauses_hold surface_laws q o)) (ensures (permits q o)) =
  expand_tests surface_laws q o;
  assert (each_test surface_laws q o ==>
    (L.map (fun (g:level_filter) -> g.kind) o.options.hierarchy == L.map (fun (g:level_filter) -> g.kind) (choices q).hierarchy /\
     L.map (fun (g:level_filter) -> g.values) o.options.hierarchy == L.map (fun (g:level_filter) -> g.values) (choices q).hierarchy)) by
    (T.norm [iota;zeta;delta_only [`%surface_laws;`%each_test;`%enabled_test]];T.smt ());
  level_filters_equal o.options.hierarchy (choices q).hierarchy;
  assert ((each_test surface_laws q o /\ o.options.hierarchy == (choices q).hierarchy) ==> permits q o) by
    (T.norm [iota;zeta;delta_only [`%surface_laws;`%each_test;`%enabled_test;`%permits;`%whole]];T.smt ())
let consistent_surface (q:query)
  : Lemma (ensures (clauses_hold surface_laws q (render q))) =
  expand_tests surface_laws q (render q);
  assert (each_test surface_laws q (render q)) by
    (T.norm [iota;zeta;delta_only [`%surface_laws;`%each_test;`%enabled_test;`%render;`%whole]];T.smt ())

open History
let timestamp (t:nat) = "2026-01-01T00:" ^ (if t < 10 then "0" else "") ^
   string_of_int t ^ ":00.000Z"
let row_entry (r:contribution) = JObj ([
    ("id",JStr r.identity);("note",JStr r.note);("createdBy",JStr r.author);
    ("createdAt",JStr (timestamp r.minute));("photos",photo_values.encode r.images)] @
    (match r.delta with Some d -> [("delta",JInt d)] | None -> []) @
    (match r.witness with Some w -> [("witness",JStr w)] | None -> []) @
    (match r.hours with Some t -> [("hours",JInt t)] | None -> []))
let history_input : codec visit = {
  shape=record_of (common_shape @ [("item",finding_shape);("filters",menu_codec.shape)]) [];
  encode=(fun q -> JObj (common q.context q.actor ["worker";"peer"] @
    [("item",JObj [("placings",strings.encode ["door-item"]); ("path",strings.encode ["door";"crack"]);
       ("severity",JStr "low");("point",point.encode [0;0;0]);
       ("entries",arr row_entry q.entries)]);("filters",menu_codec.encode all)]))
}
let minutes : codec (list nat) = {shape=array_of text.shape;encode=arr (fun n -> JStr (timestamp n))}
let history_output : codec display = {
  shape=record_of [
    ("status",text.shape);
    ("preview",text.shape);
    ("draft",point.shape);
    ("editable",strings.shape);
    ("submitted",strings.shape);
    ("remaining",integer.shape);
    ("cap",integer.shape);
    ("add_photo",boolean.shape);
    ("targets",strings.shape);
    ("reports",strings.shape);
    ("minutes",minutes.shape);
    ("phases",strings.shape);
    ("authors",witnesses.shape);
    ("notes",strings.shape);
    ("photos",points.shape);
    ("views",strings.shape);
    ("lineages",paths.shape);
    ("locations",strings.shape);
    ("severities",paths.shape)] [];
  encode=(fun o -> JObj [
    ("status",text.encode o.status);
    ("preview",text.encode o.preview);
    ("draft",point.encode o.draft);
    ("editable",strings.encode o.editable);
    ("submitted",strings.encode o.submitted);
    ("remaining",integer.encode o.remaining);
    ("cap",integer.encode o.cap);
    ("add_photo",boolean.encode o.add_photo);
    ("targets",strings.encode o.targets);
    ("reports",strings.encode o.reports);
    ("minutes",minutes.encode o.minutes);
    ("phases",strings.encode o.phases);
    ("authors",witnesses.encode o.authors);
    ("notes",strings.encode o.notes);
    ("photos",points.encode o.photos);
    ("views",strings.encode o.views);
    ("lineages",paths.encode o.lineages);
    ("locations",strings.encode o.locations);
    ("severities",paths.encode o.severities)])
}
let initial : contribution = {
  identity="initial";author="worker";minute=1;note="Latch";images=[21];
  delta=Some 1;witness=Some "worker@example.invalid";hours=None}
let private_copy : contribution = {
  identity="addition";author="peer";minute=5;note="Also cracked\nunderneath";images=[51;52;53];
  delta=None;witness=None;hours=Some 1}
let awaiting = {private_copy with delta=Some 0}
let credited = {awaiting with witness=Some "peer@example.invalid"}
let received = {context=C.base;actor="peer";entries=[initial]}
let local = {received with entries=[initial;private_copy]}
let submitted = {received with entries=[initial;awaiting]}
let shared = {received with entries=[initial;credited]}
let colleague = {shared with actor="worker"}
let history : specification visit display = {
  title="history";extent="Contributions, credit, submission, discussion, delivery order and actor-specific allowance";
  input=history_input;output=history_output;valid=depicts;answer=show;unique=History.unique;
  fixtures=[
    ("before-second-contribution",received);("private-addition",local);
    ("pending-addition",submitted);("both-witnessed-first-worker",colleague);
    ("both-witnessed-second-worker",shared);
    ("delivered-newest-first",{shared with entries=L.rev shared.entries});
    ("three-contributions",{colleague with context={C.base with cap=5;policy=C.extended};
       entries=[initial;{credited with identity="third";minute=8;author="worker";
         witness=Some "worker@example.invalid";images=[88;89];note="Secure now"};credited]});
    ("alternate-view",{colleague with context={C.base with selected="secondary"}})
  ];
  controls=[
    ("private addition leaves the first card alone",
      (show local).reports = ["initial"] && (show local).editable = ["addition"]);
    ("completion moves evidence to a pending card",
      (show submitted).reports = ["addition";"initial"] && (show submitted).editable = []);
    ("same reports with different allowances",
      (show colleague).reports = (show shared).reports &&
      (show colleague).remaining = 2 && not (show shared).add_photo)
  ]
}
let history_laws : list (clause visit display) = [
  {requirement=Ears.r_4_6_10;enabled=(fun q -> true);
    holds=(fun q o -> o.preview = (latest q));
    violate=(fun _ o -> {o with preview=o.preview ^ "!"})};
  {requirement=Ears.r_5_1_2;enabled=(fun q -> true);
    holds=(fun q o -> o.draft = (images (drafts q)));
    violate=(fun _ o -> {o with draft=1::o.draft})};
  {requirement=Ears.r_5_1_3;enabled=(fun q -> true);
    holds=(fun q o -> o.editable = (identities (drafts q)));
    violate=(fun _ o -> {o with editable="extra"::o.editable})};
  {requirement=Ears.r_5_5_2;enabled=(fun q -> true);
    holds=(fun q o -> o.remaining = (q.context.cap - spent q));
    violate=(fun _ o -> {o with remaining=o.remaining+1})};
  {requirement=Ears.r_5_5_7;enabled=(fun q -> true);
    holds=(fun q o -> o.cap = (q.context.cap));
    violate=(fun _ o -> {o with cap=o.cap+1})};
  {requirement=Ears.r_5_5_8;enabled=(fun q -> true);
    holds=(fun q o -> o.add_photo = (spent q < q.context.cap));
    violate=(fun _ o -> {o with add_photo=not o.add_photo})};
  {requirement=Ears.r_5_7_1;enabled=(fun q -> true);
    holds=(fun q o -> o.submitted=identities (entries q) &&
      (saved q || due q || (o.status=status_of q && o.targets=identities (visible q))));
    violate=(fun _ o -> {o with submitted="extra"::o.submitted})};
  {requirement=Ears.r_5_7_2;enabled=(fun q -> due q && not (saved q));
    holds=(fun q o -> o.status=status_of q && o.targets=identities (visible q));
    violate=(fun _ o -> {o with targets=[]})};
  {requirement=Ears.r_5_7_3;enabled=saved;
    holds=(fun q o -> o.status=status_of q && o.targets=identities (visible q));
    violate=(fun q o -> {o with targets=identities (drafts q) @ o.targets})};
  {requirement=Ears.r_5_7_4;enabled=(fun q -> true);
    holds=(fun q o -> o.minutes=L.map (fun r -> r.minute) (visible q));
    violate=(fun _ o -> {o with minutes=(if L.length o.minutes > 1 then L.rev o.minutes else [])})};
  {requirement=Ears.r_5_7_5;enabled=(fun q -> true);
    holds=(fun q o -> o.reports=identities (visible q));
    violate=(fun _ o -> {o with reports="extra"::o.reports})};
  {requirement=Ears.r_5_7_6;enabled=(fun q -> true);
    holds=(fun q o -> o.phases = (L.map (fun _ -> label q) (visible q)) &&
      o.authors = (L.map (fun r -> r.witness) (visible q)));
    violate=(fun _ o -> {o with phases="extra"::o.phases})};
  {requirement=Ears.r_5_7_7;enabled=(fun q -> true);
    holds=(fun q o -> o.notes = (L.map (fun r -> r.note) (visible q)) &&
      o.photos = (L.map (fun r -> r.images) (visible q)));
    violate=(fun _ o -> {o with notes="extra"::o.notes})};
  {requirement=Ears.r_5_7_8;enabled=(fun q -> true);
    holds=(fun q o -> o.views = (L.map (fun _ -> q.context.selected) (visible q)) &&
      o.lineages = (L.map (fun _ -> ["Door";"Crack"]) (visible q)));
    violate=(fun _ o -> {o with views="extra"::o.views})};
  {requirement=Ears.r_5_7_9;enabled=(fun q -> true);
    holds=(fun q o -> o.locations = (L.map (fun _ -> "Grid 1") (visible q)));
    violate=(fun _ o -> {o with locations="extra"::o.locations})};
  {requirement=Ears.r_5_7_10;enabled=(fun q -> true);
    holds=(fun q o -> o.severities = (L.map (fun _ -> if C.enabled q.context then ["Low"] else []) (visible q)));
    violate=(fun _ o -> {o with severities=[]::o.severities})}]
let complete_history (q:visit) (o:display)
  : Lemma (requires (clauses_hold history_laws q o)) (ensures (depicts q o)) =
  expand_tests history_laws q o;
  assert (each_test history_laws q o ==> depicts q o) by
    (T.norm [iota;zeta;delta_only [`%history_laws;`%each_test;`%enabled_test;`%depicts;`%due]];T.smt ())
let consistent_history (q:visit)
  : Lemma (ensures (clauses_hold history_laws q (show q))) =
  expand_tests history_laws q (show q);
  assert (each_test history_laws q (show q)) by
    (T.norm [iota;zeta;delta_only [`%history_laws;`%each_test;`%enabled_test;`%show;`%due]];T.smt ())
let operations = [Neighbour.operation;distinguish finite surface_laws complete_surface consistent_surface;distinguish history history_laws complete_history consistent_history]
