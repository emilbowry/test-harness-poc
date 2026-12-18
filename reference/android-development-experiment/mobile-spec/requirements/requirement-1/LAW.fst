module Worker.Law

module S = Settings.Law
module T = Session.Law
module C = Configuration.Law

(* A common worker model. Scope nesting does not introduce extra guards. *)
noeq type system = { preferences : S.system; clock : T.system; connection : C.system }
let satisfies (m:system) : prop =
  S.conforms m.preferences /\ T.satisfies m.clock /\ C.conforms m.connection

let witness : system = {preferences=S.witness; clock=T.witness; connection=C.witness}
let jointly_consistent () : Lemma (satisfies witness) =
  S.lemma_conforms (); T.lemma_conforms (); C.lemma_conforms ()
