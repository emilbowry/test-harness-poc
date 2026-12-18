module Browse
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

type choice = {key:string;label:string}
type step = {name:string;selection:option choice;automatic:bool}
type page = {path:list step;current:nat;project_index:option nat;options:list choice}
type question = {project:bool;initial:page;searches:list string;refresh:option page}
type screen = {
  heading:string; query:string; searchable:bool; guidance:bool;
  choices:list choice; steps:list string; values:list string; back:list bool; position:nat;
  checkout:bool; underlying:list string; eligible:list string
}
let current (x:question) = match x.refresh with None -> x.initial | Some p -> p
let retained (x:question) =
  if (current x).current = x.initial.current then Search.last "" x.searches else ""
let listed (x:question) = (current x).options
let matches (q:string) (c:choice) = Search.matches q c.label
let stage (x:question) =
  let p = current x in
  if p.current < L.length p.path then (L.index p.path p.current).name else "Nothing to select"
(* Project/Subproject is the provisional profile of FORGE-250. A different
   catalogue with an ordinary intermediate dimension keeps that indicator. *)
let rec indexed (n:nat) (xs:list step) : Tot (list (nat * step)) (decreases xs) =
  match xs with [] -> [] | h::rest -> (n,h)::indexed (n+1) rest
let displayed (x:question) =
  let p = current x in
  L.filter (fun (i,s) -> if Some i = p.project_index then x.project else s.name <> "Subproject") (indexed 0 p.path)
let indicators (x:question) = L.map (fun (_,s) -> s.name) (displayed x)
let selected (x:question) = L.map (fun (_,s) -> match s.selection with
  | None -> "" | Some c -> c.label) (displayed x)
let back_actions (x:question) = L.map (fun (_,s) -> s.selection <> None) (displayed x)
let position (x:question) = L.length (L.filter (fun ((i,_):nat * step) -> i < (current x).current) (displayed x))

let eligible (x:question) = L.map (fun (e:choice) -> e.key) (listed x)
let underlying (x:question) = L.concatMap (fun s -> match s.selection with
  | None -> [] | Some c -> [c.key]) (current x).path
let shown_choices (x:question) = L.filter (matches (retained x)) (listed x)
let valid (x:question) (y:screen) =
  y.heading = stage x && y.query = retained x &&
  y.searchable = (listed x <> []) && y.guidance = (listed x = []) &&
  y.choices = shown_choices x && y.underlying = underlying x && y.eligible = eligible x &&
  y.steps = indicators x && y.values = selected x && y.back = back_actions x &&
  y.position = position x && not y.checkout
let answer (x:question) : y:screen{valid x y} =
  {heading=stage x;query=retained x;searchable=listed x <> [];guidance=listed x = [];
   choices=shown_choices x;underlying=underlying x;eligible=eligible x;steps=indicators x;values=selected x;
   back=back_actions x;position=position x;checkout=false}
let unique (x:question) (y z:screen) :
  Lemma (requires valid x y /\ valid x z) (ensures y == z) = ()

let item : codec choice = {
  shape=record_of [("key",text.shape);("label",text.shape)] [];
  encode=(fun c -> JObj [("key",JStr c.key);("label",JStr c.label)])
}
let opt (s:json) = one_of [s;JStr "null"]
let coordinate : codec step = {
  shape=record_of [("name",text.shape);("selection",opt item.shape);("automatic",boolean.shape)] [];
  encode=(fun s -> JObj [("name",JStr s.name);("selection",(match s.selection with None -> JNull | Some c -> item.encode c));
    ("automatic",JBool s.automatic)])
}
let page_wire : codec page = {
  shape=record_of [("path",array_of coordinate.shape);("current",integer.shape);
    ("projectIndex",opt integer.shape);("options",array_of item.shape)] [];
  encode=(fun p -> JObj [("path",arr coordinate.encode p.path);("current",JInt p.current);
    ("projectIndex",(match p.project_index with None -> JNull | Some i -> JInt i));("options",arr item.encode p.options)])
}
let input : codec question = {
  shape=record_of [("showProject",boolean.shape);("initial",page_wire.shape);
    ("searches",array_of text.shape);("refresh",opt page_wire.shape)] [];
  encode=(fun x -> JObj [("showProject",JBool x.project);("initial",page_wire.encode x.initial);
    ("searches",arr JStr x.searches);("refresh",(match x.refresh with None -> JNull | Some p -> page_wire.encode p))])
}
let output : codec screen = {
  shape=record_of [("heading",text.shape);("query",text.shape);("searchable",boolean.shape);
    ("guidance",boolean.shape);("choices",array_of item.shape);("steps",array_of text.shape);
    ("values",array_of text.shape);("back",array_of boolean.shape);("underlying",array_of text.shape);("eligible",array_of text.shape);("position",integer.shape);("checkout",boolean.shape)] [];
  encode=(fun y -> JObj [("heading",JStr y.heading);("query",JStr y.query);
    ("searchable",JBool y.searchable);("guidance",JBool y.guidance);
    ("choices",arr item.encode y.choices);("steps",arr JStr y.steps);("values",arr JStr y.values);("back",arr JBool y.back);
    ("underlying",arr JStr y.underlying);("eligible",arr JStr y.eligible);("position",JInt y.position);("checkout",JBool y.checkout)])
}
let north = {key="v-12";label="Main"}
let south = {key="v-13";label="Main"}
let cab = {key="v-24";label="Front Cab"}
let units = [{key="unit-2";label="Unit 2"};{key="unit-1";label="Unit 1"}]
let filled (name key label:string) (automatic:bool) = {name;selection=Some {key;label};automatic}
let empty (name:string) = {name;selection=None;automatic=false}
let regime = filled "Regime" "routine" "Routine" true
let path = [regime;filled "Project" "north" "North" true;filled "Subproject" "group" "Group Alpha" true]
let unit = filled "Unit" "unit-1" "Unit 1" false
let vehicles = {path=path @ [unit;empty "Vehicle"];current=4;project_index=Some 1;options=[north;cab;south]}
let refresh = {vehicles with options=[south;north;cab]}
let move = {vehicles with path=path @ [empty "Unit";empty "Vehicle"];current=3;options=units}
let ordinary = {path=[regime;empty "Location"];current=1;project_index=None;options=[cab;north]}
let searching (queries:list string) (updated:option page) =
  {project=false;initial=vehicles;searches=queries;refresh=updated}
let main = "  aIn\n"
let unique_match = "ONT cA"
let blank = " \n "
let histories = [
  ("all",searching [] None);("blank-restores",searching [main;blank] None);
  ("duplicate-label",searching [main] None);("one-match",searching [unique_match] None);
  ("none-match",searching ["Roof"] None);("id-only",searching ["v-24"] None);
  ("fresh-order",searching [main] (Some refresh));("step-change",searching [unique_match] (Some move));
  ("ineligible",{(searching [] None) with initial={vehicles with path=path @ [unit;filled "Vehicle" "v-12" "Main" false];options=[]}});
  ("empty",{(searching [] None) with initial={path=[];current=0;project_index=None;options=[]}})]
let cases = [("ordinary-dimension",{(searching [main] None) with initial=ordinary})] @
  L.concatMap (fun (label,x) -> L.map (fun flag ->
    (label ^ (if flag then "-with-project" else "-without-project"),{x with project=flag})) [false;true]) histories
let path_shown (x:question) = (current x).path <> []
let profile (x:question) = (current x).project_index <> None
let spec : specification question screen = {
  title="wizardSearch";extent="Supplied stages, automatic and manual selections, search edits and refreshed catalogues. Provisional project visibility and an ordinary dimension.";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("both main entries retain separate identities",(answer (searching [main] None)).choices = [north;south]);
    ("query keeps the refreshed source order",(answer (searching [main] (Some refresh))).choices = [south;north]);
    ("one match still requires a tap",not (answer (searching [unique_match] None)).checkout);
    ("a new stage clears search",(answer (searching [unique_match] (Some move))).query = "")];
  fixtures=cases
}

let offered (x:question) = listed x <> []
let refreshed (x:question) = x.refresh <> None
let changed (x:question) = (current x).current <> x.initial.current
let blank_query (x:question) = Search.trimmed (retained x) = []
let spaced (x:question) =
  Search.trimmed (retained x) <> FStar.String.list_of_string (FStar.String.lowercase (retained x))
let no_matches (x:question) = shown_choices x = []
let singleton (x:question) = L.length (shown_choices x) = 1 && L.length (listed x)>1
let hits (x:question) (o:screen) = o.choices=shown_choices x
let lost_matches (_:question) (o:screen) = {o with choices=[]}
let empty_page (x:question) (o:screen) =
  o.heading=stage x && not o.searchable && o.guidance && hits x o
let search_state (x:question) (o:screen) =
  o.query=retained x && (profile x || (o.underlying=underlying x && o.eligible=eligible x))
let lose_query (_:question) (o:screen) = {o with query=o.query ^ "!"}
let crossed (_:question) (o:screen) = {o with checkout=true}
let nonproject (names:list string) = L.filter (fun n -> n <> "Project") names
let lose_subproject (x:question) =
  let p = current x in
  let reduced = {p with path=L.filter (fun s -> s.name <> "Subproject") p.path} in
  underlying {x with refresh=Some reduced}
let laws : list (clause question screen) = [
  {requirement=Ears.r_3_4_1;enabled=offered;
   holds=(fun x o -> o.searchable && o.heading=stage x && not o.guidance);
   violate=(fun _ o -> {o with searchable=false})};
  {requirement=Ears.r_3_4_2;enabled=(fun x -> offered x && not (blank_query x || spaced x || no_matches x));
   holds=hits;violate=lost_matches};
  {requirement=Ears.r_3_4_3;enabled=(fun x -> offered x && spaced x && not (blank_query x || no_matches x));
   holds=hits;violate=lost_matches};
  {requirement=Ears.r_3_4_4;enabled=(fun x -> offered x && blank_query x);
   holds=hits;violate=lost_matches};
  {requirement=Ears.r_3_4_5;enabled=(fun x -> offered x && no_matches x && not (blank_query x));
   holds=hits;violate=(fun x o -> {o with choices=listed x})};
  {requirement=Ears.r_3_4_6;enabled=(fun x -> path_shown x && not (offered x));
   holds=empty_page;violate=(fun _ o -> {o with guidance=false})};
  {requirement=Ears.r_3_4_7;enabled=(fun x -> not (path_shown x || offered x));
   holds=empty_page;violate=(fun _ o -> {o with heading=""})};
  {requirement=Ears.r_3_4_8;enabled=(fun x -> not (refreshed x));
   holds=(fun x o -> search_state x o && (singleton x || not o.checkout));
   violate=(fun x o -> if singleton x then lose_query x o else crossed x o)};
  {requirement=Ears.r_3_5_6;enabled=profile;
   holds=(fun x o -> o.steps=indicators x);
   violate=(fun x o -> {o with steps=(if x.project then nonproject o.steps else "Project"::o.steps)})};
  {requirement=Ears.r_3_5_7;enabled=profile;
   holds=(fun x o -> nonproject o.steps=nonproject (indicators x) && o.underlying=underlying x);
   violate=(fun x o -> {o with underlying=lose_subproject x})};
  {requirement=Ears.r_3_5_8;enabled=profile;
   holds=(fun x o -> o.eligible=eligible x);
   violate=(fun _ o -> {o with eligible=(match o.eligible with [] -> [north.key] | _::rest -> rest)})};
  {requirement=Ears.r_3_5_13;enabled=(fun x -> refreshed x && not (changed x));
   holds=search_state;violate=lose_query};
  {requirement=Ears.r_3_5_14;enabled=(fun x -> refreshed x && changed x);
   holds=search_state;violate=lose_query};
  {requirement=Ears.r_3_5_15;enabled=(fun _ -> true);
   holds=(fun x o -> o.position=position x && o.values=selected x && (profile x || o.steps=indicators x));
   violate=(fun _ o -> {o with position=o.position+1})};
  {requirement=Ears.r_3_5_16;enabled=(fun _ -> true);
   holds=(fun x o -> o.back=back_actions x);violate=(fun _ o -> {o with back=(match o.back with [] -> [true] | b::rest -> not b::rest)})};
  {requirement=Ears.r_3_5_17;enabled=(fun x -> singleton x && not (refreshed x));
   holds=(fun _ o -> not o.checkout);violate=crossed};
  {requirement=Ears.r_3_9_7;enabled=refreshed;
   holds=(fun _ o -> not o.checkout);violate=crossed}
]
module T = FStar.Tactics
let complete (r:question) (o:screen) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:question) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
