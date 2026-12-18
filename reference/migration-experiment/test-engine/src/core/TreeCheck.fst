module TreeCheck
open FStar.List.Tot
open Model

// Both inputs are sorted by numeric suffix by the decoder. A hole, duplicate
// or extra suffix invalidates the entire node, including internal nodes.
let rec consecutive (first:nat) (xs:list nat) : Tot bool (decreases xs) =
  match xs with
  | [] -> true
  | i::tail -> i = first && consecutive (first + 1) tail

let test_shape (r:requirement) =
  r.tests = 0 :: r.specialisations && consecutive 1 r.specialisations

let rec links (tests:list nat) (seen:list scope) (bs:list binding) : Tot bool (decreases bs) =
  match bs with
  | [] -> true
  | b::tail ->
    b.applies.target <> "" && b.applies.implementation <> "" &&
    not (contains b.applies seen) && contains b.test tests &&
    links tests (b.applies :: seen) tail

let valid_item (r:requirement) =
  r.id <> "" && r.prose <> "" && test_shape r &&
  r.bindings <> [] && links r.tests [] r.bindings

let rec structure (f:forest) : Tot bool =
  match f with
  | Empty -> true
  | Branch node cs rest -> valid_item node && structure cs && structure rest

let rec ids (f:forest) : Tot (list string) =
  match f with
  | Empty -> []
  | Branch node cs rest -> node.id :: (ids cs @ ids rest)

let rec expand (rid:string) (parents:list string) (bs:list binding) : Tot (list selection) =
  match bs with
  | [] -> []
  | b::tail ->
    { identity={requirement_id=rid; at_scope=b.applies};
      test_id=b.test; ancestors=parents } :: expand rid parents tail

let rec flatten (parents:list string) (f:forest) : Tot (list selection) (decreases f) =
  match f with
  | Empty -> []
  | Branch node cs rest ->
    expand node.id parents node.bindings @
    flatten (node.id :: parents) cs @ flatten parents rest

let valid (f:forest) = f <> Empty && structure f && distinct (ids f)

let rec keys (xs:list selection) : Tot (list key) =
  match xs with | [] -> [] | h::t -> h.identity :: keys t

let rec select (target:string) (implementation:option string) (root:option string)
               (xs:list selection) : Tot (list selection) =
  match xs with
  | [] -> []
  | h::t ->
    let s = h.identity.at_scope in
    let in_tree = match root with
      | None -> true | Some r -> h.identity.requirement_id = r || contains r h.ancestors in
    let more = select target implementation root t in
    if s.target = target && (implementation = None || implementation = Some s.implementation) && in_tree
    then h::more else more

let schedulable (xs:list selection) = xs <> [] && distinct (keys xs)
