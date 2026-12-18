module Theorems
open Policy
module L = FStar.List.Tot

let rec location (xs:list stage) (i:int)
  : Lemma (ensures (locate xs i ==
      (if 0 <= i && i < L.length xs then Active (L.index xs i)
       else if i = L.length xs then Terminal else Outside)))
          (decreases xs) =
  match xs with
  | [] -> ()
  | s::rest -> if i > 0 then location rest (i-1) else ()

let lookup_exact (q:query) (v:option string)
  : Lemma ((role_active q v /\ role_terminal q v /\ role_outside q v)
            <==> v == lookup q) =
  location q.pin.stages q.position

let presentation_exact (q:query) (v:presentation)
  : Lemma ((label_active q v /\ label_terminal q v /\ label_outside q v /\
            require_remediation q v /\ skip_remediation q v /\ inactive_remediation q v)
            <==> v == present q) =
  location q.pin.stages q.position;
  if active q then
    let c = (current q).grants in
    if c.commit && not c.propagate then () else ()
  else if terminal q then () else ()

(* Quantify over all key changes. To represent the result as another valid
   pin, the changed keys must still be distinct within that pin. *)
let rename (change:string -> Tot string) (s:stage) : stage =
  {s with key=change s.key}
let rename_slot (change:string -> Tot string) (place:slot) =
  match place with Active s -> Active (rename change s) | _ -> place

let rec equivariance (change:string -> Tot string) (xs:list stage) (i:int)
  : Lemma (ensures (locate (L.map (rename change) xs) i == rename_slot change (locate xs i)))
          (decreases xs) =
  match xs with
  | [] -> ()
  | _::rest -> if i > 0 then equivariance change rest (i-1) else ()

let renamed_policy (change:string -> Tot string) (a b:pinned) (i:int)
  : Lemma (requires b.stages == L.map (rename change) a.stages)
          (ensures grants_of (locate a.stages i) == grants_of (locate b.stages i) /\
                   (display (locate a.stages i)).remediation ==
                   (display (locate b.stages i)).remediation) =
  equivariance change a.stages i;
  match locate a.stages i with Active _ -> () | Terminal -> () | Outside -> ()

(* An ordinary dense array has no negative or past-the-end properties.
   A read of any such position therefore yields no string. *)
let read (xs:list stage) (i:int) =
  if i < 0 then None else L.nth (L.map stage_key xs) i

let rec read_exact (xs:list stage) (i:int)
  : Lemma (ensures read xs i == role_of (locate xs i))
          (decreases xs) =
  match xs with
  | [] -> ()
  | _::rest -> if i > 0 then read_exact rest (i-1) else ()

let guarded_read (q:query) (guard:bool) =
  if guard then read q.pin.stages q.position else None

let relax_bounds (q:query) (guard:bool)
  : Lemma (requires active q ==> guard)
          (ensures guarded_read q guard == lookup q) =
  read_exact q.pin.stages q.position;
  location q.pin.stages q.position

(* On the declared safe-integer domain, the native safe-integer test is true. *)
let alternatives (q:query)
  : Lemma (let i = q.position in
           let n = L.length q.pin.stages in
           guarded_read q ((true && i >= 0) || i < n) == lookup q /\
           guarded_read q ((true || i >= 0) && i < n) == lookup q /\
           guarded_read q (true && i >= -1 && i < n) == lookup q /\
           guarded_read q (true && i >= 0 && i <= n) == lookup q) =
  let i = q.position in
  let n = L.length q.pin.stages in
  relax_bounds q ((true && i >= 0) || i < n);
  relax_bounds q ((true || i >= 0) && i < n);
  relax_bounds q (true && i >= -1 && i < n);
  relax_bounds q (true && i >= 0 && i <= n)
