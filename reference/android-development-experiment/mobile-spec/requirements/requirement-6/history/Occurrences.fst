module Occurrences
module L = FStar.List.Tot
module P = FStar.List.Tot.Properties

type history = list string

(* Zero-based last occurrence. Before the first opening, the index is -1. *)
let rec cardinality (ids:history) : Tot nat (decreases ids) =
  match ids with
  | [] -> 0
  | h::t -> cardinality t + (if L.mem h t then 0 else 1)

let rec index (ids:history) : Tot int (decreases ids) =
  match ids with
  | [] -> -1
  | h::t -> if L.mem h t then index t else 1 + index t

let empty_index (ids:history) (i:int) = ids <> [] || i = -1
let counted (ids:history) (i:int) = ids = [] || i + 1 = cardinality ids

let rec count_exact (ids:history) : Lemma
  (ensures index ids + 1 == cardinality ids)
  (decreases ids) =
  match ids with [] -> () | _::rest -> count_exact rest

let index_exact (ids:history) (i:int) : Lemma
  ((empty_index ids i && counted ids i) <==> i == index ids) =
  count_exact ids

let rec append_occurrence (ids:history) (id:string) : Lemma
  (ensures index (L.append ids [id]) == index ids + (if L.mem id ids then 0 else 1))
  (decreases ids) =
  match ids with
  | [] -> ()
  | h::t ->
    P.append_mem t [id] h;
    append_occurrence t id;
    if h = id then () else ()

let exchange (a b:string) (ids:history) : Lemma
  (index (a::b::ids) == index (b::a::ids)) =
  if a = b then () else ()
