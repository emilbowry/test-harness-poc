module Suite
open Conformance
open Policy
open PolicyChecks

let deterministic_0 (x:query) (v w:option string)
  : Lemma (requires (accepts roles x v /\ accepts roles x w))
          (ensures (v == w)) =
  Theorems.lookup_exact x v; Theorems.lookup_exact x w

let deterministic_1 (x:query) (v w:presentation)
  : Lemma (requires (accepts views x v /\ accepts views x w))
          (ensures (v == w)) =
  Theorems.presentation_exact x v; Theorems.presentation_exact x w

let operations : list projection = [
  certified_active lookup_scope active_roles roles deterministic_0;
  certified_active presentation_scope active_views views deterministic_1
]
