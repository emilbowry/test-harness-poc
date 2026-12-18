module Phase
module L = FStar.List.Tot

type delta = | Omitted | Unset | Amount : int -> delta
type placement = { node:string; datum:string; change:delta }
type rows = list placement

let populated (r:placement) = match r.change with Amount _ -> true | _ -> false
let amount (r:placement) = match r.change with Amount n -> n | _ -> 0

(* A numeric datum has one weight wherever it occurs. Missing weights do
   not override an existing amount. Bound all partial sums conservatively. *)
let agree (r s:placement) =
  r.datum <> s.datum || not (populated r && populated s) || r.change = s.change

let rec coherent (rs:rows) : Tot bool =
  match rs with [] -> true | r::tail -> L.for_all (agree r) tail && coherent tail

let rec budget (rs:rows) : Tot nat =
  match rs with
  | [] -> 0
  | r::tail -> let d = amount r in (if d < 0 then -d else d) + budget tail

let eligible (rs:rows) = coherent rs && budget rs <= 9007199254740991
type batch = rs:rows{eligible rs}

let weight (n:string) (r:placement) = if r.node = n then amount r else 0
let rec node_sum (n:string) (rs:rows) : Tot int =
  match rs with
  | [] -> 0
  | r::tail -> node_sum n tail + (if L.mem r tail then 0 else weight n r)

(* A scan over a suffix of the delivery consults the totals for the
   complete scope. An inactive placement contributes no candidate. *)
let rec present (rs:rows) : Tot bool =
  match rs with [] -> false | r::tail -> populated r || present tail

let rec lower (all rs:rows) (p:int) : Tot bool =
  match rs with
  | [] -> true
  | r::tail -> (not (populated r) || p <= node_sum r.node all) && lower all tail p

let rec attained (all rs:rows) (p:int) : Tot bool =
  match rs with
  | [] -> false
  | r::tail -> (populated r && p = node_sum r.node all) || attained all tail p

let empty_law (rs:rows) (p:int) = present rs || p = 0
let bound_law (rs:rows) (p:int) = lower rs rs p
let attainment_law (rs:rows) (p:int) = not (present rs) || attained rs rs p
let legal (rs:rows) (p:int) = empty_law rs p && bound_law rs p && attainment_law rs p

let rec least (all rs:rows) : Tot int =
  match rs with
  | [] -> 0
  | r::tail ->
    let rest = least all tail in
    if not (populated r) then rest
    else let candidate = node_sum r.node all in
         if present tail && rest <= candidate - 1 then rest else candidate

let phase (rs:rows) = least rs rs
