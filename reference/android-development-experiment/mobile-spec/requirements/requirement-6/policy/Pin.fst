module Pin
open Conformance
open Policy
module L = FStar.List.Tot

(* A query observes only the policy of this pin. Unrelated native graph
   fields and storage limits carry no semantic information here. *)
let capability_shape =
  record_of [("commit", boolean.shape); ("propagate", boolean.shape)] []
let pin_shape = record_of [
  ("configuration_id", text.shape);
  ("roles", array_of text.shape);
  ("capabilities", dictionary_of capability_shape)
] []
let encode_capability (s:stage) =
  (s.key, JObj [("commit", JBool s.grants.commit); ("propagate", JBool s.grants.propagate)])
let encode_pin (p:pinned) = JObj [
  ("configuration_id", JStr p.identity);
  ("roles", arr (fun s -> JStr s.key) p.stages);
  ("capabilities", JObj (L.map encode_capability p.stages))
]

let policy : codec pinned = {shape=pin_shape; encode=encode_pin}
