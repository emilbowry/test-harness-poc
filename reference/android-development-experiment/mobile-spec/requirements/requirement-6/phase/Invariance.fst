module Invariance
open Phase
open FStar.List.Tot
module L = FStar.List.Tot
module P = FStar.List.Tot.Properties

(* In this scope the equality of two numeric placements is precisely
   equality of the node and datum together. *)
let distinct_key (r s:placement)
  : Lemma (requires agree r s /\ populated r /\ populated s)
          (ensures (r == s <==> r.node == s.node /\ r.datum == s.datum)) =
  match r.change, s.change with Amount _, Amount _ -> () | _ -> ()

let rec relax (all rs:rows) (p q:int)
  : Lemma (requires lower all rs p /\ q <= p)
          (ensures lower all rs q)
          (decreases rs) =
  match rs with [] -> () | r::tail -> relax all tail p q

let rec empty_bound (all rs:rows) (p:int)
  : Lemma (requires not (present rs)) (ensures lower all rs p)
          (decreases rs) =
  match rs with [] -> () | r::tail -> empty_bound all tail p

let rec scan_correct (all rs:rows)
  : Lemma (ensures (let p = least all rs in
                    (present rs || p = 0) /\ lower all rs p /\
                    (not (present rs) || attained all rs p)))
          (decreases rs) =
  match rs with
  | [] -> ()
  | r::tail ->
    scan_correct all tail;
    if not (present tail) then empty_bound all tail (node_sum r.node all)
    else if populated r && node_sum r.node all <= least all tail
    then relax all tail (least all tail) (node_sum r.node all)

let correct (rs:rows) : Lemma (legal rs (phase rs)) = scan_correct rs rs

let rec compare_bounds (all rs:rows) (p q:int)
  : Lemma (requires lower all rs p /\ attained all rs q)
          (ensures p <= q)
          (decreases rs) =
  match rs with
  | [] -> ()
  | r::tail -> if attained all tail q then compare_bounds all tail p q

let unique (rs:rows) (p:int)
  : Lemma (requires legal rs p) (ensures p == phase rs) =
  correct rs;
  if present rs then (
    compare_bounds rs rs p (phase rs);
    compare_bounds rs rs (phase rs) p)

(* Exact equality of supports permits arbitrary permutations and any
   multiplicity of every placement. *)
let same_support (xs ys:rows) : prop =
  forall (r:placement). L.mem r xs <==> L.mem r ys

let rec discard (r:placement) (rs:rows) : Tot (ss:rows{L.length ss <= L.length rs}) =
  match rs with
  | [] -> []
  | s::tail ->
    let rest = discard r tail in
    if r = s then rest else s::rest

let rec discard_members (r:placement) (rs:rows)
  : Lemma (ensures (forall (s:placement).
            L.mem s (discard r rs) <==> L.mem s rs /\ s <> r))
          (decreases rs) =
  match rs with [] -> () | s::tail -> discard_members r tail

(* Removing every copy subtracts the placement's weight exactly once. *)
let rec discard_weight (n:string) (r:placement) (rs:rows)
  : Lemma (ensures (node_sum n rs == node_sum n (discard r rs) +
                   (if L.mem r rs then weight n r else 0)))
          (decreases rs) =
  match rs with
  | [] -> ()
  | s::tail ->
    discard_weight n r tail;
    discard_members r tail;
    if r = s then () else assert (L.mem s (discard r tail) <==> L.mem s tail)

let rec equal_sums (n:string) (xs ys:rows)
  : Lemma (requires same_support xs ys)
          (ensures node_sum n xs == node_sum n ys)
          (decreases (L.length xs)) =
  match xs with
  | [] -> (match ys with [] -> () | y::_ -> assert (L.mem y xs))
  | r::tail ->
    discard_members r xs;
    discard_members r ys;
    discard_weight n r xs;
    discard_weight n r ys;
    assert (same_support (discard r tail) (discard r ys));
    equal_sums n (discard r tail) (discard r ys)

let rec under_member (xs rs:rows) (r:placement) (p:int)
  : Lemma (requires L.mem r rs /\ populated r /\ lower xs rs p)
          (ensures present rs /\ p <= node_sum r.node xs)
          (decreases rs) =
  match rs with
  | [] -> ()
  | s::tail -> if r = s then () else under_member xs tail r p

(* Any attained value on the right is bounded below by every lower bound
   on the left. Descend to a concrete placement in the right-hand scan. *)
let rec transferred (xs ys rs:rows) (p q:int)
  : Lemma (requires same_support xs ys /\
            (forall (r:placement). L.mem r rs ==> L.mem r ys) /\
            lower xs xs p /\ attained ys rs q)
          (ensures present xs /\ p <= q)
          (decreases rs) =
  match rs with
  | [] -> ()
  | r::tail ->
    if attained ys tail q then transferred xs ys tail p q
    else (
      assert (L.mem r xs);
      under_member xs xs r p;
      equal_sums r.node xs ys)

let invariant (xs ys:rows)
  : Lemma (requires same_support xs ys)
          (ensures phase xs == phase ys) =
  correct xs; correct ys;
  if present xs then transferred ys xs xs (phase ys) (phase xs);
  if present ys then transferred xs ys ys (phase xs) (phase ys)

let replay (r:placement) (before after:rows)
  : Lemma (requires L.mem r (before @ after))
          (ensures phase (before @ (r::after)) == phase (before @ after)) =
  P.append_mem_forall before after;
  P.append_mem_forall before (r::after);
  invariant (before @ (r::after)) (before @ after)

let exchange (left right:rows)
  : Lemma (phase (left @ right) == phase (right @ left)) =
  P.append_mem_forall left right;
  P.append_mem_forall right left;
  invariant (left @ right) (right @ left)
