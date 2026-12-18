module Deliveries
open Conformance
open Phase
module L = FStar.List.Tot

let encode_row (r:placement) =
  let key = [("node",JStr r.node);("datum",JStr r.datum)] in
  JObj (match r.change with
        | Omitted -> key
        | Unset -> ("delta",undefined_value)::key
        | Amount d -> ("delta",JInt d)::key)

let delivery : codec batch = {
  shape=array_of (record_of [("node",text.shape); ("datum",text.shape);
                             ("delta",one_of [integer.shape;JStr "undefined"])] ["delta"]);
  encode=(fun (rs:batch) -> arr encode_row rs)
}

let row (n d:string) (change:delta) : placement =
  {node=n;datum=d;change=change}
let at (n d:string) (value:int) = row n d (Amount value)

let ax = at "A" "x" 1
let ay = at "A" "y" 1
let bx = at "B" "x" 1
let missing = row "B" "m" Omitted
let unset = row "B" "m" Unset
let zero = at "B" "z" 0
let down = at "B" "d" (-1)

(* The last number is an independent absolute check, never an argument
   to the witness or native consumer. Preserve all placements in order. *)
let samples : list (string * rows * int) = [
  ("empty", [], 0);
  ("only-absent", [missing], 0);
  ("only-undefined", [unset], 0);
  ("single", [ax], 1);
  ("zero-alone", [zero], 0);
  ("negative-alone", [down], -1);
  ("sum-within-node", [ax;ay], 2);
  ("replay-single-node", [ax;ax;ay;ax], 2);
  ("shared-contribution", [ax;ay;bx;bx], 1);
  ("shared-reordered", [bx;ay;bx;ax], 1);
  ("shared-unreplayed", [ax;ay;bx], 1);
  ("absent-elsewhere", [ax;missing], 1);
  ("undefined-elsewhere", [ax;unset], 1);
  ("zero-elsewhere", [ax;zero], 0);
  ("empty-before-weight", [row "A" "x" Omitted;ax], 1);
  ("empty-after-weight", [ax;row "A" "x" Unset], 1);
  ("cancel", [ax;at "A" "d" (-1)], 0);
  ("negative-minimum", [down;ax;ay;down], -1);
  ("weighted", [at "A" "big" 5;at "A" "q" (-2);at "B" "y" 4], 3);
  ("independent-keys", [at "ab" "c" 3;at "a" "bc" 2], 2);
  ("prototype-keys", [at "__proto__" "constructor" 2;at "toString" "__proto__" 4], 2);
  ("separate-namespaces", [at "x" "x" 1;at "y" "x" 1;at "y" "y" 2], 1);
  ("equal-minima", [ax;bx], 1);
  ("safe-maximum", [at "A" "max" 9007199254740991], 9007199254740991);
  ("safe-minimum", [at "A" "min" (-9007199254740991)], -9007199254740991)
]

let rec emit_cases (xs:list (string * rows * int)) : Tot (list (obligation batch int)) =
  match xs with
  | [] -> []
  | (key,rs,_)::tail ->
    if eligible rs then
      exact #batch #int key rs (phase rs) [(-2);(-1);0;1;2;3;4;6] :: emit_cases tail
    else emit_cases tail

let valid_samples = L.for_all (fun (_,rs,_) -> eligible rs) samples
let table_agrees = L.for_all (fun (_,rs,d) -> phase rs = d) samples

let aggregate : operation batch int = {
  name="phase";domain=delivery;codomain=integer;
  coverage="Supplied eligible placements, small signed weights and safe bounds. No selection or settlement.";
  clauses=[(Ears.r_6_1_14,(fun (rs:batch) -> empty_law rs));(Ears.r_6_1_11_1,(fun (rs:batch) -> bound_law rs));(Ears.r_6_1_11_2,(fun (rs:batch) -> attainment_law rs))];
  checks=[
    ("all deliveries are coherent and safe",valid_samples);
    ("absolute results for every fixture",table_agrees);
    ("reject contradictory weights",not (eligible [ax;at "B" "x" (-1)]));
    ("cross-node replay",phase [ax;ay;bx;bx] = 1 && phase [ax;ay] = 2);
    ("distinguish zero from absence",phase [ax;zero] = 0 &&
        phase [ax;missing] = 1 && phase [ax;unset] = 1);
    ("preserve representation",encode_row missing <> encode_row unset && encode_row unset <> encode_row zero)
  ];
  cases=emit_cases samples
}
let rec replayed (rs:rows) : Tot bool =
  match rs with
  | [] -> false
  | r::tail -> (populated r && L.mem r tail) || replayed tail

let rec multiplicity (r:placement) (rs:rows) : Tot nat =
  match rs with
  | [] -> 0
  | s::tail -> (if r = s then 1 else 0) + multiplicity r tail

(* A permutation needs a distinct ordering of exactly the same multiset
   among the exercised cases. Replaying a placement does not suffice. *)
let reordered (xs:batch) =
  L.existsb (fun (c:obligation batch int) ->
    let ys = c.stimulus in
    xs <> ys && L.length xs = L.length ys &&
      L.for_all (fun r -> multiplicity r xs = multiplicity r ys) (xs @ ys)) aggregate.cases

let delivery_scope : measures batch int = {
  partitions=[
    ("empty delivery", (fun rs -> rs = []));
    ("omitted delta", (fun rs -> L.existsb (fun r -> r.change = Omitted) rs));
    ("explicit undefined", (fun rs -> L.existsb (fun r -> r.change = Unset) rs));
    ("numeric zero", (fun rs -> L.existsb (fun r -> r.change = Amount 0) rs));
    ("negative weight", (fun rs -> L.existsb (fun r -> amount r < 0) rs));
    ("repeated numeric placement", (fun rs -> replayed rs));
    ("permuted delivery", reordered);
    ("one datum on several nodes", (fun rs ->
      L.existsb (fun r -> populated r && L.existsb (fun s ->
        populated s && s.datum = r.datum && s.node <> r.node) rs) rs));
    ("safe integer boundary", (fun rs -> budget rs = 9007199254740991))
  ];
  transitions=[
    ("no numeric delta to zero", (fun rs p -> not (present rs) && p = 0));
    ("numeric delivery to negative phase", (fun rs p -> present rs && p < 0));
    ("numeric delivery to zero phase", (fun rs p -> present rs && p = 0));
    ("numeric delivery to positive phase", (fun rs p -> present rs && p > 0))
  ]
}

let active_phase (rs:batch) : list rule =
  if present rs then [Ears.r_6_1_11_1; Ears.r_6_1_11_2] else [Ears.r_6_1_14]

(* Observe the same clauses even when a mutant breaks the downstream uniqueness proof. *)
let operations : list projection =
  [project_measured_with_active delivery_scope active_phase decode_integer aggregate]
