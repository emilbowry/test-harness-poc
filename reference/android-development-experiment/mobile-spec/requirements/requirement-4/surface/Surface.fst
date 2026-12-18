module Surface
open FStar.List.Tot
module L = FStar.List.Tot

(* One severity-enabled visit over variable-depth configured hierarchies below
   dispatch (e.g. Component -> Defect or Component -> Subcomponent -> Defect).
   Each constructor denotes a finding, even if several occurrences share its
   evidence. The two oldest have received witnesses. *)
type hierarchy_depth = | TwoLevel | ThreeLevel
type finding =
  | WindowCrack | DoorTear | SeatTear | DoorCrack
  | DoorHandleCrack | DoorHingeCrack | DoorDoorTear | SeatHandleTear
type level_filter = { kind:string; values:list string }
type menu = {
  hierarchy:list level_filter;
  severity:list string;
  grid:list string;
  status:list string
}
type query = { depth:hierarchy_depth; cleared:bool; filters:menu }

let kinds_of (d:hierarchy_depth) : list string = match d with
  | TwoLevel -> ["component"; "defect"]
  | ThreeLevel -> ["component"; "subcomponent"; "defect"]

let all_for (d:hierarchy_depth) : menu = {
  hierarchy=L.map (fun k -> {kind=k; values=[]}) (kinds_of d);
  severity=[]; grid=[]; status=[]
}
let all : menu = all_for TwoLevel

let newest (q:query) : list finding = match q.depth with
  | TwoLevel ->
    if q.cleared then [DoorTear; SeatTear; DoorCrack]
    else [WindowCrack; DoorTear; SeatTear; DoorCrack]
  | ThreeLevel ->
    if q.cleared then [DoorHingeCrack; DoorDoorTear; SeatHandleTear]
    else [DoorHandleCrack; DoorHingeCrack; DoorDoorTear; SeatHandleTear]

let identity = function
  | WindowCrack | DoorHandleCrack -> "a"
  | DoorTear | DoorHingeCrack -> "b"
  | SeatTear | DoorDoorTear -> "c"
  | DoorCrack | SeatHandleTear -> "d"

let path_of = function
  | WindowCrack -> ["Window";"Crack"]
  | DoorTear -> ["Door";"Tear"]
  | SeatTear -> ["Seat";"Tear"]
  | DoorCrack -> ["Door";"Crack"]
  | DoorHandleCrack -> ["Door";"Handle";"Crack"]
  | DoorHingeCrack -> ["Door";"Hinge";"Crack"]
  | DoorDoorTear -> ["Door";"Door";"Tear"]
  | SeatHandleTear -> ["Seat";"Handle";"Tear"]

let location = function
  | WindowCrack | DoorHandleCrack -> [1;2;0]
  | DoorTear | DoorHingeCrack -> []
  | SeatTear | DoorDoorTear -> [4;4;0]
  | DoorCrack | SeatHandleTear -> [0;0;0]

let grid_number (f:finding) = match location f with
  | x::y::_ ->
    let col = if x >= 4 then 3 else x in
    let row = if y >= 2 then 4 else 0 in
    Some (1+row+col)
  | _ -> None

let status_of = function
  | WindowCrack | DoorHandleCrack -> "Saved"
  | DoorTear | DoorHingeCrack -> "Pending Sync"
  | _ -> "Completed"

let number = function
  | DoorCrack | SeatHandleTear -> Some 1
  | SeatTear | DoorDoorTear -> Some 2
  | _ -> None

let witness = function
  | DoorCrack | SeatTear | DoorDoorTear | SeatHandleTear -> Some "worker@example.invalid"
  | _ -> None

let entered (f:finding) = "2026-01-01T00:0" ^ (match f with
  | WindowCrack | DoorHandleCrack -> "4"
  | DoorTear | DoorHingeCrack -> "3"
  | SeatTear | DoorDoorTear -> "2"
  | DoorCrack | SeatHandleTear -> "1") ^ ":00.000Z"

let rec join_parts (xs:list string) : Tot string (decreases xs) =
  match xs with
  | [] -> ""
  | [x] -> x
  | h::t -> h ^ " · " ^ join_parts t
let joined (f:finding) = join_parts (path_of f)

let note = function
  | WindowCrack -> "Glass" | DoorTear -> "Seal" | SeatTear -> "Upholstery" | DoorCrack -> "Latch"
  | DoorHandleCrack -> "Handle glass" | DoorHingeCrack -> "Hinge pin"
  | DoorDoorTear -> "Inner door" | SeatHandleTear -> "Handle strap"

let quantity (f:finding) = if f = DoorTear || f = DoorHingeCrack then 2 else 1

let severity = function
  | WindowCrack | DoorHandleCrack -> "High"
  | SeatTear | DoorDoorTear -> "Medium"
  | _ -> "Low"

let lower = function
  | WindowCrack | DoorHandleCrack -> "high"
  | SeatTear | DoorDoorTear -> "medium"
  | _ -> "low"

let rec nth_opt (#a:Type0) (xs:list a) (i:nat) : Tot (option a) (decreases xs) =
  match xs with
  | [] -> None
  | h::t -> if i = 0 then Some h else nth_opt t (i - 1)

let value_at (idx:nat) (item:finding) : list string =
  match nth_opt (path_of item) idx with
  | Some v -> [v]
  | None -> []

let grids_of (item:finding) = match grid_number item with None -> [] | Some n -> [string_of_int n]
let distinct (values:list string) =
  L.fold_left (fun seen v -> if L.mem v seen then seen else seen @ [v]) [] values

let rec level_choices (ks:list string) (idx:nat) (rows:list finding)
    : Tot (list level_filter) (decreases ks) =
  match ks with
  | [] -> []
  | k::rest -> {kind=k; values=distinct (L.concatMap (value_at idx) rows)} :: level_choices rest (idx + 1) rows

let choices (q:query) : menu =
  let rows = newest q in {
    hierarchy=level_choices (kinds_of q.depth) 0 rows;
    severity=distinct (L.map lower rows);
    grid=distinct (L.concatMap grids_of rows);
    status=distinct (L.map status_of rows)
  }

let rec lookup_level (k:string) (gs:list level_filter) : Tot (list string) (decreases gs) =
  match gs with
  | [] -> []
  | g::rest -> if g.kind = k then g.values else lookup_level k rest

let normalise_hierarchy (d:hierarchy_depth) (gs:list level_filter) : list level_filter =
  L.map (fun k -> {kind=k; values=lookup_level k gs}) (kinds_of d)

let restriction (q:query) : menu =
  let known = (choices q).status in
  let status =
    if q.filters.status <> [] && not (L.existsb (fun key -> L.mem key known) q.filters.status)
    then [] else q.filters.status in
  {q.filters with hierarchy=normalise_hierarchy q.depth q.filters.hierarchy; status}

let admits (values:list string) (value:string) = values = [] || L.mem value values

let rec hierarchy_admits (ks:list string) (idx:nat) (gs:list level_filter) (item:finding)
    : Tot bool (decreases ks) =
  match ks with
  | [] -> true
  | k::rest ->
    let selected = lookup_level k gs in
    let matches_level =
      if selected = [] then true
      else match nth_opt (path_of item) idx with
           | Some v -> L.mem v selected
           | None -> false in
    matches_level && hierarchy_admits rest (idx + 1) gs item

let appears (d:hierarchy_depth) (f:menu) (item:finding) =
  hierarchy_admits (kinds_of d) 0 f.hierarchy item &&
  admits f.severity (lower item) && admits f.status (status_of item) &&
  (f.grid = [] || L.existsb (fun key -> L.mem key f.grid) (grids_of item))

let rec ordered (d:hierarchy_depth) (f:menu) (items shown:list finding) : Tot bool (decreases items) =
  match items with
  | [] -> shown = []
  | h::t ->
    if appears d f h then
      (match shown with [] -> false | x::xs -> h = x && ordered d f t xs)
    else ordered d f t shown

let map_pins (q:query) =
  L.filter (fun item -> location item <> []) (newest q)

let rec select (d:hierarchy_depth) (f:menu) (items:list finding)
    : Tot (shown:list finding{ordered d f items shown}) (decreases items) =
  match items with
  | [] -> []
  | h::t ->
    let rest = select d f t in if not (appears d f h) then rest else h::rest

let rec determined (d:hierarchy_depth) (f:menu) (items left right:list finding)
    : Lemma (requires (ordered d f items left /\ ordered d f items right))
            (ensures (left == right)) (decreases items) =
  match items with
  | [] -> ()
  | h::t ->
    if appears d f h then
      (match left,right with
       | _::xs,_::ys -> determined d f t xs ys
       | _ -> ())
    else determined d f t left right

let shown (q:query) = select q.depth (restriction q) (newest q)
type presentation = {
  count:int;
  ids:list string;
  paths:list (list string);
  quantities:list int;
  statuses:list string;
  severities:list string;
  notes:list string;
  numbers:list (option int);
  grids:list (option int);
  times:list string;
  witnesses:list (option string);
  pins:list string;
  positions:list (list int);
  titles:list string;
  values:list string;
  options:menu;
  selections:menu;
}
let permits (q:query) (o:presentation) =
  o.count = (L.length (newest q)) &&
  o.ids = (L.map identity (shown q)) &&
  o.paths = (L.map path_of (shown q)) &&
  o.quantities = (L.map quantity (shown q)) &&
  o.statuses = (L.map status_of (shown q)) &&
  o.severities = (L.map severity (shown q)) &&
  o.notes = (L.map note (shown q)) &&
  o.numbers = (L.map number (shown q)) &&
  o.grids = (L.map grid_number (shown q)) &&
  o.times = (L.map entered (shown q)) &&
  o.witnesses = (L.map witness (shown q)) &&
  o.pins = (L.map identity (map_pins q)) &&
  o.positions = (L.map location (map_pins q)) &&
  o.titles = (L.map joined (map_pins q)) &&
  o.values = (L.map status_of (map_pins q)) &&
  o.options = (choices q) &&
  o.selections = (restriction q)
let render (q:query) : o:presentation{permits q o} = {
  count=L.length (newest q);
  ids=L.map identity (shown q);
  paths=L.map path_of (shown q);
  quantities=L.map quantity (shown q);
  statuses=L.map status_of (shown q);
  severities=L.map severity (shown q);
  notes=L.map note (shown q);
  numbers=L.map number (shown q);
  grids=L.map grid_number (shown q);
  times=L.map entered (shown q);
  witnesses=L.map witness (shown q);
  pins=L.map identity (map_pins q);
  positions=L.map location (map_pins q);
  titles=L.map joined (map_pins q);
  values=L.map status_of (map_pins q);
  options=choices q;
  selections=restriction q;
}
let unique (q:query) (a b:presentation)
    : Lemma (requires (permits q a /\ permits q b)) (ensures (a == b)) = ()
