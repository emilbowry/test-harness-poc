module Chronology
module L = FStar.List.Tot

(* The order key assigns room for 31 days in every month. This preserves
   lexical calendar order. Differences of keys are not elapsed durations. *)
type digit = d:nat{d < 10}
type timestamp = {
  year:year:nat{year >= 1000 /\ year < 10000};
  month:month:nat{month >= 1 /\ month <= 12};
  day:day:nat{day >= 1 /\ day <= 31};
  hour:hour:nat{hour < 24};
  minute:minute:nat{minute < 60};
  second:second:nat{second < 60};
  fraction:ds:list digit{L.length ds <= 9};
  zulu:bool
}

let rec nanos (digits:list digit) : Tot nat (decreases digits) =
  match digits with
  | [] -> 0
  | d::ds -> let open FStar.Mul in d * 100000000 + nanos ds / 10

let rec nanos_bound (digits:list digit) : Lemma
  (ensures nanos digits < 1000000000) (decreases digits) =
  match digits with [] -> () | d::ds -> nanos_bound ds

let rec trailing_zero (ds:list digit) : Lemma
  (ensures nanos (L.append ds [0]) == nanos ds) (decreases ds) =
  match ds with [] -> () | _::tail -> trailing_zero tail

let second_key (s:timestamp) =
  let open FStar.Mul in let days = (s.year * 12 + s.month) * 31 + s.day in
  ((days * 24 + s.hour) * 60 + s.minute) * 60 + s.second

let key (s:timestamp) = let open FStar.Mul in second_key s * 1000000000 + nanos s.fraction

let separation (l r:timestamp) : Lemma
  (requires second_key l < second_key r)
  (ensures key l < key r) = nanos_bound l.fraction; nanos_bound r.fraction

let zone_spelling (s:timestamp) : Lemma (key s == key ({s with zulu=not s.zulu})) = ()

type comparison = timestamp * timestamp
let compare_times (p:comparison) : int =
  let (x,y) = p in if key x = key y then 0 else if key x < key y then -1 else 1

let precedes (p:comparison) (d:int) = let (x,y) = p in key x >= key y || d = -1
let coincides (p:comparison) (d:int) = let (x,y) = p in key x <> key y || d = 0
let follows (p:comparison) (d:int) = let (x,y) = p in key x <= key y || d = 1

let comparison_exact (p:comparison) (d:int) : Lemma
  ((precedes p d && coincides p d && follows p d) <==> d == compare_times p) = ()

let reverse_order (x y:timestamp) : Lemma (compare_times (x,y) == -(compare_times (y,x))) = ()
let transitive (x y z:timestamp) : Lemma
  (requires compare_times (x,y) <= 0 /\ compare_times (y,z) <= 0)
  (ensures compare_times (x,z) <= 0) = ()

(* The domain carries a head even for a singleton history. *)
type timeline = timestamp * list timestamp
let rows (xs:timeline) = let (h,t) = xs in h::t

let rec latest (h:timestamp) (t:list timestamp) : Tot timestamp (decreases t) =
  match t with
  | [] -> h
  | a::rest -> let other = latest a rest in if key h > key other then h else other

let rec upper (xs:list timestamp) (s:timestamp) : Tot bool (decreases xs) =
  match xs with [] -> true | a::rest -> key a <= key s && upper rest s

(* Ties permit any supplied spelling of the latest instant. *)
let original (xs:timeline) (s:timestamp) = L.mem s (rows xs)
let maximal (xs:timeline) (s:timestamp) = upper (rows xs) s
let maxima (xs:timeline) = L.filter (maximal xs) (rows xs)
let single_latest (xs:timeline) = L.length (maxima xs) = 1
let single_boundary (xs:timeline) (s:timestamp) = not (single_latest xs) || maximal xs s
let tied_boundary (xs:timeline) (s:timestamp) = single_latest xs || maximal xs s

let rec later (xs:list timestamp) (s newer:timestamp) : Lemma
  (requires upper xs s /\ key s < key newer)
  (ensures upper xs newer)
  (decreases xs) =
  match xs with [] -> () | _::rest -> later rest s newer

let rec latest_correct (h:timestamp) (t:list timestamp) : Lemma
  (ensures (let s = latest h t in
            L.mem s (h::t) /\ upper (h::t) s))
  (decreases t) =
  match t with
  | [] -> ()
  | a::rest ->
    latest_correct a rest;
    let other = latest a rest in
    if key h > key other then later t other h else ()

let rec bound_member (xs:list timestamp) (s y:timestamp) : Lemma
  (requires upper xs s /\ L.mem y xs)
  (ensures key y <= key s)
  (decreases xs) =
  match xs with a::rest -> if a = y then () else bound_member rest s y

let unique_instant (xs:timeline) (a b:timestamp) : Lemma
  (requires original xs a /\ original xs b /\ maximal xs a /\ maximal xs b)
  (ensures key a == key b) =
  bound_member (rows xs) a b;
  bound_member (rows xs) b a
