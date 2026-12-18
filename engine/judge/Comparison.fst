module Comparison

open Judge
open FStar.List.Tot

// Expected relationship between the permitted observation sets A_R and A_R'
// of an original specification R and a mutated specification R'.
type relationship =
  | Equivalent
  | StrictlyStronger
  | StrictlyWeaker
  | ChangedDecision

type applicability_change =
  | SameApplicability
  | WidenedApplicability
  | NarrowedApplicability
  | ShiftedApplicability

let passes (#a:Type0) (j:a -> Tot verdict) (pool:list a) : bool =
  existsb (fun o -> j o = Pass) pool

let drops (#a:Type0) (j1 j2:a -> Tot verdict) (pool:list a) : bool =
  existsb (fun o -> j1 o = Pass && j2 o = Fail) pool

let disagrees (#a:Type0) (j1 j2:a -> Tot verdict) (pool:list a) : bool =
  existsb (fun o -> (j1 o = Pass && j2 o = Fail) || (j1 o = Fail && j2 o = Pass)) pool

// Evaluate a finite pool of shared evidence against an expected relationship.
// Universal claims (equivalence and subset inclusion) cannot be proved by
// finite sampling alone, so an uncontradicted sample remains Unresolved until
// paired with a universal lemma. ChangedDecision is settled by two witnesses.
let check_sample (#a:Type0) (rel:relationship) (j_orig j_mut:a -> Tot verdict) (pool:list a)
  : verdict =
  match rel with
  | Equivalent ->
    if disagrees j_orig j_mut pool then Fail else Unresolved
  | StrictlyStronger ->
    if drops j_mut j_orig pool then Fail
    else if passes j_mut pool && drops j_orig j_mut pool then Unresolved
    else Unresolved
  | StrictlyWeaker ->
    if drops j_orig j_mut pool then Fail
    else if passes j_orig pool && drops j_mut j_orig pool then Unresolved
    else Unresolved
  | ChangedDecision ->
    if passes j_orig pool && passes j_mut pool &&
       drops j_orig j_mut pool && drops j_mut j_orig pool
    then Pass
    else Unresolved

// Any biconditional / exact law ("shall classify ... exactly when f(x)") fixes
// a unique answer per input. Changing f at any input x therefore produces
// distinguishing observations in both directions: exact laws can never be
// strictly strengthened or weakened on a shared active domain.
let exact_judge (#i #o:eqtype) (f:i -> Tot o) (obs:i & o) : verdict =
  if snd obs = f (fst obs) then Pass else Fail

let exact_mutation_incomparable (#i #o:eqtype) (f g:i -> Tot o) (x:i)
  : Lemma (requires (f x <> g x))
          (ensures (exact_judge f (x, f x) == Pass /\ exact_judge g (x, f x) == Fail /\
                    exact_judge f (x, g x) == Fail /\ exact_judge g (x, g x) == Pass))
  = ()

let exact_inclusion_forces_equality (#i #o:eqtype) (f g:i -> Tot o) (x:i)
  : Lemma (requires (forall (obs:i & o). exact_judge g obs == Pass ==> exact_judge f obs == Pass))
          (ensures (f x == g x))
  = assert (exact_judge g (x, g x) == Pass)
