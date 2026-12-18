module Suite
open Conformance
open Phase
open Deliveries

let deterministic (xs:batch) (v w:int)
  : Lemma (requires (accepts aggregate xs v /\ accepts aggregate xs w))
          (ensures (v == w)) =
  Invariance.unique xs v;
  Invariance.unique xs w

let operations : list projection =
  [project_measured_exact_with_active delivery_scope active_phase decode_integer aggregate deterministic]
