module Notes
module L = FStar.List.Tot
module A = Amount

(* A decimal edit, including a negative or nonfinite value, is not yet a
   metadata write. The Swift submission and this codec share Amount. *)
type material = {name:string; price:A.number}
type request = {text:string; remove_text:bool; materials:list material; hours:option A.number}
let correct (m:material) = not (A.blank m.name) && A.nonnegative m.price
let eligible (q:request) = L.for_all correct q.materials &&
  (match q.hours with None -> true | Some h -> A.nonnegative h)
type submission = q:request{eligible q}
let invalid_hours (q:request) (h:A.number)
  : Lemma (requires (not (A.nonnegative h))) (ensures (not (eligible {q with hours=Some h}))) = ()
let invalid_part (q:request) (m:material)
  : Lemma (requires (A.blank m.name \/ not (A.nonnegative m.price)))
    (ensures (not (eligible {q with materials=m::q.materials}))) = ()

(* Preserve binary64 values through composition and parsing. *)
type restored = {prose:string; names:list string; costs:list string; time:option string}
let prose_law (q:submission) (o:restored) =
  o.prose = (if q.remove_text then "" else q.text)
let cost_law (q:submission) (o:restored) =
  o.names = L.map (fun m -> m.name) q.materials &&
  o.costs = L.map (fun m -> A.bits m.price) q.materials
let time_law (q:submission) (o:restored) =
  o.time = (match q.hours with None -> None | Some h -> Some (A.bits h))
let keeps (q:submission) (o:restored) =
  prose_law q o && cost_law q o && time_law q o
let reopen (q:submission) : o:restored{keeps q o} =
  {prose=(if not q.remove_text then q.text else "");
   names=L.map (fun m -> m.name) q.materials;
   costs=L.map (fun m -> A.bits m.price) q.materials;
   time=(match q.hours with None -> None | Some h -> Some (A.bits h))}
let unique (q:submission) (v w:restored)
  : Lemma (requires (keeps q v /\ keeps q w)) (ensures (v == w)) = ()
