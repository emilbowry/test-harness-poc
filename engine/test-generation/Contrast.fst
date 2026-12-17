module Contrast

open Tagged
open Domain
open FStar.List.Tot

// This trial asks about one decision family and one dispatch family.
// If several satisfy a query, never pick the first sibling.
let unique (p:obligation -> Tot bool) (spec:list obligation) : option obligation =
  match filter p spec with
  | [one] -> Some one
  | _ -> None

let named (r:relation) (spec:list obligation) = unique (fun t -> t.law = r) spec

let consumes (consumer:obligation) (variable:string) (provider:obligation) =
  mem (variable, provider.context.uid) consumer.context.links

let bound_by (child:obligation) (arg:string) (parent:obligation) =
  mem (arg, parent.context.uid) child.context.arguments

let gate (spec:list obligation) : option limit =
  let count t = match t.law with | CountClean _ -> true | _ -> false in
  match unique count spec, named RequireDecision spec, named DefineClean spec with
  | Some g, Some edit, Some clean ->
    if consumes g "gate" clean && bound_by g "edit" edit && bound_by clean "edit" edit
    then (match g.law with | CountClean n -> Some n | _ -> None)
    else None
  | _ -> None

let decisions (spec:list obligation) (xs:list text) : option (list bool) =
  match gate spec with
  | Some n -> Some (map (valid n) xs)
  | _ -> None

let transmission (spec:list obligation) : bool =
  match named ExactPayload spec, named CountDeliveries spec, named DefineClean spec with
  | Some field, Some send, Some clean ->
    bound_by field "submitted" send && bound_by field "exchange" send &&
    consumes field "send-clean" clean
  | _ -> false

let a : scalar = 0x61
let b : scalar = 0x62
let padded (s:text) : text = space :: (s @ [space])

// Vary the spelling within a class and the value across classes. The seeds
// are a search choice. The laws determine whether either check is justified.
let pairs (spec:list obligation) (seeds:list text) : list (text & text) =
  match gate spec, named RetainSubmitted spec with
  | Some n, Some _ ->
    if transmission spec then
      let eligible = filter (valid n) seeds in
      concatMap (fun x ->
        let pad = padded x in
        let others = filter (fun y -> trim x <> trim y) eligible in
        (pad,x) :: map (fun y -> (pad, padded y)) others) eligible
    else []
  | _ -> []

// C1. The first permit is already in the prefix. Preserve reception before
// delivery, and both pending presentation and delivery before publication.
type occurrence = | Render | Receive | Deliver | Publish | Press
type history = list occurrence

let rec insert (x:occurrence) (xs:history) : Tot (list history) (decreases xs) =
  match xs with
  | [] -> [[x]]
  | h::tail -> (x::xs) :: map (fun rest -> h::rest) (insert x tail)

let schedules (spec:list obligation) : list history =
  match named PendingCue spec, named NoAddedRequest spec with
  | Some interval, Some repeat ->
    if interval.context.guard = Generate.While "occupied" &&
       bound_by repeat "interval" interval then
      let starts = insert Render [Receive; Deliver] in
      concatMap (fun prefix -> insert Press (prefix @ [Publish])) starts
    else []
  | _ -> []

let rec precedes (x y:occurrence) (xs:history) : Tot bool (decreases xs) =
  match xs with
  | [] -> false
  | h::tail -> if h = x then mem y tail else precedes x y tail
