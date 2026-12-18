module Report
open FStar.List.Tot
module L = FStar.List.Tot
module S = FStar.String
module C = FStar.Char

(* The same instant can be supplied with a bare Z, milliseconds or up to
   nine fractional digits. Compare physical time, never a database sort key. *)
type tick = ds:list Chronology.digit{L.length ds <= 9}
let instant (digits:tick) =
  "2026-11-18T08:00:00" ^ (if digits=[] then "" else "." ^
    String.concat "" (L.map (fun (d:Chronology.digit) -> string_of_int d) digits)) ^ "Z"
type publication = | Draft | Pending : int -> publication | Shared : int -> publication
type photo = bs:list int{Cons? bs}
type evidence = {
  clock:tick; person:string; posted:publication; raw_note:option string;
  references:list photo; places:list string
}
type location = | Unplaced | Located : nat -> nat -> location
type node = {id:string; nominal:string; level:string; position:location}
type branch = {top:node; underneath:list node}
type catalogue = {
  pin:Policy.pinned; path:list (string * string); vehicles:list (string * string);
  labels:list (string * string); views:list (string * string)
}
type query = {
  acquired:catalogue; published:catalogue;
  branches:list branch; contributions:list evidence; held:list photo;
  selected:option string; role:nat; grid:list string; closed_at:option tick
}
type row = {
  item:string; quantity:int; attributed:string; severity:string;
  state:string; place:string; timestamp:string; author:string;
  note:string; photos:list (list int)
}
type report = {path:string; views:string; current:string; rows:list row}
type listed = {label:string; count:int; cell:int; index:option int}

(* Leading [[META {...}]] stripping matching the ontology note-meta grammar.
   Accepts any valid JSON object enclosed by "[[META " and "]]"; leaves all
   other strings unchanged so identical wire notes always yield one display text. *)
let is_ws (c:C.char) = c = ' ' || c = '\t' || c = '\n' || c = '\r'
let is_digit (c:C.char) = let k = C.int_of_char c in 48 <= k && k <= 57
let is_hex (c:C.char) =
  let k = C.int_of_char c in
  (48 <= k && k <= 57) || (65 <= k && k <= 70) || (97 <= k && k <= 102)
let rec drop_ws (cs:list C.char) : Tot (list C.char) (decreases cs) =
  match cs with c::t -> if is_ws c then drop_ws t else cs | [] -> []
let rec take_digits (cs:list C.char) : Tot (list C.char) (decreases cs) =
  match cs with c::t -> if is_digit c then take_digits t else cs | [] -> []
let rec eat_lit (pat cs:list C.char) : Tot (option (list C.char)) (decreases pat) =
  match pat, cs with
  | [], _ -> Some cs
  | p::pt, c::ct -> if p = c then eat_lit pt ct else None
  | _ -> None
let rec parse_json_str_body (cs:list C.char) : Tot (option (list C.char)) (decreases (L.length cs)) =
  match cs with
  | [] -> None
  | '"'::t -> Some t
  | '\\'::c::t ->
    if c = '"' || c = '\\' || c = '/' || c = 'b' || c = 'f' || c = 'n' || c = 'r' || c = 't' then
      parse_json_str_body t
    else if c = 'u' then
      (match t with
       | a::b::d::e::rest ->
         if is_hex a && is_hex b && is_hex d && is_hex e then parse_json_str_body rest else None
       | _ -> None)
    else None
  | c::t -> if C.int_of_char c < 32 then None else parse_json_str_body t
let parse_json_str (cs:list C.char) : Tot (option (list C.char)) =
  match cs with '"'::t -> parse_json_str_body t | _ -> None
let parse_json_num (cs:list C.char) : Tot (option (list C.char)) =
  let after_sign = match cs with '-'::t -> t | _ -> cs in
  let after_int = match after_sign with
    | '0'::t -> Some t
    | c::t -> if is_digit c then Some (take_digits t) else None
    | [] -> None in
  match after_int with
  | None -> None
  | Some r1 ->
    let after_frac = match r1 with
      | '.'::c::t -> if is_digit c then Some (take_digits t) else None
      | '.'::[] -> None
      | _ -> Some r1 in
    match after_frac with
    | None -> None
    | Some r2 ->
      match r2 with
      | 'e'::rest | 'E'::rest ->
        let r3 = match rest with '+'::t | '-'::t -> t | _ -> rest in
        (match r3 with c::t -> if is_digit c then Some (take_digits t) else None | [] -> None)
      | _ -> Some r2
let rec parse_json_val (fuel:nat) (cs:list C.char) : Tot (option (list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  let cs = drop_ws cs in
  match cs with
  | '"'::_ -> parse_json_str cs
  | '{'::t -> parse_json_obj_rest (fuel - 1) (drop_ws t) true
  | '['::t -> parse_json_arr_rest (fuel - 1) (drop_ws t) true
  | 't'::_ -> eat_lit ['t';'r';'u';'e'] cs
  | 'f'::_ -> eat_lit ['f';'a';'l';'s';'e'] cs
  | 'n'::_ -> eat_lit ['n';'u';'l';'l'] cs
  | _ -> parse_json_num cs
and parse_json_obj_rest (fuel:nat) (cs:list C.char) (first:bool) : Tot (option (list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  match cs with
  | '}'::t -> if first then Some t else None
  | _ ->
    match parse_json_str cs with
    | None -> None
    | Some r1 ->
      match drop_ws r1 with
      | ':'::r2 ->
        (match parse_json_val (fuel - 1) r2 with
         | None -> None
         | Some r3 ->
           match drop_ws r3 with
           | '}'::t -> Some t
           | ','::t -> parse_json_obj_rest (fuel - 1) (drop_ws t) false
           | _ -> None)
      | _ -> None
and parse_json_arr_rest (fuel:nat) (cs:list C.char) (first:bool) : Tot (option (list C.char)) (decreases fuel) =
  if fuel = 0 then None else
  match cs with
  | ']'::t -> if first then Some t else None
  | _ ->
    match parse_json_val (fuel - 1) cs with
    | None -> None
    | Some r1 ->
      match drop_ws r1 with
      | ']'::t -> Some t
      | ','::t -> parse_json_arr_rest (fuel - 1) (drop_ws t) false
      | _ -> None
let strip_meta (s:string) : Tot string =
  let cs = S.list_of_string s in
  match eat_lit ['[';'[';'M';'E';'T';'A';' '] cs with
  | None -> s
  | Some after_open ->
    match drop_ws after_open with
    | '{'::body ->
      (match parse_json_obj_rest (L.length body + 2) (drop_ws body) true with
       | Some (']'::']'::rest) -> S.string_of_list rest
       | _ -> s)
    | _ -> s
let note_text (n:option string) : Tot string =
  match n with None -> "" | Some s -> strip_meta s

let status (p:publication) = match p with
  | Draft -> "Saved" | Pending _ -> "Pending sync" | Shared _ -> "Submitted"
let credit (e:evidence) = match e.posted with
  | Draft | Pending _ -> "On this device"
  | Shared _ -> e.person ^ "@example.invalid"
let time (e:evidence) = Chronology.nanos e.clock
let earlier (a b:evidence) = time a <= time b
let rec insert (#a:Type0) (before:a -> a -> Tot bool) (x:a) (xs:list a) : Tot (list a) (decreases xs) =
  match xs with [] -> [x] | h::t -> if before x h then x::xs else h::insert before x t
let rec ordered (#a:Type0) (before:a -> a -> Tot bool) (xs:list a) : Tot (list a) (decreases xs) =
  match xs with [] -> [] | h::t -> insert before h (ordered before t)
let held_at (n:string) (e:evidence) = L.mem n e.places
let at (q:query) (n:node) = L.filter (held_at n.id) q.contributions
let root (q:query) = match q.acquired.path with [] -> "" | (n,_)::_ -> n
let roots (q:query) = L.filter (held_at (root q)) q.contributions
let witnessed (e:evidence) = match e.posted with Shared _ -> true | _ -> false
let rec sum_deltas (events:list evidence) : Tot int (decreases events) =
  match events with
  | [] -> 0
  | e::rest -> (match e.posted with Shared n -> n | _ -> 0) + sum_deltas rest
let closing (q:query) = q.closed_at <> None
let label (q:query) (i:int) = (Policy.present {pin=q.acquired.pin;position=i}).label
let now (q:query) =
  if closing q then "Closed" else label q (sum_deltas (roots q))
(* Each root delta settles a visit. Its newest boundary starts that visit,
   so its delta is excluded when attributing a witnessed contribution.
   Closing the inspection does not change any contributor's original visit. *)
let when_written (q:query) (e:evidence) =
  if not (witnessed e) then now q else
  let prior = L.filter (fun r -> time r <= time e) (roots q) in
  let newest_first = ordered (fun a b -> earlier b a) prior in
  label q (match newest_first with [] -> 0 | _::rest -> sum_deltas rest)

let rec name (xs:list (string * string)) (id:string) : Tot string (decreases xs) =
  match xs with [] -> id | (k,v)::rest -> if k = id then v else name rest id
let selected (q:query) = match q.selected with None -> "" | Some id -> id
let origin (q:query) = match q.acquired.vehicles with (id,_)::_ -> id | [] -> ""
let preview (q:query) = q.selected <> None && selected q <> origin q
let acquired (q:query) = q.selected = Some (origin q)
let dispatch (q:query) =
  String.concat " · " (L.map snd q.acquired.path @ [name q.acquired.vehicles (selected q)])
let subtitle (q:query) = String.concat " · " (L.map snd q.acquired.views)
let title (q:query) (b:branch) (n:node) =
  let display (v:node) = name q.acquired.labels v.nominal in
  if b.top.id = n.id then display n else display b.top ^ " · " ^ display n
(* Fixture coordinates are eighths of the width and height of a 4 by 2 grid. *)
let cell (p:location) = match p with
  | Unplaced -> 0
  | Located x y -> (if y < 4 then 0 else 4) + (if x >= 8 then 4 else x / 2 + 1)
let location_text (p:location) = match p with
  | Unplaced -> "" | _ -> "Grid " ^ string_of_int (cell p)

(* Content-digest deduplication and ascending SHA-256 ordering over arbitrary
   non-empty byte payloads. *)
let rec chars_le (a b:list C.char) : Tot bool (decreases a) =
  match a, b with
  | [], _ -> true
  | _::_, [] -> false
  | x::xs, y::ys ->
    let ix = C.int_of_char x in
    let iy = C.int_of_char y in
    if ix = iy then chars_le xs ys else ix < iy
let str_le (a b:string) : Tot bool = chars_le (S.list_of_string a) (S.list_of_string b)
let rec dedup (#a:eqtype) (xs:list a) : Tot (list a) (decreases xs) =
  match xs with
  | [] -> []
  | x::rest -> if L.mem x rest then dedup rest else x::dedup rest
let photo_digest (p:photo) : Tot string =
  Address.sha256_bytes (L.map (fun (b:int) -> (b % 256 <: nat)) p)
let widen_photo (p:photo) : list int = p
let pictures_in (q:query) (e:evidence) : Tot (list (list int)) =
  let avail : list photo = dedup (L.filter (fun (p:photo) -> L.mem p q.held) e.references) in
  let sorted : list photo = ordered (fun (a b:photo) -> str_le (photo_digest a) (photo_digest b)) avail in
  L.map widen_photo sorted
let rec widen_nonempty (ps:list photo)
    : Lemma (ensures (not (L.mem ([] <: list int) (L.map widen_photo ps)))) (decreases ps) =
  match ps with [] -> () | _::t -> widen_nonempty t
let pictures_nonempty (q:query) (e:evidence)
    : Lemma (ensures (not (L.mem ([] <: list int) (pictures_in q e)))) =
  let avail : list photo = dedup (L.filter (fun (p:photo) -> L.mem p q.held) e.references) in
  let sorted : list photo = ordered (fun (a b:photo) -> str_le (photo_digest a) (photo_digest b)) avail in
  widen_nonempty sorted

let nodes (b:branch) = b.top::b.underneath
let present (b:branch) (e:evidence) = L.existsb (fun n -> held_at n.id e) (nodes b)
let shares (q:query) (a b:branch) =
  a.top.id = b.top.id || L.existsb (fun e -> present a e && present b e) q.contributions
let quantity (q:query) (b:branch) = L.length (L.filter (shares q b) q.branches)
let rec representatives (q:query) (bs:list branch) : Tot (list branch) (decreases bs) =
  match bs with [] -> [] | b::rest -> b::L.filter (fun other -> not (shares q b other)) (representatives q rest)
let occupant (q:query) (b:branch) =
  match L.filter (fun n -> at q n <> []) (nodes b) with [] -> b.top | first::_ -> first
let creation_datum (q:query) (b:branch) : option evidence =
  match ordered earlier (at q (occupant q b)) with [] -> None | first::_ -> Some first
let creation (q:query) (b:branch) =
  match creation_datum q b with None -> 0 | Some first -> time first
let placements (q:query) (b:branch) =
  let rep = occupant q b in
  let included = if rep = b.top then nodes b else [rep] in
  let held = L.concatMap (fun n -> L.map (fun e -> n,e) (at q n)) included in
  ordered (fun (_,a) (_,b) -> earlier a b) held
let eligible (q:query) (b:branch) =
  let rep = occupant q b in
  let scope = if rep = b.top then nodes b else [rep] in
  let held = L.map snd (placements q b) in
  if held = [] then false
  else if closing q || q.role <> sum_deltas (roots q) || L.existsb (fun e -> not (witnessed e)) held then true
  else match ordered (fun a b -> earlier b a) (roots q) with
    | [] -> true
    | last::_ ->
      L.existsb (fun e -> time e > time last) held ||
      not (L.existsb (fun n ->
        let opening = L.filter (fun e -> time e <= time last) (at q n) in
        opening <> [] && sum_deltas opening < q.role) scope)
let included (q:query) =
  if not (acquired q) then [] else
  ordered (fun a b -> creation q a >= creation q b)
    (L.filter (eligible q) (representatives q q.branches))
let rec position_of (target:string) (xs:list string) (n:pos) : Tot (option int) (decreases xs) =
  match xs with
  | [] -> None
  | h::t -> if h = target then Some n else position_of target t (n + 1)
let indexed_order (q:query) : list string =
  let witnessed_items = L.filter (fun b ->
    match creation_datum q b with Some e -> witnessed e | None -> false) (included q) in
  let asc = ordered (fun a b -> creation q a <= creation q b) witnessed_items in
  L.map (fun b -> (occupant q b).id) asc
let list_row (q:query) (b:branch) : listed =
  let n = occupant q b in
  {label=title q b n;count=quantity q b;cell=cell n.position;
   index=position_of n.id (indexed_order q) 1}
let unfiltered (q:query) = L.map (list_row q) (included q)
let visible (q:query) = L.filter (fun v -> q.grid = [] || L.mem (string_of_int v.cell) q.grid) (unfiltered q)
let line (q:query) (b:branch) (p:node * evidence) : row =
  let n,e = p in let rep = occupant q b in
  {item=title q b rep;quantity=quantity q b;attributed=when_written q e;severity=rep.level;
   state=status e.posted;place=location_text n.position;timestamp=instant e.clock;
   author=credit e;note=note_text e.raw_note;photos=pictures_in q e}
let ledger (q:query) = L.concatMap (fun b -> L.map (line q b) (placements q b)) (included q)
let valid (q:query) (r:option report) =
  match r with
  | None -> q.selected = None
  | Some v -> q.selected <> None && v.path = dispatch q && v.views = subtitle q &&
              v.current = now q && v.rows = ledger q
let witness (q:query) : r:option report{valid q r} =
  if q.selected = None then None else Some {path=dispatch q;
    views=subtitle q;current=now q;rows=ledger q}
let unique (q:query) (x y:option report)
    : Lemma (requires valid q x /\ valid q y) (ensures x == y) = ()
