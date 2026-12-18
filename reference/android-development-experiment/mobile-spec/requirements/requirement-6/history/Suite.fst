module Suite
open Conformance
open Chronology
module O = Occurrences
module L = FStar.List.Tot

(* Keep the input spelling unmodified. The ordinal comparison key never
   crosses the wire, and the target must return a supplied spelling. *)
let two (n:nat) = (if n < 10 then "0" else "") ^ string_of_int n
let rec decimal (ds:list digit) : Tot string (decreases ds) =
  match ds with [] -> "" | d::t -> string_of_int d ^ decimal t

let wire (s:timestamp) =
  string_of_int s.year ^ "-" ^ two s.month ^ "-" ^ two s.day ^
  "T" ^ two s.hour ^ ":" ^ two s.minute ^ ":" ^ two s.second ^
  (if s.fraction = [] then "" else "." ^ decimal s.fraction) ^
  (if s.zulu then "Z" else "")

let created : codec timestamp = {
  shape=record_of [("createdAt",text.shape)] [];
  encode=(fun s -> JObj [("createdAt",JStr (wire s))])
}

let pair_input : codec comparison = {
  shape=record_of [("left",created.shape);("right",created.shape)] [];
  encode=(fun (l,r) -> JObj [("left",created.encode l);("right",created.encode r)])
}

let nonempty : codec timeline = {
  shape=array_of created.shape; encode=(fun xs -> arr created.encode (rows xs))
}

let spelling : codec timestamp = { shape=text.shape; encode=(fun s -> JStr (wire s)) }

let nine_digits (a b c d e f g h i:digit) : ds:list digit{L.length ds <= 9} =
  assert_norm (L.length [a;b;c;d;e;f;g;h;i] == 9);
  [a;b;c;d;e;f;g;h;i]

let start : timestamp = {
  year=2025; month=1; day=1; hour=0; minute=0; second=0; fraction=[]; zulu=true
}
let past : timestamp = {
  year=2024; month=12; day=31; hour=23; minute=59; second=59;
  fraction=nine_digits 9 9 9 9 9 9 9 9 9; zulu=true
}
let march : timestamp = {start with month=3;hour=7;minute=8;second=9}
let zero_ms : timestamp = {start with fraction=[0;0;0]}
let bare : timestamp = {start with zulu=false}
let tenth : timestamp = {start with fraction=[1]}
let hundred : timestamp = {start with fraction=[1;0;0];zulu=false}
let nine : timestamp = {start with fraction=[0;9]}
let one_ns : timestamp = {start with fraction=nine_digits 0 0 0 0 0 0 0 0 1}
let extra_ns : timestamp = {start with fraction=nine_digits 1 0 0 0 0 0 0 0 1}
let second : timestamp = {start with second=1}
let future : timestamp = {start with year=2030}

let pairs : list (string * comparison) = [
  ("same",(start,start)); ("whole-and-milliseconds",(start,zero_ms));
  ("suffix",(bare,start)); ("trailing-zero",(hundred,tenth));
  ("one-nanosecond",(start,one_ns)); ("nanosecond-reversed",(one_ns,start));
  ("prefix",(hundred,extra_ns)); ("prefix-reversed",(extra_ns,tenth));
  ("fractional-magnitude",(tenth,nine)); ("second-carry",(tenth,second));
  ("later-month",(march,second)); ("year-transition",(past,start))
]

let order (operation_name:string) : operation comparison int = {
  name=operation_name;
  coverage="Twelve UTC pairs including spelling ties, nanosecond differences and a year transition";
  domain=pair_input; codomain=integer;
  clauses=[(Ears.r_6_1_15_1,precedes);(Ears.r_6_1_15_2,coincides);(Ears.r_6_1_15_3,follows)];
  checks=[
    ("wire precision",wire extra_ns = "2025-01-01T00:00:00.100000001Z" &&
                      wire hundred = "2025-01-01T00:00:00.100");
    ("fractional equality",compare_times (tenth,hundred) = 0);
    ("nanosecond distinction",compare_times (extra_ns,hundred) = 1);
    ("UTC suffix",compare_times (bare,start) = 0);
    ("whole second dominates",compare_times (past,start) = -1)
  ];
  cases=L.map (fun (id,p) -> exact id p (compare_times p) [-1;0;1;2]) pairs
}

let series : list (string * timeline) = [
  ("singleton",(bare,[]));
  ("latest-first",(march,[second;past;tenth]));
  ("latest-middle",(start,[tenth;one_ns]));
  ("latest-last",(past,[zero_ms;one_ns;second]));
  ("equal-late",(tenth,[hundred]));
  ("equal-reversed",(hundred,[tenth]));
  ("separated-equals",(start,[one_ns;hundred;past;tenth;start]));
  ("equal-whole",(bare,[start;zero_ms;past]));
  ("non-maximal-tie",(hundred,[tenth;extra_ns;past]));
  ("replayed-boundary",(second,[tenth;second]))
]

let settlement : operation timeline timestamp = {
  name="settledAt";
  coverage="Ten nonempty boundary sequences with ties, replays, precision changes and different input orders";
  domain=nonempty; codomain=spelling;
  clauses=[(Ears.r_6_9_18_1,original);(Ears.r_6_9_18_2,single_boundary);(Ears.r_6_9_18_3,tied_boundary)];
  checks=[
    ("later than midnight",latest start [one_ns;zero_ms] = one_ns);
    ("ties preserve the instant",key (latest tenth [past;hundred]) = key (latest hundred [tenth;start]));
    ("both supplied spellings allowed",maxima (tenth,[hundred;past]) = [tenth;hundred]);
    ("unchanged singleton",wire (latest bare []) = "2025-01-01T00:00:00")
  ];
  cases=L.map (fun (id,xs) ->
    let selected = latest (fst xs) (snd xs) in
    {label=id;stimulus=xs;first=selected;
     also=L.filter (fun t -> t <> selected) (maxima xs);
     alternatives=[future;past;start;bare;tenth;hundred]}) series
}

let histories : list (string * O.history) = [
  ("empty",[]); ("first",["a"]); ("replay",["a";"a"]); ("two",["b";"a"]);
  ("repeated-non-adjacent",["a";"b";"a"]); ("three",["a";"b";"a";"c";"b"]);
  ("reordered",["c";"a";"b";"b";"a"]); ("case-sensitive",["a";"A";"a"])
]

let ordinal : operation O.history int = {
  name="phaseIndex";
  coverage="Eight direct lists of opaque root boundary IDs including an empty list and non-adjacent replay";
  domain=vector text; codomain=integer;
  clauses=[(Ears.r_6_1_16_1,O.empty_index);(Ears.r_6_1_16_2,O.counted)];
  checks=[
    ("no occurrence",O.index [] = -1);
    ("replayed first",O.index ["x";"x"] = 0);
    ("distinct identities",O.index ["x";"y";"x";"z"] = 2)
  ];
  cases=L.map (fun (id,xs) -> exact id xs (O.index xs) [-1;0;1;2;3]) histories
}

let order_scope : measures comparison int = {
  partitions=[
    ("same spelling", (fun (a,b) -> a = b));
    ("tie with different precision", (fun (a,b) -> key a = key b && a.fraction <> b.fraction));
    ("tie with different UTC suffix", (fun (a,b) -> key a = key b && a.zulu <> b.zulu));
    ("distinct instants within one second", (fun (a,b) -> second_key a = second_key b && key a <> key b));
    ("one nanosecond apart", (fun (a,b) -> key a + 1 = key b || key b + 1 = key a));
    ("different whole seconds", (fun (a,b) -> second_key a <> second_key b));
    ("different years", (fun (a,b) -> a.year <> b.year))
  ];
  transitions=[
    ("earlier to minus one", (fun (a,b) d -> key a < key b && d = -1));
    ("identical spellings to zero", (fun (a,b) d -> a = b && d = 0));
    ("different spellings of one instant to zero", (fun (a,b) d -> a <> b && key a = key b && d = 0));
    ("later to one", (fun (a,b) d -> key a > key b && d = 1))
  ]
}

(* Keep all occurrences at the latest instant. Replaying one spelling
   cannot discriminate which spelling wins a tie. *)
let unique_latest (xs:timeline) = L.length (maxima xs) = 1
let different_spellings (ts:list timestamp) =
  L.existsb (fun a -> L.existsb (fun b -> a <> b && key a = key b) ts) ts
let spelling_tie (xs:timeline) = different_spellings (maxima xs)
let repeated_latest (xs:timeline) = L.length (maxima xs) > 1 && not (spelling_tie xs)

let settlement_scope : measures timeline timestamp = {
  partitions=[
    ("singleton", (fun xs -> snd xs = []));
    ("unique latest among several boundaries", (fun xs -> snd xs <> [] && unique_latest xs));
    ("latest repeated with identical spelling", repeated_latest);
    ("latest tied with different spellings", spelling_tie);
    ("different spellings at an earlier instant", (fun xs ->
      different_spellings (L.filter (fun t -> not (maximal xs t)) (rows xs))))
  ];
  transitions=[
    ("unique latest to original spelling", (fun xs t -> unique_latest xs && L.mem t (maxima xs)));
    ("repeated latest to unchanged spelling", (fun xs t -> repeated_latest xs && L.mem t (maxima xs)));
    ("distinct spellings to the same instant", (fun xs t ->
      spelling_tie xs && L.mem t (maxima xs)))
  ]
}

let rec separated_replay (ids:O.history) : Tot bool =
  match ids with
  | [] -> false
  | id::tail -> (match tail with [] -> false | _::rest -> L.mem id rest) || separated_replay tail

let history_scope : measures O.history int = {
  partitions=[
    ("empty history", (fun ids -> ids = []));
    ("single boundary", (fun ids -> L.length ids = 1));
    ("several distinct boundaries", (fun ids -> O.cardinality ids > 1));
    ("replayed boundary", (fun ids -> O.cardinality ids < L.length ids));
    ("non-adjacent replay", separated_replay)
  ];
  transitions=[
    ("empty history to no visits", (fun ids i -> ids = [] && i = -1));
    ("one distinct boundary to one visit", (fun ids i -> O.cardinality ids = 1 && i = 0));
    ("several distinct visits", (fun ids i -> O.cardinality ids > 1 && i > 0))
  ]
}

let deterministic_0 (x:comparison) (v w:int)
  : Lemma (requires (accepts (order "compareCreatedAt") x v /\ accepts (order "compareCreatedAt") x w))
          (ensures (v == w)) =
  comparison_exact x v; comparison_exact x w

let deterministic_1 (x:comparison) (v w:int)
  : Lemma (requires (accepts (order "compareDatumPresentationOrder") x v /\ accepts (order "compareDatumPresentationOrder") x w))
          (ensures (v == w)) =
  comparison_exact x v; comparison_exact x w

let deterministic_3 (x:O.history) (v w:int)
  : Lemma (requires (accepts ordinal x v /\ accepts ordinal x w))
          (ensures (v == w)) =
  O.index_exact x v; O.index_exact x w

let active_order ((l,r):comparison) : list rule =
  if key l < key r then [Ears.r_6_1_15_1]
  else if key l = key r then [Ears.r_6_1_15_2]
  else [Ears.r_6_1_15_3]

let active_settlement (xs:timeline) : list rule =
  Ears.r_6_9_18_1 :: (if single_latest xs then [Ears.r_6_9_18_2] else [Ears.r_6_9_18_3])

let active_ordinal (ids:O.history) : list rule =
  if ids = [] then [Ears.r_6_1_16_1] else [Ears.r_6_1_16_2]

let rec mem_filter (#a:eqtype) (f:a -> Tot bool) (xs:list a) (x:a)
  : Lemma (ensures (L.mem x (L.filter f xs) <==> (L.mem x xs /\ f x))) (decreases xs) =
  match xs with
  | [] -> ()
  | _::t -> mem_filter f t x

let settlement_complete (xs:timeline) (s:timestamp)
  : Lemma (ensures (accepts settlement xs s <==> L.mem s (maxima xs))) =
  mem_filter (maximal xs) (rows xs) s

let operations : list projection = [
  certified_active order_scope active_order (order "compareCreatedAt") deterministic_0;
  certified_active order_scope active_order (order "compareDatumPresentationOrder") deterministic_1;
  project_measured_active settlement_scope active_settlement settlement;
  certified_active history_scope active_ordinal ordinal deterministic_3;
  Holdings.project_totals
]
