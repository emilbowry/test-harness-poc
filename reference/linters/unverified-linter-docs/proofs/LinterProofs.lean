import Std

/-!
# A small semantic model for the linter thesis

This file proves mathematical statements about total Lean functions and a
deliberately small numeric model. It does NOT prove soundness of TypeScript,
the linter implementation, its accepted fragment, or the wallpaper TS code.

There are no project axioms, `sorry`, `admit`, or native decision procedures.
The axiom reports at the end expose Lean's foundational dependencies.
-/

namespace LinterThesis

universe u v w

/-! ## Dependent products and uniqueness

A record with a fixed key type K and value family V is modelled by a total
dependent function `(key : K) → V key`. Finite K is the finite-product case;
the extensionality and uniqueness results do not require finiteness.
-/

theorem dependent_extensionality {K : Type u} {V : K → Type v}
    (left right : (key : K) → V key)
    (pointwise : ∀ key, left key = right key) : left = right :=
  funext pointwise

theorem singleton_fibres_unique {K : Type u} {V : K → Type v}
    (fibres : ∀ key, Subsingleton (V key)) :
    Subsingleton ((key : K) → V key) := by
  constructor
  intro left right
  apply funext
  intro key
  exact (fibres key).elim (left key) (right key)

/-- Existence is an additional premise: at-most-one is not exactly-one. -/
theorem singleton_fibres_exactly_one {K : Type u} {V : K → Type v}
    (fibres : ∀ key, Subsingleton (V key))
    (witness : (key : K) → V key) :
    ∃ chosen : (key : K) → V key, ∀ other, other = chosen := by
  exact ⟨witness, fun other => (singleton_fibres_unique fibres).elim other witness⟩

/-- Replace one coordinate; decidable key equality makes this constructive. -/
def replaceAt {K : Type u} {V : K → Type v} [DecidableEq K]
    (base : (key : K) → V key) (key : K) (value : V key) :
    (atKey : K) → V atKey :=
  fun atKey => if same : atKey = key then same ▸ value else base atKey

theorem replaceAt_self {K : Type u} {V : K → Type v} [DecidableEq K]
    (base : (key : K) → V key) (key : K) (value : V key) :
    replaceAt base key value key = value := by
  simp [replaceAt]

/-- A total inhabitant is essential; an empty product type is vacuously
subsingleton even when some inhabited fibres contain multiple values. -/
theorem unique_product_singleton_fibres {K : Type u} {V : K → Type v}
    [DecidableEq K] (base : (key : K) → V key)
    (unique : Subsingleton ((key : K) → V key)) :
    ∀ key, Subsingleton (V key) := by
  intro key
  constructor
  intro left right
  have equal := unique.elim (replaceAt base key left) (replaceAt base key right)
  have atKey := congrFun equal key
  simpa [replaceAt] using atKey

theorem inhabited_product_unique_iff {K : Type u} {V : K → Type v}
    [DecidableEq K] (base : (key : K) → V key) :
    Subsingleton ((key : K) → V key) ↔ ∀ key, Subsingleton (V key) := by
  constructor
  · exact unique_product_singleton_fibres base
  · exact singleton_fibres_unique

/-! ## Finite dependent products: exact decomposition

The following two inverse laws exhibit a dependent product over two keys as
the ordinary product of its two fibres. No assumption about fibre equality
or size is made. A constant family is also a valid dependent family.
-/

def splitBoolProduct {V : Bool → Type u} (record : (key : Bool) → V key) :
    V false × V true :=
  (record false, record true)

def joinBoolProduct {V : Bool → Type u} (pair : V false × V true) :
    (key : Bool) → V key
  | false => pair.1
  | true => pair.2

theorem bool_product_join_split {V : Bool → Type u}
    (record : (key : Bool) → V key) :
    joinBoolProduct (splitBoolProduct record) = record := by
  funext key
  cases key <;> rfl

theorem bool_product_split_join {V : Bool → Type u} (pair : V false × V true) :
    splitBoolProduct (joinBoolProduct pair) = pair := by
  cases pair
  rfl

/-! ## Same type, different functions

Finite types, purity, totality, and equal endpoint cardinalities do not make
a function unique. Both functions below are also bijections. A grammar that
chooses one is imposing an additional policy, not deriving uniqueness from
the arrow type alone.
-/

def boolIdentity : Bool → Bool := fun bit => bit
def boolNegation : Bool → Bool := fun bit => !bit

theorem same_type_distinct_inhabitants : boolIdentity ≠ boolNegation := by
  intro equal
  have impossible : false = true := congrFun equal false
  cases impossible

theorem identity_involution (bit : Bool) : boolIdentity (boolIdentity bit) = bit := by
  rfl

theorem negation_involution (bit : Bool) : boolNegation (boolNegation bit) = bit := by
  cases bit <;> rfl

/-- Every Boolean function is determined by its two outputs; all four
assignments occur. This is an exact exhaustive cardinality witness. -/
theorem all_bool_functions (function : Bool → Bool) :
    function = (fun _ => false) ∨ function = boolIdentity ∨
    function = boolNegation ∨ function = (fun _ => true) := by
  cases atFalse : function false <;> cases atTrue : function true
  · exact Or.inl (by funext bit; cases bit <;> assumption)
  · exact Or.inr (Or.inl (by funext bit; cases bit <;> assumption))
  · exact Or.inr (Or.inr (Or.inl (by funext bit; cases bit <;> assumption)))
  · exact Or.inr (Or.inr (Or.inr (by funext bit; cases bit <;> assumption)))

def boolFunctionIndex (function : Bool → Bool) : Fin 4 :=
  ⟨if function false then (if function true then 3 else 2)
    else (if function true then 1 else 0), by split <;> split <;> decide⟩

def boolFunctionAt (index : Fin 4) : Bool → Bool :=
  fun bit => if bit then index.val % 2 == 1 else index.val / 2 == 1

theorem bool_function_decode_encode (function : Bool → Bool) :
    boolFunctionAt (boolFunctionIndex function) = function := by
  funext bit
  cases atFalse : function false <;> cases atTrue : function true <;>
    cases bit <;> simp [boolFunctionAt, boolFunctionIndex, atFalse, atTrue] <;> decide

theorem bool_function_encode_decode (index : Fin 4) :
    boolFunctionIndex (boolFunctionAt index) = index := by
  apply Fin.ext
  have possibilities : index.val = 0 ∨ index.val = 1 ∨
      index.val = 2 ∨ index.val = 3 := by omega
  rcases possibilities with zero | one | two | three <;>
    simp [boolFunctionIndex, boolFunctionAt, *] <;> decide

/-- Graph refinement really does force the output,
 separately for every input. -/

theorem graph_refinement_unique {A : Type u} {B : Type v} (spec : A → B) :
    Subsingleton ((input : A) → { output : B // output = spec input }) := by
  apply singleton_fibres_unique
  intro input
  constructor
  intro left right
  apply Subtype.ext
  exact left.property.trans right.property.symm

/-! ## Canonicalisation: soundness is a premise, completeness is separate

`Meaning` can be a pure denotation, or a trace semantics including effects.
The theorem makes no claim that the actual linter supplies these semantics
or a semantics-preserving normalizer.
-/

theorem canonical_equality_sound {Program : Type u} {Normal : Type v}
    {Meaning : Type w} (normalize : Program → Normal)
    (meaning : Program → Meaning) (normalMeaning : Normal → Meaning)
    (preserves : ∀ program, normalMeaning (normalize program) = meaning program)
    {left right : Program} (same : normalize left = normalize right) :
    meaning left = meaning right := by
  calc
    meaning left = normalMeaning (normalize left) := (preserves left).symm
    _ = normalMeaning (normalize right) := congrArg normalMeaning same
    _ = meaning right := preserves right

theorem complete_normalizer_iff {Program : Type u} {Normal : Type v}
    {Meaning : Type w} (normalize : Program → Normal)
    (meaning : Program → Meaning) (normalMeaning : Normal → Meaning)
    (preserves : ∀ program, normalMeaning (normalize program) = meaning program)
    (complete : ∀ left right, meaning left = meaning right →
      normalize left = normalize right) (left right : Program) :
    normalize left = normalize right ↔ meaning left = meaning right := by
  constructor
  · exact canonical_equality_sound normalize meaning normalMeaning preserves
  · exact complete left right

/-- Identity normalization preserves a constant semantics but misses equivalent
programs. Soundness therefore does not imply completeness. -/
theorem preservation_does_not_imply_completeness :
    (∀ program : Bool, (fun _ : Bool => ()) (id program) = ()) ∧
    (fun _ : Bool => ()) false = (fun _ : Bool => ()) true ∧
    id false ≠ id true := by
  exact ⟨fun _ => rfl, rfl, Bool.noConfusion⟩

/-! ## Exact numeric domains and structural recursion

The wallpaper example divides decimal digits by three. Carry and digit are
finite types here, so the intermediate is bounded by 29, the quotient is a
digit, and the remainder is a valid carry. These facts hold for every input;
they are not sampled test cases.
-/

def divideDigitByThree (carry : Fin 3) (digit : Fin 10) : Fin 10 × Fin 3 :=
  let value := carry.val * 10 + digit.val
  (⟨value / 3, by omega⟩, ⟨value % 3, Nat.mod_lt _ (by decide)⟩)

theorem carry_digit_bound (carry : Fin 3) (digit : Fin 10) :
    carry.val * 10 + digit.val < 30 := by
  omega

theorem digit_division_reconstructs (carry : Fin 3) (digit : Fin 10) :
    3 * (divideDigitByThree carry digit).1.val +
      (divideDigitByThree carry digit).2.val = carry.val * 10 + digit.val := by
  simp only [divideDigitByThree]
  omega

/-- A decimal parser with an explicit finite digit alphabet. Recursion is on
the list tail, so Lean verifies termination without a runtime depth limit. -/
def decimalValue (digits : List (Fin 10)) (accumulator : Nat := 0) : Nat :=
  match digits with
  | [] => accumulator
  | digit :: rest => decimalValue rest (accumulator * 10 + digit.val)

/-- Recursive long division, carrying an exact bounded remainder. -/
def divideDigitsByThree (digits : List (Fin 10)) (carry : Fin 3 := 0)
    (quotient : Nat := 0) : Nat × Fin 3 :=
  match digits with
  | [] => (quotient, carry)
  | digit :: rest =>
      let next := divideDigitByThree carry digit
      divideDigitsByThree rest next.2 (quotient * 10 + next.1.val)

theorem long_division_correct (digits : List (Fin 10))
    (carry : Fin 3) (quotient : Nat) :
    3 * (divideDigitsByThree digits carry quotient).1 +
      (divideDigitsByThree digits carry quotient).2.val =
    decimalValue digits (3 * quotient + carry.val) := by
  induction digits generalizing carry quotient with
  | nil => rfl
  | cons digit rest ih =>
      simp only [divideDigitsByThree, decimalValue]
      rw [ih]
      congr 1
      have step := digit_division_reconstructs carry digit
      omega

/-! ## Wallpaper layout arithmetic, with the input domain made explicit

This re-expresses the active TS prototype's LayoutFromDivMod3 equations over
natural numbers. It verifies conservation, not that an architectural or
visual requirement is adequately described by these equations, and not that
the TS type functions or JavaScript implementation execute these equations.
-/

def layoutFromDivModThree (quotient : Nat) (remainder : Fin 3) : Nat × Nat × Nat :=
  if quotient = 0 then (remainder.val, 0, 0)
  else if remainder.val = 0 then (quotient + 1, quotient, quotient - 1)
  else if remainder.val = 1 then (quotient, quotient + 1, quotient)
  else (quotient + 1, quotient, quotient + 1)

theorem layout_preserves_input (quotient : Nat) (remainder : Fin 3) :
    (layoutFromDivModThree quotient remainder).1 +
      (layoutFromDivModThree quotient remainder).2.1 +
      (layoutFromDivModThree quotient remainder).2.2 =
      3 * quotient + remainder.val := by
  by_cases zero : quotient = 0
  · simp [layoutFromDivModThree, zero]
  · by_cases remainderZero : remainder.val = 0
    · simp only [layoutFromDivModThree, zero, if_false, remainderZero, if_true]
      omega
    · by_cases remainderOne : remainder.val = 1
      · simp [layoutFromDivModThree, zero, remainderOne]
        omega
      · simp only [layoutFromDivModThree, zero, if_false, remainderZero, remainderOne]
        omega

def wallLayout (input : Nat) : Nat × Nat × Nat :=
  layoutFromDivModThree (input / 3) ⟨input % 3, Nat.mod_lt _ (by decide)⟩

theorem wall_layout_conserves (input : Nat) :
    (wallLayout input).1 + (wallLayout input).2.1 +
      (wallLayout input).2.2 = input := by
  unfold wallLayout
  rw [layout_preserves_input]
  change 3 * (input / 3) + input % 3 = input
  omega

/-! ## Axiom audit

These commands report dependencies of the proof terms. Lean's standard
propositional/function extensionality foundations are allowed and visible;
no application-specific assumptions are silently installed as axioms.
-/

#print axioms dependent_extensionality
#print axioms singleton_fibres_unique
#print axioms singleton_fibres_exactly_one
#print axioms replaceAt_self
#print axioms unique_product_singleton_fibres
#print axioms inhabited_product_unique_iff
#print axioms bool_product_join_split
#print axioms bool_product_split_join
#print axioms same_type_distinct_inhabitants
#print axioms identity_involution
#print axioms negation_involution
#print axioms all_bool_functions
#print axioms bool_function_decode_encode
#print axioms bool_function_encode_decode
#print axioms graph_refinement_unique
#print axioms canonical_equality_sound
#print axioms complete_normalizer_iff
#print axioms preservation_does_not_imply_completeness
#print axioms carry_digit_bound
#print axioms digit_division_reconstructs
#print axioms long_division_correct
#print axioms layout_preserves_input
#print axioms wall_layout_conserves

end LinterThesis
