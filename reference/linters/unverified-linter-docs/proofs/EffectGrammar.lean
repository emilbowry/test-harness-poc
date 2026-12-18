import Std

/-!
# A small local effect calculus

This notebook checks a core judgment for a proposed grammar. It is not a
soundness proof for TypeScript, the existing linter, or a complete language.
Its terms are finite and its event alphabet has three members. There are no
imports/capabilities from external code, recursion, references,
aliasing, captured environments, handlers, nondeterministic choices, or
concurrency in the object language. Lean's Std import is proof tooling only.

Read and write are observable primitive events; their scalar results are
given in the syntax. No mutable-store or resource-identity model is claimed.
Raise is abrupt: sequencing and thunk execution propagate it without running
the subsequent term. Traces retain order and repeated occurrences.

Terms are intrinsically sorted: scalar computations and suspended scalar
computations. An effect summary records immediate and latent upper bounds.
Creating a suspension does not execute its body; executing it incurs both
effects of obtaining the suspension and effects of the selected body.

The main theorem proves two facts together from an execution derivation:
(1) every executed event belongs to the inferred immediate upper bound;
(2) a returned suspension's body fits the inferred latent upper bound.
The second invariant makes the execution case sound. It is not supplied as
an axiom or hidden premise of that case.
-/

namespace LocalEffects

inductive Event where
  | read
  | write
  | raise
  deriving DecidableEq, Repr

inductive ResultKind where
  | scalar
  | suspension

inductive Term : ResultKind → Type where
  | pure (value : Nat) : Term .scalar
  | read (value : Nat) : Term .scalar
  | write (value : Nat) : Term .scalar
  | raise : Term sort
  | seq (first : Term .scalar) (second : Term sort) : Term sort
  | branch (condition : Bool) (yes no : Term sort) : Term sort
  | defer (body : Term .scalar) : Term .suspension
  | run (suspension : Term .suspension) : Term .scalar

abbrev Value : ResultKind → Type
  | .scalar => Nat
  | .suspension => Term .scalar

inductive Outcome (sort : ResultKind) where
  | returned (value : Value sort)
  | raised

abbrev Trace := List Event
abbrev Effects := Event → Prop

def empty : Effects := fun _ => False
def atom (event : Event) : Effects := fun observed => observed = event
def union (left right : Effects) : Effects := fun event => left event ∨ right event
def Included (left right : Effects) : Prop := ∀ event, left event → right event

structure Summary where
  immediate : Effects
  latent : Effects

def infer : Term sort → Summary
  | .pure _ => ⟨empty, empty⟩
  | .read _ => ⟨atom .read, empty⟩
  | .write _ => ⟨atom .write, empty⟩
  | .raise => ⟨atom .raise, empty⟩
  | .seq first second =>
      ⟨union (infer first).immediate (infer second).immediate,
        (infer second).latent⟩
  | .branch _ yes no =>
      ⟨union (infer yes).immediate (infer no).immediate,
        union (infer yes).latent (infer no).latent⟩
  | .defer body => ⟨empty, (infer body).immediate⟩
  | .run suspension =>
      ⟨union (infer suspension).immediate (infer suspension).latent, empty⟩

/-! ## Ordered, short-circuiting execution

These rules define execution independently from `infer`. The branch rules
select one arm, whereas inference joins both. The run rule executes the body
actually returned by the suspension expression; the summary cannot simply
assume this body's effect annotation is trustworthy.
-/

inductive Executes : Term sort → Outcome sort → Trace → Prop where
  | pure : Executes (.pure value) (.returned value) []
  | read : Executes (.read value) (.returned value) [.read]
  | write : Executes (.write value) (.returned value) [.write]
  | raise : Executes .raise .raised [.raise]
  | seq_return : Executes first (.returned value) firstTrace →
      Executes second result secondTrace →
      Executes (.seq first second) result (firstTrace ++ secondTrace)
  | seq_raise : Executes first .raised trace →
      Executes (.seq first second) .raised trace
  | branch_true : Executes yes result trace →
      Executes (.branch true yes no) result trace
  | branch_false : Executes no result trace →
      Executes (.branch false yes no) result trace
  | defer : Executes (.defer body) (.returned body) []
  | run_return {suspension : Term .suspension} {body : Term .scalar} :
      Executes suspension (.returned body) suspensionTrace →
      Executes body result bodyTrace →
      Executes (.run suspension) result (suspensionTrace ++ bodyTrace)
  | run_raise : Executes suspension .raised trace →
      Executes (.run suspension) .raised trace

def ValueFits : (sort : ResultKind) → Effects → Value sort → Prop
  | .scalar, _, _ => True
  | .suspension, latent, body => Included (infer body).immediate latent

def OutcomeFits (latent : Effects) : Outcome sort → Prop
  | .returned value => ValueFits sort latent value
  | .raised => True

theorem scalar_outcome_fits (latent : Effects) (result : Outcome .scalar) :
    OutcomeFits latent result := by
  cases result <;> trivial

theorem outcome_fits_mono {left right : Effects}
    (included : Included left right) {result : Outcome sort}
    (fits : OutcomeFits left result) : OutcomeFits right result := by
  cases result with
  | raised => trivial
  | returned value =>
      cases sort with
      | scalar => trivial
      | suspension => exact fun event member => included event (fits event member)

theorem trace_append_sound {leftTrace rightTrace : Trace} {left right : Effects}
    (leftSound : ∀ event ∈ leftTrace, left event)
    (rightSound : ∀ event ∈ rightTrace, right event) :
    ∀ event ∈ leftTrace ++ rightTrace, union left right event := by
  intro event member
  cases List.mem_append.mp member with
  | inl leftMember => exact Or.inl (leftSound event leftMember)
  | inr rightMember => exact Or.inr (rightSound event rightMember)

/-- The central soundness result, including the latent-value invariant. -/
theorem effect_soundness (execution : Executes term result trace) :
    (∀ event ∈ trace, (infer term).immediate event) ∧
    OutcomeFits (infer term).latent result := by
  induction execution with
  | pure => exact ⟨by simp, trivial⟩
  | read => exact ⟨by intro event member; simpa [infer, atom] using member, trivial⟩
  | write => exact ⟨by intro event member; simpa [infer, atom] using member, trivial⟩
  | raise => exact ⟨by intro event member; simpa [infer, atom] using member, trivial⟩
  | seq_return first second firstIH secondIH =>
      exact ⟨trace_append_sound firstIH.1 secondIH.1, secondIH.2⟩
  | seq_raise first firstIH =>
      exact ⟨fun event member => Or.inl (firstIH.1 event member), trivial⟩
  | branch_true selected selectedIH =>
      exact ⟨fun event member => Or.inl (selectedIH.1 event member),
        outcome_fits_mono (fun _ member => Or.inl member) selectedIH.2⟩
  | branch_false selected selectedIH =>
      exact ⟨fun event member => Or.inr (selectedIH.1 event member),
        outcome_fits_mono (fun _ member => Or.inr member) selectedIH.2⟩
  | defer => exact ⟨by simp, fun _ member => member⟩
  | run_return suspension body suspensionIH bodyIH =>
      exact ⟨trace_append_sound suspensionIH.1
        (fun event member => suspensionIH.2 event (bodyIH.1 event member)),
        scalar_outcome_fits _ _⟩
  | run_raise suspension suspensionIH =>
      exact ⟨fun event member => Or.inl (suspensionIH.1 event member), trivial⟩

theorem executed_event_is_inferred (execution : Executes term result trace)
    (member : event ∈ trace) : (infer term).immediate event :=
  (effect_soundness execution).1 event member

/-- A statically empty immediate upper bound excludes every observable event.
This is conditional on an execution derivation, not a theorem of termination. -/
theorem empty_effects_empty_trace (execution : Executes term result trace)
    (pure : ∀ event, ¬ (infer term).immediate event) : trace = [] := by
  cases trace with
  | nil => rfl
  | cons event rest =>
      exact False.elim (pure event (executed_event_is_inferred execution (by simp)))

/-! ## Creation and execution are different judgments -/

theorem defer_has_no_immediate_effects (body : Term .scalar) :
    (infer (.defer body)).immediate = empty := rfl

theorem defer_retains_body_effects (body : Term .scalar) :
    (infer (.defer body)).latent = (infer body).immediate := rfl

theorem defer_does_not_execute (body : Term .scalar) :
    Executes (.defer body) (.returned body) [] := Executes.defer

theorem run_deferred_write (value : Nat) :
    Executes (.run (.defer (.write value))) (.returned value) [.write] :=
  Executes.run_return Executes.defer Executes.write

/-- Returning exactly the input does not erase the observed write. -/
theorem echo_does_not_erase_write (value : Nat) :
    Executes (.write value) (.returned value) [.write] ∧
    (infer (.write value)).immediate .write :=
  ⟨Executes.write, rfl⟩

theorem raise_short_circuits (value : Nat) :
    Executes (.seq .raise (.write value)) .raised [.raise] :=
  Executes.seq_raise Executes.raise

/-- An upper bound can contain an event from an unselected branch. -/
theorem branch_bound_can_be_strict :
    Executes (.branch true (.pure 0) (.write 0)) (.returned 0) [] ∧
    (infer (.branch true (.pure 0) (.write 0))).immediate .write :=
  ⟨Executes.branch_true Executes.pure, Or.inr rfl⟩

/-! ## Equal effect sets do not imply equal ordered traces -/

def readThenWrite : Term .scalar := .seq (.read 0) (.write 0)
def writeThenRead : Term .scalar := .seq (.write 0) (.read 0)

theorem reordered_terms_same_effects :
    (infer readThenWrite).immediate = (infer writeThenRead).immediate := by
  funext event
  exact propext (or_comm)

theorem reordered_terms_distinct_traces :
    Executes readThenWrite (.returned 0) [.read, .write] ∧
    Executes writeThenRead (.returned 0) [.write, .read] ∧
    ([Event.read, Event.write] : Trace) ≠ [.write, .read] := by
  refine ⟨Executes.seq_return Executes.read Executes.write,
    Executes.seq_return Executes.write Executes.read, ?_⟩
  intro equal
  cases equal

/-! ## Sequencing association preserves values, raises, and exact traces

This justifies regrouping the same ordered sequence in this calculus. It
does not permit reordering or deleting stages on the basis of effect sets.
-/

theorem sequence_associativity {first second : Term .scalar} {third : Term sort} :
    Executes (.seq (.seq first second) third) result trace ↔
    Executes (.seq first (.seq second third)) result trace := by
  constructor
  · intro execution
    cases execution with
    | seq_return firstSecond thirdExecution =>
        cases firstSecond with
        | seq_return firstExecution secondExecution =>
            simpa only [List.append_assoc] using
              Executes.seq_return firstExecution
                (Executes.seq_return secondExecution thirdExecution)
    | seq_raise firstSecond =>
        cases firstSecond with
        | seq_return firstExecution secondExecution =>
            exact Executes.seq_return firstExecution (Executes.seq_raise secondExecution)
        | seq_raise firstExecution => exact Executes.seq_raise firstExecution
  · intro execution
    cases execution with
    | seq_return firstExecution secondThird =>
        cases secondThird with
        | seq_return secondExecution thirdExecution =>
            simpa only [List.append_assoc] using
              Executes.seq_return (Executes.seq_return firstExecution secondExecution)
                thirdExecution
        | seq_raise secondExecution =>
            exact Executes.seq_raise (Executes.seq_return firstExecution secondExecution)
    | seq_raise firstExecution => exact Executes.seq_raise (Executes.seq_raise firstExecution)

/-! ## Axiom audit

All results below are proved here. No object-language soundness hypothesis,
custom axiom, unfinished proof, native decision procedure, or unsafe
definition is used. Standard Lean foundations are shown by these reports.
-/

#print axioms scalar_outcome_fits
#print axioms outcome_fits_mono
#print axioms trace_append_sound
#print axioms effect_soundness
#print axioms executed_event_is_inferred
#print axioms empty_effects_empty_trace
#print axioms defer_has_no_immediate_effects
#print axioms defer_retains_body_effects
#print axioms defer_does_not_execute
#print axioms run_deferred_write
#print axioms echo_does_not_erase_write
#print axioms raise_short_circuits
#print axioms branch_bound_can_be_strict
#print axioms reordered_terms_same_effects
#print axioms reordered_terms_distinct_traces
#print axioms sequence_associativity

end LocalEffects
