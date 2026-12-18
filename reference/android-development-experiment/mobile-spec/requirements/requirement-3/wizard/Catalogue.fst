module Catalogue
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* A scoped catalogue with an ordered chain of kinds, branching term
   membership and independent per-dimension entry restrictions. *)
type dim = {name:string; values:list string; permitted:option (list string)}
type term = {key:string; semantic:option string; nominal:option string; children:list string}
type level = {kind:string; terms:list term}
type publication = {release:string; dimensions:list dim; levels:list level}
type action = | Pick : nat -> action | Back : nat -> action
            | Publish : publication -> action | Refresh | Restart
type trial = { pin:Policy.pinned; online:bool; completed:bool; initial:publication; events:list action }

type choice = {id:string; value:string; links:list string}
type selection = {chosen:choice; automatic:bool}
type state = {latest:publication; active:publication; picks:list selection}
type request = { identities:list int; vehicle:string; cut:string; path:list string;
                 fork_path:list string; fork_views:list string;
                 labels:list string; view:list string; published:string; existing:bool }
type frame = { stages:list string; current:string; selected:list string; selection_ids:list string;
               automatic_flags:list bool; options:list string; roots:list string;
               completed_count:int; target:option request }
type observation = {previous:list frame; last:frame}

let rec at (#a:Type0) (xs:list a) (i:nat) : Tot (option a) (decreases xs) =
  match xs with [] -> None | h::t -> if i=0 then Some h else at t (i-1)
let rec take_first (#a:Type0) (xs:list a) (n:nat) : Tot (list a) (decreases xs) =
  match xs with [] -> [] | h::t -> if n=0 then [] else h::take_first t (n-1)
let rec drop_first (#a:Type0) (xs:list a) (n:nat) : Tot (list a) (decreases xs) =
  match xs with [] -> [] | _::t -> if n=0 then xs else drop_first t (n-1)
let final (#a:Type0) (xs:list a) = at (L.rev xs) 0
let label (term:term) = match term.semantic,term.nominal with
  | Some s,_ -> s | None,Some n -> n | None,None -> term.key
let view (d:dim) = match d.permitted with
  | None -> d.values | Some allowed -> L.filter (fun v -> L.mem v allowed) d.values
let step_names (p:publication) =
  L.map (fun d -> d.name) p.dimensions @ L.map (fun l -> l.kind) p.levels
let depth (s:state) = L.length s.picks
let done_selecting (s:state) = depth s = L.length (step_names s.active)
let rec cab (ds:list dim) (ps:list selection) : Tot bool (decreases ds) =
  match ds,ps with
  | d::dt,p::pt -> (d.name="Area" && (p.chosen.id="Interior - Cab" || p.chosen.id="Exterior - Cab Front")) || cab dt pt
  | _,_ -> false
let ends (#a:Type0) (xs:list a) = match xs with
  | [] -> [] | h::t -> (match final t with None -> [h] | Some v -> [h;v])
let is_dimension (s:state) = depth s < L.length s.active.dimensions
let next_level (s:state) =
  if is_dimension s then None else at s.active.levels (depth s - L.length s.active.dimensions)
let cab_limit (s:state) = match next_level s with
  | Some l -> l.kind="Vehicle" && cab s.active.dimensions s.picks
  | None -> false

let offered (s:state) : list choice =
  match at s.active.dimensions (depth s),next_level s with
  | Some d,_ -> L.map (fun v -> {id=v;value=v;links=[]}) (view d)
  | _,Some level ->
    let permitted = match final (drop_first s.picks (L.length s.active.dimensions)) with
      | None -> level.terms
      | Some parent -> L.concatMap (fun id ->
          L.filter (fun t -> t.key=id) level.terms) parent.chosen.links in
    L.map (fun term -> {id=term.key;value=label term;links=term.children})
      (if cab_limit s then ends permitted else permitted)
  | _,_ -> []

let rec advance (s:state) (fuel:nat) : Tot state (decreases fuel) =
  if fuel=0 || depth s + 1 >= L.length (step_names s.active) then s else
  match offered s with
  | [only] -> advance {s with picks=s.picks @ [{chosen=only;automatic=true}]} (fuel-1)
  | _ -> s
let automatic (s:state) = advance s (L.length (step_names s.active))
let begin_path (p:publication) = automatic {latest=p;active=p;picks=[]}

(* A published replacement is available to the next fresh start only.
   Backtracking displays the chosen stage, even if its option is unique. *)
let step (s:state) (e:action) =
  match e with
  | Publish p -> {s with latest=p}
  | Restart -> begin_path s.latest
  | Refresh -> automatic s
  | Back n -> {s with picks=take_first s.picks n}
  | Pick i ->
    let ready = automatic s in
    match at (offered ready) i with
    | None -> ready
    | Some chosen -> automatic {ready with picks=ready.picks @ [{chosen;automatic=false}]}

let selected (s:state) = L.map (fun p -> p.chosen.value) s.picks
let selection_ids (s:state) = L.map (fun p -> p.chosen.id) s.picks
let targets (s:state) : option request =
  let n = L.length s.active.dimensions in
  let entities = drop_first s.picks n in
  match final entities with
  | Some item -> if not (done_selecting s) then None else
    let ids = L.map (fun p -> p.chosen.id) entities in
    let views = take_first (selected s) n in
    Some {identities=[0;0];vehicle=item.chosen.id;cut=item.chosen.id;
      path=ids;fork_path=ids;fork_views=views;labels=L.map (fun p -> p.chosen.value) entities;
      view=views;existing=false;published=s.active.release}
  | _ -> None
let current (s:state) =
  match at (step_names s.active) (depth s) with
  | Some stage -> stage
  | None -> (match final (step_names s.active) with Some stage -> stage | None -> "")
let roots_of (p:publication) = match p.levels with [] -> [] | l::_ -> L.map label l.terms
let options_of (s:state) = L.map (fun c -> c.value) (offered s)
let automatic_of (s:state) = L.map (fun p -> p.automatic) s.picks
let frame_of (s:state) = {
  stages=step_names s.active;current=current s;selected=selected s;selection_ids=selection_ids s;
  automatic_flags=automatic_of s;options=options_of s;roots=roots_of s.active;
  completed_count=depth s;target=targets s
}
let rec play (s:state) (events:list action) : Tot (list frame * state) (decreases events) =
  match events with
  | [] -> ([],s)
  | e::es -> let prior,ending = play (step s e) es in
    ((if Publish? e then prior else frame_of s::prior),ending)
let run (t:trial) = play (begin_path t.initial) t.events
let ending (t:trial) = snd (run t)

let valid (t:trial) (o:observation) =
  let s = ending t in
  o.previous = fst (run t) && o.last.stages = step_names s.active && o.last.current = current s &&
  o.last.selected = selected s && o.last.selection_ids = selection_ids s &&
  o.last.automatic_flags = automatic_of s &&
  o.last.options = options_of s && o.last.roots = roots_of s.active &&
  o.last.completed_count = depth s && o.last.target = targets s

let answer (t:trial) : o:observation{valid t o} =
  let prior,s = run t in {previous=prior;last=frame_of s}
let unique (t:trial) (a b:observation) :
  Lemma (requires valid t a /\ valid t b) (ensures a == b) = ()

let nullable s = one_of [s;JStr "null"]
let maybe (#a:Type0) (encode:a -> Tot json) (x:option a) = match x with None -> JNull | Some v -> encode v
let dim_codec : codec dim = {
  shape=record_of [("name",text.shape);("values",array_of text.shape);("permitted",nullable (array_of text.shape))] [];
  encode=(fun d -> JObj [("name",JStr d.name);("values",arr JStr d.values);("permitted",maybe (arr JStr) d.permitted)])
}
let term_codec : codec term = {
  shape=record_of [("key",text.shape);("semantic",nullable text.shape);("nominal",nullable text.shape);
    ("children",array_of text.shape)] [];
  encode=(fun r -> JObj [("key",JStr r.key);("semantic",maybe JStr r.semantic);
    ("nominal",maybe JStr r.nominal);("children",arr JStr r.children)])
}
let level_codec : codec level = {
  shape=record_of [("kind",text.shape);("terms",array_of term_codec.shape)] [];
  encode=(fun l -> JObj [("kind",JStr l.kind);("terms",arr term_codec.encode l.terms)])
}
let catalogue : codec publication = {
  shape=record_of [("release",text.shape);("dimensions",array_of dim_codec.shape);("levels",array_of level_codec.shape)] [];
  encode=(fun p -> JObj [("release",JStr p.release);("dimensions",arr dim_codec.encode p.dimensions);
    ("levels",arr level_codec.encode p.levels)])
}
let event : codec action = {
  shape=one_of [record_of [("pick",integer.shape)] [];record_of [("back",integer.shape)] [];
    record_of [("publish",catalogue.shape)] [];literal (JStr "refresh");literal (JStr "restart")];
  encode=(function Pick i -> JObj [("pick",JInt i)] | Back i -> JObj [("back",JInt i)]
    | Publish p -> JObj [("publish",catalogue.encode p)] | Refresh -> JStr "refresh" | Restart -> JStr "restart")
}
let input : codec trial = {
  shape=record_of [("pin",Pin.policy.shape);("role",integer.shape);("online",boolean.shape);
    ("completed",boolean.shape);("initial",catalogue.shape);("events",array_of event.shape)] [];
  encode=(fun t -> JObj [("pin",Pin.policy.encode t.pin);("role",JInt 0);("online",JBool t.online);
    ("completed",JBool t.completed);("initial",catalogue.encode t.initial);("events",arr event.encode t.events)])
}
let destination : codec request = {
  shape=record_of [("identities",array_of integer.shape);("vehicle",text.shape);("cut",text.shape);
    ("path",array_of text.shape);("forkPath",array_of text.shape);("forkViews",array_of text.shape);
    ("labels",array_of text.shape);("view",array_of text.shape);
    ("published",text.shape);("existing",boolean.shape)] [];
  encode=(fun d -> JObj [("identities",arr JInt d.identities);("vehicle",JStr d.vehicle);
    ("cut",JStr d.cut);("path",arr JStr d.path);("forkPath",arr JStr d.fork_path);
    ("forkViews",arr JStr d.fork_views);("labels",arr JStr d.labels);("view",arr JStr d.view);
    ("published",JStr d.published);("existing",JBool d.existing)])
}
let screen : codec frame = {
  shape=record_of [("stages",array_of text.shape);("current",text.shape);("selected",array_of text.shape);
    ("selectionIds",array_of text.shape);("automatic",array_of boolean.shape);("options",array_of text.shape);
    ("roots",array_of text.shape);("completed",integer.shape);("target",nullable destination.shape)] [];
  encode=(fun r -> JObj [("stages",arr JStr r.stages);("current",JStr r.current);
    ("selected",arr JStr r.selected);("selectionIds",arr JStr r.selection_ids);
    ("automatic",arr JBool r.automatic_flags);
    ("options",arr JStr r.options);("roots",arr JStr r.roots);("completed",JInt r.completed_count);
    ("target",maybe destination.encode r.target)])
}
let output : codec observation = {
  shape=record_of [("previous",array_of screen.shape);("last",screen.shape)] [];
  encode=(fun o -> JObj [("previous",arr screen.encode o.previous);("last",screen.encode o.last)])
}

let member key semantic nominal children : term = {key;semantic;nominal;children}
let all_areas = ["Interior - Main";"Interior - Cab";"Exterior - Cab Front"]
let areas : dim = {name="Area";values=all_areas @ ["excluded"];permitted=Some (L.rev all_areas)}
let routine : dim = {name="Regime";values=["Routine"];permitted=None}
let fleet first_label = {kind="Vehicle";terms=[
  member "car-a" (Some "Coach") (Some "car-a") [];member "car-b" None (Some "Middle") [];
  member "car-c" (Some first_label) (Some "car-c") []]}
let base first_label root_label release = {
  release;dimensions=[routine;areas];levels=[
    {kind="Class";terms=[member "class" (Some root_label) (Some "class") ["unit"]]};
    {kind="Unit";terms=[member "unit" (Some "Set A") (Some "unit") ["car-c";"car-b";"car-a"]]};
    fleet first_label]}
let original = base "Coach" "Group Alpha" "published-blue"
let updated = base "Renamed" "Group Beta" "published-green"
let deep = {release="published-orange";dimensions=[{name="Side";values=["left";"right"];permitted=None};
    {name="Shift";values=["day";"night"];permitted=None}];levels=[
    {kind="Project";terms=[member "root" None None ["north";"south"]]};
    {kind="Section";terms=[member "south" None (Some "South") ["stand-3"];
                           member "north" None (Some "North") ["stand-2";"stand-1"]]};
    {kind="Stand";terms=[member "stand-1" None None ["d"];member "stand-2" None None ["c";"b"];
                          member "stand-3" None None ["a"]]};
    {kind="Asset";terms=L.map (fun id -> member id None None []) ["a";"b";"c";"d"]}]}
let short = {release="published-violet";dimensions=[];levels=[
    {kind="Project";terms=[member "root" None None ["second";"first"]]};
    {kind="Asset";terms=[member "first" None None [];member "second" None None []]}]}
let normal events = {pin=Pins.sample;online=false;completed=false;initial=original;events}
let branches = [("start",[]);("main",[Pick 0]);("cab",[Pick 1]);("front",[Pick 2])]
let openings = [
  ("main-first",[Pick 0;Pick 0]);("main-middle",[Pick 0;Pick 1]);("main-last",[Pick 0;Pick 2]);
  ("cab-first",[Pick 1;Pick 0]);("cab-last",[Pick 1;Pick 1]);
  ("front-first",[Pick 2;Pick 0]);("front-last",[Pick 2;Pick 1])]
let cases =
  L.concatMap (fun (id,events) -> [(id,normal events);(id ^ "-online",{(normal events) with online=true});
    (id ^ "-all",{(normal events) with completed=true});
    (id ^ "-online-all",{(normal events) with online=true;completed=true})]) branches @
  L.map (fun (id,events) -> (id,normal events)) openings @
  [("first-role-reordered",{(normal [Pick 0;Pick 0]) with pin=Pins.reordered});
   ("return-unit",normal [Pick 0;Back 3]);("return-area",normal [Pick 1;Back 1]);
   ("publish",normal [Pick 0;Publish updated;Refresh]);("publish-cab",normal [Pick 1;Publish updated;Refresh]);
   ("finish-old",normal [Pick 0;Publish updated;Refresh;Pick 0]);
   ("finish-new",normal [Pick 0;Publish updated;Restart;Pick 0;Pick 0]);
   ("two-level-no-views",{(normal [Pick 1]) with initial=short});
   ("four-level-five-choices",{(normal [Pick 1;Pick 0;Pick 0;Pick 0;Pick 1]) with initial=deep;pin=Pins.longer});
   ("four-level-backtrack",{(normal [Pick 1;Pick 0;Pick 0;Back 3;Pick 1;Pick 0]) with initial=deep});
   ("single-final-waits",{(normal [Pick 0;Pick 1;Pick 1]) with initial=deep;pin=Pins.singleton})]

let legal (s:state) (e:action) = match e with
  | Pick i -> i < L.length (offered (automatic s))
  | Back i -> i < depth s
  | _ -> not (done_selecting s)
let rec legal_trace (s:state) (events:list action) : Tot bool (decreases events) =
  match events with [] -> true | e::es -> legal s e && legal_trace (step s e) es
let spec : specification trial observation = {
  title="wizard";extent="Ordered initial-role catalogue histories, publication changes, revision and deliberate checkout";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("every action is available in its preceding state",L.for_all (fun (_,t) -> legal_trace (begin_path t.initial) t.events) cases);
    ("two identical labels remain distinct",options_of (ending (normal [Pick 1]))=["Coach";"Coach"] &&
      targets (ending (normal [Pick 1;Pick 0])) <> targets (ending (normal [Pick 1;Pick 1])));
    ("a fresh start adopts the new publication",roots_of (ending (normal [Publish updated;Restart])).active = ["Group Beta"]);
    ("back to a single choice",options_of (ending (normal [Pick 2;Back 3]))=["Set A"]);
    ("cab excludes middle only",options_of (ending (normal [Pick 0]))=["Coach";"Middle";"Coach"] &&
      options_of (ending (normal [Pick 2]))=["Coach";"Coach"])];
  fixtures=cases
}

let changed (t:trial) = (ending t).active.release <> (ending t).latest.release
let refreshing (t:trial) = final t.events = Some Refresh
let revising (t:trial) = match final t.events with Some (Back _) -> true | _ -> false
let complete_path (t:trial) = Some? (targets (ending t))
let choice_law (r:rule) (guard:trial -> Tot bool) : clause trial observation = {
  requirement=r;enabled=guard;holds=(fun t o -> o.last.options=options_of (ending t));
  violate=(fun _ o -> {o with last={o.last with options="unexpected"::o.last.options}})
}
let selected_law (r:rule) (guard:trial -> Tot bool) : clause trial observation = {
  requirement=r;enabled=guard;holds=(fun t o -> o.last.selected=selected (ending t));
  violate=(fun _ o -> {o with last={o.last with selected="unexpected"::o.last.selected}})
}
let roots_law (r:rule) (guard:trial -> Tot bool) : clause trial observation = {
  requirement=r;enabled=guard;holds=(fun t o -> o.last.roots=roots_of (ending t).active);
  violate=(fun _ o -> {o with last={o.last with roots="unexpected"::o.last.roots}})
}
let with_target (o:observation) (v:option request) = {o with last={o.last with target=v}}
let change_target (o:observation) (f:request -> Tot request) =
  match o.last.target with None -> o | Some r -> with_target o (Some (f r))
let unopened (r:rule) (guard:trial -> Tot bool) : clause trial observation = {
  requirement=r;enabled=(fun t -> not (complete_path t) && guard t);
  holds=(fun _ o -> None? o.last.target);
  violate=(fun _ o -> with_target o (Some {identities=[];vehicle="premature";cut="";path=[];
    fork_path=[];fork_views=[];labels=[];view=[];published="";existing=false}))
}
let laws : list (clause trial observation) = [
  roots_law Ears.r_3_1_1 (fun t -> not (changed t));
  roots_law Ears.r_3_1_6 changed;
  choice_law Ears.r_3_2_1 (fun t -> t.online || t.completed);
  {requirement=Ears.r_3_2_7;enabled=complete_path;
   holds=(fun t o -> match targets (ending t),o.last.target with
     | Some expected,Some actual -> actual.identities=expected.identities && actual.view=expected.view &&
         actual.fork_views=expected.fork_views
     | _,_ -> true);
   violate=(fun _ o -> change_target o (fun r -> {r with identities=[0;1]}))};
  {requirement=Ears.r_3_3_1;enabled=(fun _ -> true);
   holds=(fun t o -> o.last.stages=step_names (ending t).active);
   violate=(fun _ o -> {o with last={o.last with stages="unexpected"::o.last.stages}})};
  choice_law Ears.r_3_3_2 (fun t -> not (t.online || t.completed) && is_dimension (ending t));
  {requirement=Ears.r_3_3_3;enabled=(fun _ -> true);
   holds=(fun t o -> o.last.current=current (ending t) && o.last.completed_count=depth (ending t) &&
     (match targets (ending t),o.last.target with
      | Some expected,Some actual -> actual.fork_path=expected.fork_path
      | _,_ -> true));
   violate=(fun _ o -> {o with last={o.last with completed_count=o.last.completed_count+1}})};
  choice_law Ears.r_3_3_7 (fun t -> not (t.online || t.completed || is_dimension (ending t)) && cab_limit (ending t));
  {requirement=Ears.r_3_3_8;enabled=(fun _ -> true);
   holds=(fun t o -> o.previous=fst (run t) && o.last.selection_ids=selection_ids (ending t));
   violate=(fun _ o -> {o with last={o.last with selection_ids="unexpected"::o.last.selection_ids}})};
  selected_law Ears.r_3_3_10 (fun t -> not (revising t || refreshing t));
  choice_law Ears.r_3_3_11 (fun t -> not (t.online || t.completed || is_dimension (ending t) || cab_limit (ending t)));
  {requirement=Ears.r_3_5_2;enabled=complete_path;
   holds=(fun t o -> match targets (ending t),o.last.target with
     | Some expected,Some actual -> actual.vehicle=expected.vehicle && actual.path=expected.path
     | _,_ -> true);
   violate=(fun _ o -> change_target o (fun r -> {r with path="other"::r.path}))};
  {requirement=Ears.r_3_5_4;enabled=(fun _ -> true);
   holds=(fun t o -> o.last.automatic_flags=automatic_of (ending t));
   violate=(fun _ o -> {o with last={o.last with automatic_flags=false::o.last.automatic_flags}})};
  selected_law Ears.r_3_5_10 revising;
  selected_law Ears.r_3_5_12 (fun t -> refreshing t && not (revising t));
  unopened Ears.r_3_9_1 (fun t -> not (refreshing t));
  {requirement=Ears.r_3_9_2;enabled=complete_path;
   holds=(fun t o -> match targets (ending t),o.last.target with
     | Some expected,Some actual -> actual.existing=expected.existing && actual.cut=expected.cut &&
         actual.labels=expected.labels && actual.published=expected.published
     | _,_ -> false);
   violate=(fun _ o -> with_target o None)};
  unopened Ears.r_3_9_7 refreshing
]

module T = FStar.Tactics
let complete (x:trial) (v:observation)
  : Lemma (requires (clauses_hold laws x v)) (ensures (valid x v)) =
  expand_tests laws x v;
  assert (each_test laws x v ==> valid x v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%roots_law;`%choice_law;
      `%selected_law;`%unopened;`%complete_path;`%valid]];
     T.smt ())
let consistent (x:trial) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%roots_law;`%choice_law;
      `%selected_law;`%unopened;`%complete_path;`%answer;`%frame_of]];
     T.smt ())
let operation = distinguish spec laws complete consistent
