---
title: "SWIFT-LINT.prototype.md — porting the org linter's core philosophy to Swift"
date: 2026-07-09
status: discussion record; derived port design — amends no grammar production and no rule; §14–§17 appended 2026-07-10; §18–§19 (execution scope and next steps) 2026-07-11; §20–§22 (member η-law, mutation canon, macro policy and successors) 2026-07-16; §23 (choice canon and port corrections) 2026-07-25; §24 (reference-type canon) 2026-07-31
---
<swift-lint-port>

# SWIFT-LINT.prototype.md — Porting the Org Linter's Core Philosophy to Swift
> /Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts
<provenance>

## Provenance

This document records the design reasoning for re-implementing the **core philosophy** of the org TypeScript linter for Swift. It is a discussion record in the register of `org-platform/linter-ts/docs/MERGE-SPLIT-THEORY.md`: derived theory, binding on nothing, written down so the reasoning is not re-derived from scratch.

Sources, in order of authority:

1. `org-platform/linter-ts/src/lints/rules/` — the rule roster (the implemented law).
2. `org-platform/linter-ts/TODO` §Final Lint — the unique-inhabitant programme.
3. `org-platform/linter-ts/docs/MERGE-SPLIT-THEORY.md` — merge/split theory; families, natural transformations, the two normal forms.
4. `mk5a-competency/DIALECT.mdx` and the `mk5a-competency/src` corpus — the dialect and the codebase known to satisfy it (the oracle).
5. `dev/mobile/ios/VisarisInspect/Sources/VisarisInspect` — the existing Swift corpus, used here as the **anti-oracle**: the body of code exhibiting the violations the port must catch.
6. The comparative meta-assessment of the anti-oracle against `mk5a-competency/src` (2026-07-09) — the quantified gap evidence of §8.1 and the pathology inventory from which the §9 algebras are derived.

> [NOTE:] The premise throughout: the exact TS mechanisms do not transfer — Swift is nominally typed, has no literal types, and has no type-level computation — but the meta-effects are achievable under an alternative rule set, because the failure modes the linter exists to kill are language-independent.

</provenance>
<core-philosophy>

## 1. The Core Philosophy (Language-Independent)

The linter is a **filter on implementations, not just on errors**. Ordinary tooling asks whether a program is valid; this one asks whether it is *the* valid form. It deliberately shrinks the space of programs that pass so that an intended behaviour converges toward a single canonical implementation. The limiting ideal: a thing's type determines its implementation.

<purposes>

### Purposes

1. **Reduce churn.** Hoisting everything to module level and preventing closures makes every unit analysable; precise types give a level of decidability the host language does not naturally supply. A reimplementation cannot hide — it either collapses into the existing form or sits in plain sight, one generalisation from being folded.
2. **Reduce documentation.** Implementation becomes trivial from the type definition. Documents and comments are not forced to evolve as implementation does; types must. The type-layer files *are* the documentation; comments carry only semantic thoughts, never implementation detail.
3. **Reduce duplication and force reuse.** Spot identical usages; force the merge. Type-level deduplication indexes duplication rather than merely tolerating it — visible duplication converges where hidden duplication drifts.
4. **Increase homogeneity.** Agents are heuristic code generators and there are infinitely many programs that execute a task. Reduce possible implementations to a canonical path, so any file predicts its neighbours.
5. **Prevent bugs.** Types behave like proofs and contracts. If a literal changes, the type witnessing it changes with it — drift between a constant and its uses is a compile-time event, not a silent divergence.

</purposes>
<principles>

### Principles

- **Characterise, don't point.** Identity — of a value, a case, an abstraction — is established by deriving structure, never by matching a surface form or a smuggled constant. Sameness is judged by canonical form, not spelling.
- **Compress data, never control.** Shared structure is pushed up into rich named types (compressing data is free and buys enforcement at every use site); executable units stay small and single-purpose (merging control entangles everything it merges). Types normalise toward the merged side of an isomorphism, terms toward the split side — deliberately opposite gradients.
- **Only allow what the checker can vouch for.** State and effects flow only through channels whose correctness is statically decidable. A construct is forbidden not because it is impossible but because its correctness cannot be proven; blocked, the program reroutes through a channel that can be.
- **Every constraint should shorten programs.** A good constraint removes a degree of freedom that carried no domain information (a valid quotient); code gets shorter and more uniform, bottoming out at the domain's irreducible content. The first constraint that makes some program *longer* is deleting signal, not noise — that inversion marks the edge of the valid-quotient region and the point to stop.
- **Names are inert in a sufficiently characterised program.** Everything a good name would assert is already proven elsewhere; the identifier is the one artefact carrying no proof obligation.
- **Naming is authorial; detection is mechanical.** The linter can detect an undeclared family (anti-unification) and prescribe every rewrite determined by its input, but minting a name is an author act. The working procedure: anonymise (one-way, injective within the pass), then let an agent rename from *realised usage* at fold/relocation time — the moment enough context finally exists for the name to be honest.
- **Grown adversarially.** Whenever an author satisfies the letter of the rules while violating intent — a non-standard model of the axioms — that gap becomes the next constraint. Much of the rule set exists to correct predictable agent biases; the fixpoint of that loop is the linter's real content.

</principles>
</core-philosophy>
<structural-theorems>

## 2. The Five Structural Theorems of the TS Linter

Read from the rule implementations rather than the style surface, the TS linter imposes five structural theorems. These, not the surface rules, are what a port must reproduce.

1. **Uniform domain representation.** Every function takes one rest tuple typed by a named alias; every aggregate is a positional cell; every arrow alias must exhibit its domain-to-codomain flow *in the alias itself* (quantified arrows; the axis-and-index family where a container-bounded parameter's codomain mentions its index). Consequence: the function-type layer is a closed algebra that the merge machinery (`canonicalise`, `unify`, `dedupe`, `no-identity-alias`) can compute over.
2. **Effect syntax is a lossless code for effect semantics.** Exactly two effect shapes exist and they are syntactically disjoint: Kleisli event stages (curried maker — a deps stage, then an event stage — concluding by returning the pair of deps and event, because `void` erases the judgment), and lifecycle wires (the `function` keyword quarantined to a `[VoidFunction, deps]` arm/disarm pair where setup returns its own teardown). Seeing the form *is* knowing the effect class.
3. **Constructive elimination.** A case split against a foreign named type assumes LEM and is banned; branches build from the checked input or `never`. Choice is a value-level pick typed by a generic `[boolean, S, S]`-to-`S` alias; the cyclomatic budget is one decision per function; branching arithmetic is staged as `Number(flag)` additions — control converted to data wherever possible.
4. **Boundary quarantine.** `unknown` is legal only in the boundary file class. Boundary interfaces must wrap an external type and may not add members absent from it; the interface layer is exclusively the frontier with the outside world.
5. **No fiat nominality, plus relevance.** Classes are banned because they mint nominal identity by declaration; identity must be *earned* by a constraint (an event cell's boundary-event constraint is what keeps two one-element tuples canonically distinct). At the term level, a stage must read every slot of its cell, and type parameters must flow from domain to codomain (`relevant-type-params`, `parametric-flow`).

</structural-theorems>
<complement-principle>

## 3. The Complement Principle

A linter of this kind is the **complement of the host type checker with respect to the philosophy**: its content is whatever identity-and-channel discipline the host refuses to check, and its size is inversely proportional to the checker's reach.

- TypeScript's checker is small and structural. The linter is therefore large, and spends itself manufacturing what the checker lacks: nominality (constraint-branding), totality (`no-optional`, `totality`), effect typing (the two shapes), and channel decidability (data reaches a component only through provable channels).
- Swift's checker is large and nominal. Totality (exhaustive `switch`), effect typing (`async` / `throws` on arrows), channel decidability (`Sendable`, actor isolation), and role separation (nominal types) are already language-level. The Swift linter is therefore *smaller*, and concentrates on the two things Swift refuses: **structural identity judgment** (the compiler will never compare two nominal types for sameness) and **escape-hatch quarantine** (each hatch is the Swift spelling of a form the TS rules already ban).

</complement-principle>
<inversions>

## 4. The Three Inversions

Three TS commitments do not port — they invert.

<name-erased-identity>

### 4.1. No-fiat-nominal cannot port; erase the mint instead

Every Swift `struct` or `enum` declaration is exactly the move the TS rule bans: nominal identity by fiat. The purpose of the ban was that unearned identity defeats canonical-form deduplication. The Swift dual is to **erase names when judging identity**: the linter compares declarations with identifiers deleted — canonical form = structure plus conformance set — and two nominal types whose anti-unification leaves zero residue are a duplicate unless a *declared axis* (a constraint, a distinct case set) distinguishes them. TS had to *add* nominality by constraint; Swift has to *subtract* it by erasure. Same theorem, opposite enforcement.

</name-erased-identity>
<names-graduate>

### 4.2. "Names are inert" is a theorem about TypeScript

The TS dialect erases names (positional cells, rest tuples, randomise-and-rename) because TS names are unchecked prose: nothing breaks when they lie. Swift names are different objects. Argument labels are part of a function's identity (`f(x:y:)` — rename one and every call site fails to compile), enum case names are constructors, protocol requirement names are matched at conformance. These names participate in typechecking — they are contract, not comment. The naming residue therefore *shrinks* in Swift: labels, cases, and requirements graduate to the proof surface, and only free-floating identifiers (type names, internal property names) remain authorial. The anonymise-then-rename procedure still applies, but to a smaller set.

</names-graduate>
<unique-inhabitant-flip>

### 4.3. Unique inhabitant flips from hardest lint to construction

The Final Lint's goal — every function type has a single unique inhabitant — requires the whole parameterisation apparatus in TS (union-form predicates, mapped-form dispatch, the finite/infinite boundary). In Swift the goal is available by construction: reify each function as a nominal type with `callAsFunction`. The type *is* the function; uniqueness is definitional; families are generic structs indexed by their discriminant.

- **The Kleisli maker, reified:**

    ```swift
    struct MakeShine {
        let deps: ShineDeps

        func callAsFunction(_ event: ClickEvent) -> (ShineDeps, ClickEvent) {
            deps.setter(deps.flag)
            return (deps, event)
        }
    }
    ```

The thing TS must enforce by its most difficult lint, Swift delivers through the very feature (fiat nominality) the TS rule set had to ban.

</unique-inhabitant-flip>
</inversions>
<native-homes>

## 5. Native Homes in Swift 6

The striking result of the survey: four of the five structural theorems have *language-level* homes in Swift 6 — stronger than lint, because the compiler enforces them.

- **Constructive elimination lives in the `switch` statement.** Swift distinguishes owned from foreign case splits natively: exhaustive `switch` over an owned enum is the constructive eliminator (totality checked; adding a case reds every consumer — the dispatch-record rule as a compiler feature), while `@unknown default` is the *mandatory marker* for eliminating a non-frozen foreign enum — the language forces annotation of exactly the LEM assumption the TS rule bans. Port: `default` on an owned enum is banned; `@unknown default` is the sanctioned boundary form; `is` / `as?` chains over existentials are the unmarked LEM to quarantine.
- **The decidable-channel doctrine is strict concurrency.** "State flows only through channels whose correctness the checker can vouch for" is precisely `Sendable` checking plus actor isolation: cross-boundary state flow that cannot be proven safe is a compile error. `@unchecked Sendable` — present today on `APIClient.swift` — is the exact escape hatch the doctrine exists to eliminate. The channel roster: typed `EnvironmentKey`s (nominal keys with mandatory defaults), `Binding` as the lawful bidirectional lens, actors for shared mutation.
- **The effect-shape bijection is in the arrow type.** Swift arrows carry their effects — `async`, and typed `throws(E)` — so "form is a lossless code for effect class" is signature-level. The Kleisli codomain discipline (`void` erases the judgment; conclude with data) maps to banning `@discardableResult` and untyped `throws`.
- **The bracket wire is structured concurrency.** Setup-returns-teardown has a stronger home than convention: `with*`-scoped task groups, `defer`, and `.task` auto-cancellation are native brackets. The rule becomes: ban unstructured `Task {}` / `Task.detached` (the unbracketed effect) and ban `try?` — which is totalization-by-absorption, the same pathology as a token resolver returning its input on failure.
- **Relevance and the bracket can be linear, not just linted.** "A stage must read every slot" and the arm/disarm pairing are approximations of linearity that TS checks syntactically. Swift's noncopyable types (`~Copyable`, `consuming`) make them type-level: a lock token that must be consumed exactly once cannot desync, double-arm, or leak.
- **Literal carriage rides `ExpressibleBy*Literal`.** A bare literal is legal only where a declared role type absorbs it (`let title: LampTitle = "Signal lamp"` with `LampTitle: ExpressibleByStringLiteral`), quarantining literals to typed positions the way `defined-literals` does.
- **The unproven-key-domain ban ports verbatim.** Swift `Dictionary` subscript returns `Optional` — totality over a finite domain is unproven by construction. A total map over a finite domain must be an exhaustive `switch` or a macro-derived total table, never `[K: V]`.
- **The finite Π and its choice function are native.** Exhaustive `switch` plus `CaseIterable` give the finite dependent product with native totality and a declaration-ordered key tuple — the principled choice (axiom-of-choice discipline) the TS side derives from tuple order. Corollary rule: ban iterating `Dictionary` / `Set` — Swift randomizes hash seeds per process, so unordered iteration is not merely unprincipled choice but runtime nondeterminism, incompatible with a canonical program.

The merge/split asymmetry that motivates several of these carries over unchanged, riding the same canonical isomorphism:

$$
\begin{equation}
(A \times K \to B) \;\cong\; (A \to B)^{K}
\end{equation}
$$

Types normalise toward the merged side (one named indexed family), terms toward the split side (separate arms in a dispatch); Swift's `switch`-over-owned-enum is that dispatch with compiler-checked totality.

</native-homes>
<losses-and-costs>

## 6. Losses and Costs

- **Literal witnessing is lost.** Swift has no literal types; changing a constant's value will never break its uses at check time. The compensation is the dual half of the same bug class: nominal role-tagging (distinct wrapper types per role) makes *role misuse* impossible — the wrong constant cannot be passed where another role is expected. TS witnessing catches value-drift; Swift tagging catches role-confusion. Notably, Swift never needed the value-collision escape hatch: in a nominal system, two tokens sharing a magnitude can never be forced into one type by that accident.
- **Type-level computation is lost.** Mapped types, conditional types, and spec-tables-as-types have no Swift analogue. Checking moves to protocols with associated types and generic constraints; generation moves to macros — the spec table becomes a macro emitting the enum and its total dispatch. The philosophical cost: in TS the family is *checked as a type*; in Swift it is *generated then checked* — one extra trust step, mitigated because macro output is itself compiled.
- **Anonymous positional cells survive only in signatures.** Swift tuples are structural but cannot conform to protocols and have no one-element form, so cells at any conformance boundary become structs and property names re-enter. Given §4.2, this is less damaging than it appears — but the positions-not-names discipline holds only for unlabeled parameters, not data.
- **The intra-module flat namespace kills the import-graph discipline.** Swift has no per-file imports within a module: the analysable dependency structure that the boundary-import and relocation rules govern does not exist inside a target. The remedy is **SPM target sharding** — one target per component unit, with the dependency graph declared in `Package.swift`, which is a DAG *by construction*: the intra-layer type-cycle class becomes unrepresentable, stronger than TS (which must detect cycles) at the price of target ceremony.

</losses-and-costs>
<quarantine-roster>

## 7. Draft Swift Quarantine Roster

Each banned or boundary-only form, mapped to its TS-rule ancestor. "Boundary-only" means legal solely in the boundary file class of §2 theorem 4.

| Swift form | Disposition | TS ancestor |
|---|---|---|
| `try?` | banned | `maybe-type` / totalization-by-absorption (the token-resolver pathology) |
| `as!`, force-unwrap `!` | banned | `no-banned-terms` escape hatches |
| `as?` / `is` chains over existentials | boundary-only | `constructive-elimination` (LEM over an open world) |
| `@unchecked Sendable` | boundary-only, ADR-gated | the channel-decidability doctrine's escape hatch |
| `Any`, `AnyObject`, `any P` | boundary-only | `no-unknown` (`unknown` outside the boundary file class) |
| unstructured `Task {}`, `Task.detached` | banned | the effect-wire quarantine (unbracketed effect) |
| untyped `throws` | banned | quantified arrows (codomain must carry its failure type) |
| `@discardableResult` | banned | `no-absent-forms` (`void` erases the judgment) |
| `default` on an owned enum | banned | `totality` / dispatch-record (constructive eliminator must be total) |
| `Dictionary` over a finite key domain | banned | `no-optional` §map (builtin Map hides an unproven key domain) |
| iterating `Dictionary` / `Set` | banned | the ordered-choice (AoC) discipline; hash-seed nondeterminism |
| hand-written `Codable` conformance | banned | derivable code must be derived; policy lives in declared places |
| inline closures containing control flow | banned | `term-anf` / no-anonymous-morphism (closure args are named method references or single-expression compositions) |
| optional-closure properties `(() -> T)?` | banned | cell-form / channel discipline (maximally opaque channel) |
| stringly composite keys | banned | defined-literals / dependent structure (the delimiter-packed pair) |
| `?? <$default/>` inline defaulting; `Enum(rawValue:) ?? <$case/>` | banned | retraction quarantine (§9.1); totalization-by-absorption |
| empty `catch {}` | banned | retraction quarantine (§9.1) |
| `== <$string-literal/>` / `switch` over raw vocabulary strings | boundary-only | hidden-enum detection (§9.3); `defined-literals` |
| `hasPrefix` / `split` / `components(separatedBy:)` on domain strings | boundary-only, as declared codec pairs | interior-parse ban (§9.2) |
| `Enum(rawValue: other.rawValue)` bridging | banned | two spellings of one sum (§9.3); `dedupe` |
| ad-hoc `(T, T) -> Bool` over domain types | banned — declared conformance or registered relation | relation registry (§9.5) |
| `Task.sleep` as coordination | banned outside a declared scheduling boundary | closed channels (§9.6); a timing latch is a race |
| `NotificationCenter` / KVO as a cross-unit channel | banned | closed channels (§9.6) |
| `ProcessInfo.environment` reads; fixture seams in production types | boundary-only | closed channels (§9.6); test-seam quarantine |
| service construction inside pure mapping code | banned | closed channels (§9.6); effect minting in term positions |
| bare literals in term positions | banned — minted role-typed consts only | `defined-literals`; literal mint dedup (§9.8) |
| inline compound types in stored positions | banned — fields reference module-level names | the ANF field law (§10.2) |
| anonymous recursion — type-graph cycles outside a declared fixpoint form | banned | the declared-μ law (§10.2); §6's SPM DAG one level down |
| degenerate case split (zero-residue arms) | banned | non-constant elimination (§9.4) |
| effectful calls in result-builder positions | banned | builder algebra (§9.7); the effect wires of §5 |
| custom `init` on a struct — main declaration or extension | banned — memberwise only; construction logic in module-level functions | inert declarations (§10.2); the no-closures law |
| initializers required by a declared conformance | legal as single-expression delegations, no control flow | §5 literal carriage; boundary forms |
| memberwise application outside the type's registered constructor functions, intra-target | banned | smart-constructor door (§10.2); cross-target the `internal` memberwise is compiler-enforced |
| stored-property default values | banned — defaults are named declarations applied at the constructor function | retraction quarantine (§9.1) at construction |
| `didSet` / `willSet`, `lazy`, effectful computed getters | banned | inert declarations (§10.2); effect syntax is a lossless code (§2) |
| stored content trees on channel-free views | canonical — `let body: <$b/>` generic slot, filled by the module-level constructor function | view-body canon (§11) |
| `body` getter on channel-owning views | canonical — one application of a module-level symbol to the cell's channel projections; literals, builder content, or control flow in the getter banned | view-body canon (§11); the η-wire |

> [NOTE:] The roster is a draft seed, not the law. Per §12, the real rule set is grown adversarially against a corpus; this table is the set of axioms the anti-oracle already justifies. Rows from `?? <$default/>` down were added 2026-07-09, derived from the §8.1 assessment through the §9 algebras and the §10 scheme.

</quarantine-roster>
<anti-oracle>

## 8. Corpus Evidence — `dev/mobile/ios` as Anti-Oracle

The existing Swift application exhibits the same pathologies the TS linter was built against, in Swift dress — the evidence that the failure modes, and hence the philosophy, are language-independent. All paths relative to `dev/mobile/ios/VisarisInspect/Sources/VisarisInspect/`.

| Observed | Where | Violated discipline |
|---|---|---|
| `1677`-line god-view; `1289`-line store | `StateTrainWorkflowView.swift`, `LiveWorkStore.swift` | unit decomposition; one concern per unit |
| `severity`, `kind`, `stateClass` typed `String` | `InspectDraft.swift` (`DraftElement`, `DraftStateRecord`) | closed vocabularies must be owned enums (boundary-enforced via `Codable`) |
| nine-optional selection struct | `InspectDraft.swift` (`PersistedWizardSelection`) | missingness mis-modeled; wizard progress is a telescope enum |
| hand-rolled `Codable` with silent `?? []` defaulting | `InspectDraft.swift` (`DraftStateRecord`) | derivable code must be derived; policy hidden in a term |
| `try? await api.presignPhotoGet(...)` | `StateTrainWorkflowView.swift` (`PhotoURLResolver`) | totalization-by-absorption |
| `var tokenProvider: (() -> String?)?` | `APIClient.swift` | optional-closure channel; undecidable state propagation |
| `@unchecked Sendable` | `APIClient.swift` | channel-decidability escape hatch, unquarantined |
| fixtures keyed `"GET \(path)"` | `APIClient.swift` | stringly composite key (a pair flattened to `String`) |

<quantified-assessment>

### 8.1. Quantified Assessment (2026-07-09)

A comparative meta-assessment of the anti-oracle (`A`) against `mk5a-competency/src` (`B`), at near-equal volume — A: `28` files, `9562` lines; B: `196` files, `8776` lines — makes the gap measurable:

| metric | A (Swift) | B (dialect TS) |
|---|---|---|
| median / max file | `152` / `1870` lines | `24` / `327` lines |
| decision tokens per function | ~`3.4` | ~`0.13` |
| duplication | ten verified clusters | one duplicate import |
| escape hatches | `84` `try?`, seven `@unchecked Sendable`, `[String: Any]` auth walking, `AnyCodable` | none — `any`, casts, suppressions all zero |
| closed vocabularies | five load-bearing raw-string vocabularies, no enum behind any | all literal-typed |

The ten duplication clusters, recorded as the §10 detector's regression diet: the near-cloned Rework/Verification list views (a `41`-line diff that is entirely display strings and one query literal — the undeclared-family signature of merge/split theory, exactly); the triplicated `entityNames` block; verbatim `APIClient.post`/`put` twins; five `PhotoUploadSeam` classes; twin URL-resolver loops each re-inlining its own staleness key; the three parallel `WorkFormOptions` field pairs; two full offline persistence pipelines plus a third store; the coordinate-epsilon identity pair with `1e-6` minted twice; `stageLabel` duplicating the switch inside `history()`; the join idiom implemented independently twice and inlined at four more sites.

Prevention-class apportionment of the pathology mass as first assessed: roughly one tenth compiler-flag catchable, a quarter-to-a-third syntactic lint under the pre-assessment §7 draft, a fifth semantic-analysis class, a tenth macro-codegen, a third redesign-only. The §9 algebras re-apportion this: the stringly-vocabulary family and the detection half of the redesign class descend to the syntactic tier once rostered — roughly two thirds of the observed gap becomes catchable by a deterministic per-write oracle before any macro or type-checker integration.

</quantified-assessment>
</anti-oracle>
<corpus-algebras>

## 9. The Corpus Algebras

The anti-oracle's negative space, read systematically (§8.1), yields seven rule families the §7 seed lacked. Each is one judgment with several syntactic spellings — a consistent algebra, not a rule pile — and every spelling is detectable at the syntax level: no macro or type-checker dependency anywhere in this section. The 2026-07-09 rows of §7 derive from these.

<retraction-quarantine>

### 9.1. Retraction Quarantine

`?? <$default/>` with a literal, `try?`, empty `catch {}`, `decodeIfPresent` defaulting, `Enum(rawValue:) ?? <$case/>`, and the silent demo-catalogue fallback are one operation: a retraction from `Optional` or `Result` into the total type by injecting a default. The law: retractions are boundary policy — every default is a named declaration, never an inline term. Subsumes the `try?` row and closes the anti-oracle's `84`-site silent-failure surface as a single family.

</retraction-quarantine>
<string-opacity>

### 9.2. String Opacity — the Interior-Parse Ban

The `pending-` / `provisional-` / `ckphoto-` prefix schemes, the `at#userId` composite key split at three sites, and lexical date comparison are one crime: a sum or product encoded into string space, with `hasPrefix` / `split` / interpolation as its smuggled codec. Interior code treats `String` as an opaque atom; any structure-inspecting operation is half of a partial isomorphism between a type and `String`, legal only as a declared codec pair — encode and decode adjacent, the arm/disarm pairing applied to codecs — in the boundary class. Generalises the stringly-composite-key row; the inspection-method list is finite.

</string-opacity>
<hidden-enums>

### 9.3. Value-Level Family Detection — Hidden Enums

The workflow-state vocabulary exists only as co-occurring literals in comparisons, membership sets, and query strings. This is the merge/split missing-family detector run one level down: cluster literals by the decision sites they co-occur in; a recurring co-decision vocabulary is an undeclared sum. `Enum(rawValue: other.rawValue)` bridging — the parallel severity enums — is the same family's two-spellings-of-one-sum case, directly greppable. Detection is mechanical; the enum's name is authorial, per the merge/split floor-and-ceiling boundary.

</hidden-enums>
<non-constant-elimination>

### 9.4. Non-Constant Elimination

Anti-unify the arms of every case split. Zero residue is a degenerate decision — the anti-oracle ships a switch whose branches are identical — and is deleted; literal-only residue is data masquerading as control and is factored into a spec-table row. This ports the merge/split body-residue criterion into a single unit and turns constructive elimination's control-to-data preference into a working lint in both directions.

</non-constant-elimination>
<relation-registry>

### 9.5. The Relation Registry

The signature class `(T, T) -> Bool` is the relation class. Every inhabitant over a domain type must be a declared conformance (`Equatable`, `Hashable`, `Comparable`) or a registered named relation; ad-hoc pairwise matchers — the coordinate-epsilon pair with `1e-6` minted twice — are smuggled identity. Approximate equality is a declared tolerance type, never a floating literal. The canonical-signature index detects the class mechanically.

</relation-registry>
<closed-channels>

### 9.6. The Closed Channel Roster

§5 lists sanctioned channels but never closes the set. The anti-oracle shows why it must be closed: `NotificationCenter` as a cross-view event bus, services constructed inside static mapping code, `ProcessInfo` fixture seams living in production types, a hand-rolled mutex over a `[String: Task]` dictionary, `Task.sleep` timing latches. The law: cross-unit information flow occurs only through roster members — `EnvironmentKey`, `Binding`, actor isolation, the `.task` / `.onChange` wires — and every non-member mechanism is a named ban row. Effect construction inside pure mapping positions is the same crime at the term level.

</closed-channels>
<builder-algebra>

### 9.7. The Result-Builder Algebra

SwiftUI bodies are terms in a free builder algebra with `buildEither` as sum injection, and they need their own laws, distinct from the imperative cyclomatic budget: builder-`if` over an owned enum is functorial casing, sanctioned; builder-`if` over raw booleans is budgeted; effectful calls in builder positions are banned — effects live in the `.task` / `.onChange` wire modifiers, the bracket forms of §5; depth and width caps give the view layer its unit of account. Without this the complexity theorem has no home in exactly the file class that produced the `1870`-line view.

</builder-algebra>
<minor-rows>

### 9.8. Minor Rows

Two rows ride along: literal mint dedup — bare literals banned in term positions, and two consts sharing value and role type are a collision candidate (a jpeg quality of `0.7` minted three times) — and memberwise-init arity as the cell-form cap's Swift spelling (the `20`-parameter initialisers).

</minor-rows>
</corpus-algebras>
<nominal-anf-identity>

## 10. Structural Identity Without Recursion — the Nominal-ANF Scheme

§4.1's erasure judgment gets a concrete implementation that is cheaper than recursion. The scheme's premises are themselves lints: wherever the judgment would fail to be one-level decidable, a canon rule below closes the gap — an undecidable case is a missing rule, never a residue.

<fingerprint>

### 10.1. The Fingerprint

The canonical form of a declaration is the order-agnostic multiset of its stored positions' types, plus its conformance set, plus per-slot mutability (`let` versus `var` is structure). The erasure set is fixed by §4.2's partition: delete the authorial residue — type names, internal property names — so renamed twins collide; keep the proof surface — labels, cases, requirements. A finding reports the erased residue (the renaming, the field-name axis) to the author. This is the forgetful functor from nominal to structural, computed at lint time: the linter compares exactly what the compiler refuses to.

</fingerprint>
<four-laws>

### 10.2. The Four Laws

1. **The ANF field law.** Every stored position references a module-level name; inline compound types are banned. A fingerprint is therefore one level deep by construction, and the sugar-spelling problem does not arise — a name reference has no sugar.
2. **The dedupe invariant.** No two names carry an identical one-level fingerprint unless a declared axis separates them. Whole-program, at the graph layer; the declared axis is part of the compared form.
3. **The declared-μ law.** Anonymous recursion is banned: every cycle in the type-reference graph passes through a declared fixpoint form, detected as a strongly-connected component on the name graph — §6's SPM DAG one level down: targets are acyclic by construction, types by canon. Swift already marks enum recursion (`indirect`); the law extends the mark to the forms that smuggle cycles unmarked (struct-through-container, class references), and a mutually recursive component is declared as one family. The μ-binder enters the fingerprint alphabet as an indexed back-reference, so a recursive declaration has a one-level canonical form and isomorphic recursive pairs collide at their declarations.
4. **The inert-declaration law.** A type declaration carries shape only: stored positions and conformance clauses. Custom struct initializers are banned — in the main declaration and in extensions alike — because an `init` body is a closure attached to a declaration; construction is the compiler's memberwise initializer, and all construction logic (validation, derivation, defaulting) is a module-level function that concludes by applying it. Initializers required by a declared conformance (the `ExpressibleBy*Literal` carriage of §5) are exempt as single-expression delegations with no control flow. Two payoffs beyond closure quarantine: the §10.1 fingerprint is complete — nothing a declaration says escapes the compared form, so shape-equal really does mean interchangeable — and under §6's target sharding the memberwise initializer is `internal` at most, so cross-target construction is compiler-forced through the named constructor functions: the smart-constructor boundary as a language feature, leaving only the intra-target bypass to a lint row. Stored-property defaults, `didSet` / `willSet`, `lazy`, and effectful computed getters are the same term-content crime and carry their own rows.

</four-laws>
<amortized-theorem>

### 10.3. The Amortized Theorem

Under the four laws, name-equality coincides with structural equality over the entire legal language, by induction on the reference graph — well-founded once cycles are μ-declared: leaves are in bijection with forms by the literal and role laws; at height $n+1$ a right-hand side is a multiset of names, already canonical by hypothesis; μ-declarations carry their own back-referenced forms. The recursion is amortized into the invariant. The module namespace is the hash-consing store; the codebase is forced to be its own canonical-form index.

Operationally the check is per-write and constant-cost: fingerprint the touched declaration, look it up in the name-to-fingerprint index; a collision is a finding. Invalidation stops at the first name boundary — a parent's fingerprint holds child names, which survive child edits — strictly more cache-stable than deep structural hashing. A corpus violating a premise is simply red on that premise's rule; batch evaluation of a non-conformant corpus is the same one-level pass iterated to fixpoint (partition refinement as scheduling of the identical judgment, not a second algorithm), and equilibrium is the state where one pass suffices.

</amortized-theorem>
<graded-residue>

### 10.4. Graded Residue, Not Boolean Equality

Anti-unification residue between colliding fingerprints grades the finding: empty residue is a duplicate; name-axis or literal-only residue is an undeclared family — the `WorkFormOptions` triple and the cloned list views land here; structural residue is distinct and silent. Precision is a function of how far the role-typing law has landed: in raw-typed code a two-`Int` multiset buckets range-shapes with size-shapes and the report drowns; in conformant code the role types diverge the multisets and residual collision is near-damning. Sequencing: ship report-tier immediately — it flags the five upload seams and the parallel severity enums on day one — and precision tightens as the literal-mint and role rows land; the rules are mutually amplifying and neither waits for the other.

</graded-residue>
</nominal-anf-identity>
<view-body-canon>

## 11. The View-Body Canon

The hoisting law applied to the view layer. A stored property satisfies a `{ get }` protocol requirement — SwiftUI's own containers already store their content trees as stored properties built at the call site — so `body` need not be a getter at all. The dividing line is channel ownership, and it is syntactic: whether the declaration owns `@State` / `@StateObject` / `@Observable` storage.

1. **Channel-free cells store their content.** `let body: <$b/>` with a generic `<$b/>: View` slot, filled by the cell's module-level constructor function. No getter exists; body is a memberwise argument like any other field, so the view carries zero members with process — the strongest agreement with the inert-declaration law (§10.2). The generic parameter carries the concrete tree type without naming it, which is what rules out the alternatives: `some` on a stored property needs an inline initialiser, the concrete SwiftUI types are unspeakable, and `AnyView` erasure destroys the type-tree identity the framework diffs by. Reactivity is preserved because reconstruction happens in the state-owner's re-render.
2. **Channel-owning cells have exactly the one-application getter.** The framework's contract is to re-request `body` on state change *without* reconstructing the struct — that is what `@State` is for — so a stored body would be a frozen snapshot and the interface would never move. The floor is the η-wire: a getter that is a single call of a module-level symbol whose arguments are projections of the cell's own channels. Literals, builder content, or control flow in the getter are red. React has the identical floor hidden by syntax: a stateful component is a function the framework calls; the render arrow cannot be pre-applied.

- **The two forms together:**

    ```swift
    // ── stateless: body IS data — a memberwise slot, no getter, no process ──
    struct CloseButton<B: View>: View {
        let body: B
    }

    // the tree is defined at module level and *assigned* via memberwise —
    // the `var body = ...` form, as the constructor-function pattern
    func closeButton(_ draft: Binding<Draft>) -> CloseButton<Button<Text>> {
        CloseButton(body: Button("Close", action: closeDraft(draft)))
    }

    // ── stateful: the getter is irreducible — but reduces to one application ──
    func draftScreenBody(_ draft: Binding<Draft>) -> some View {
        closeButton(draft)
    }

    struct DraftScreen: View {
        @State private var draft: Draft

        var body: some View { draftScreenBody($draft) }   // η-wire, nothing else
    }
    ```

The standard SwiftUI discipline of few state owners and many stateless subtrees — wanted anyway for invalidation granularity — means most of the program lands on the value-like side, where body really is assigned from module level; the η-wire survives only at the demand points where the reactivity contract forces an arrow. `closeDraft` above is the module-level maker for the action: deps in, handler out.

</view-body-canon>
<bootstrap>

## 12. Bootstrap Methodology

The portable artefact is the **method**, not the rule list:

1. **Oracle corpus.** A body of code known to satisfy the grammar, against which every rule change is validated.
2. **Monotone tightening.** Each new rule's passing set is a subset of the prior passing set — constraints only shrink the space, and the oracle must remain inside it.
3. **Agent-adversarial growth.** An agent that satisfies every rule while violating intent has exhibited a non-standard model of the axioms; the gap is a missing axiom, and closing it is the next rule. The escape hatches agents actually take are the rule set's real curriculum.

Swift has no oracle yet. The bootstrap mirrors mk5a's: re-derive a small existing surface — the `VisarisUI` component set is the natural candidate, playing the role `dev/ui/react` played for `mk5a-competency` — under the draft roster of §7, let agent evasions write the missing axioms, and let the finished corpus become the oracle the Swift linter is thereafter validated against. The `dev/mobile/ios` tree serves throughout as the anti-oracle: the before-corpus whose violations the rules must provably catch.

</bootstrap>
<open-problems>

## 13. Open Problems

1. **The naming residue.** Smaller than in TS (§4.2) but not empty: type names and internal property names remain authorial. The procedure stands — one-way, injective anonymisation, then agent rename from realised usage, re-fired at each fold/relocation event — but its trigger mechanics (what counts as a fold event under SPM target sharding) are undesigned.
2. **Witness review of interface attributes.** Protocol conformance gives half of this natively: a requirement cannot go unimplemented. The other half — declared surface the implementation accepts but never honours, or requirements no consumer uses — still needs the linter (the TS side has the same item on its backlog).
3. **The finite/infinite Π discriminator.** The TS criterion (a signature needing a complete conditional is a finite Π; refine-or-reject conditionals stay infinite) needs its Swift analogue: presumably owned-enum `switch` marks the finite side and generic refinement the infinite side, but the boundary cases — existential narrowing, generic overload resolution — are unexplored.
4. **Macro trust.** §6's generated-then-checked step concentrates the spec-table discipline in macros whose own output must be reviewable. Whether macro expansions belong inside the lint surface (linting the emitted code) or outside it (trusting the macro as platform) is undecided.
5. **The reference-type disposition.** §9.6 closes the channel set and sanctions actors, but the `class` ruling itself — value-by-default, classes boundary-only, actors as the sole shared-mutation form, the `@Observable` question — is a canon choice only the author can make; the anti-oracle's seven `@unchecked Sendable` classes make it the port's most consequential open ruling.

</open-problems>
<corrections>

## 14. Corrections

The port assumes the latest Swift toolchain (6.4, WWDC26); the provenance NOTE's premise — no literal types, no type-level computation — does not hold on it.

<toolchain-corrections>

### 14.1. Toolchain Corrections

| Claim above | Correction on the current toolchain |
|---|---|
| "Swift has no literal types" (provenance NOTE, §6) | Integer generic parameters (SE-0452) put literal integers in the type language: `InlineArray<5, T>` is a fixed-arity positional cell with its arity in the type. Duplicate enum raw values are a compile error — native literal-collision detection. Macros validate literals at expansion. The loss narrows to non-integer scalars. |
| "Type-level computation is lost" (§6) | Parameter packs (SE-0393 ff.): `repeat each` is type-level map over positions; conditional conformances and same-type requirements are a *checked* tier below macros. Macro expansions are themselves lintable source, so the generated-then-checked trust step collapses to linting the expansion. |
| "No per-file import discipline inside a module" (§6) | `package` access (SE-0386) and access-scoped imports (SE-0409) give intermediate boundaries; more to the point, the intra-module reference graph is lint-computable from name resolution, so the shared-root and relocation laws port as pure name-graph rules. SPM sharding remains available for compiler-forced `internal` memberwise — an optimisation, not the remedy. |
| "cells become structs at any conformance boundary" (§6) | Tuple conformances (SE-0283: Equatable, Hashable, Comparable) narrow the loss; verify toolchain status before leaning on it. |
| Result builders appear only as a lint target (§9.7) | Builder *authorship* is enforcement-by-construction: an org builder omitting `buildOptional` / `buildEither` makes conditional content unspellable in body positions — the same move as the platform-supplied tsconfig. |
| Positional projection re-enters names at boundaries (§6) | KeyPaths are checked, first-class, `Hashable` projections — the principled-choice instrument over named products. |

</toolchain-corrections>
<over-claim-corrections>

### 14.2. Over-Claim Corrections

1. **Strict concurrency is not effect typing.** `Sendable` and actor isolation prove data-race freedom only; a synchronous print, defaults-store write, or singleton mutation is invisible to every checker §5 lists. Theorem 2 — effect syntax as a lossless code — remains a lint obligation in Swift almost exactly as in TS.

2. **§4.3 is inconsistent with §10.1 and §10.2 as written.** A `callAsFunction` body is term content on a declaration (the class the inert-declaration law bans) and is never in the compared form (the fingerprint is body-blind), so reification alone gives unique name-to-value, not the Final Lint's type-to-implementation. Resolution: the §11 η-wire generalises — a `callAsFunction` body shall be a single application of a module-level stage. With that law the three sections compose.

3. **§10.3's locality has an unstated premise.** Extensions and retroactive conformances change a declaration's conformance set — hence its fingerprint — non-locally. Extension discipline (conformances at the declaration site; `@retroactive` boundary-only, per SE-0364) is a premise of the amortized theorem, not an optional roster row.

</over-claim-corrections>
<roster-addenda>

### 14.3. Roster Addenda

| Swift form | Disposition | TS ancestor |
|---|---|---|
| function overloading | banned — one name, one signature | `no-overloads`; the unique-inhabitant programme |
| default parameter values | banned | `valid-type-params` (declared defaults) |
| unconstrained generic parameters | banned — every parameter bounded | `valid-type-params` (unbounded) |
| bare `typealias X = Y` | banned | `no-identity-alias` |
| custom property wrappers | boundary-only — channel minting by declaration; `didSet` by other means | closed channels (§9.6) |
| `nonisolated(unsafe)` | boundary-only, ADR-gated | channel-decidability escape hatch |
| `Mirror` / runtime reflection | banned | structure-inspection side channel; string opacity (§9.2) |
| extension adding a conformance outside the declaration file; `@retroactive` | banned / boundary-only | §10.3 premise; `boundary-wraps-external` |
| `guard let` absence elimination | sanctioned — the optional-chain rewrite verbatim: guard absence first, access is total on the present value | `no-banned-terms` (optional chain) |
| `guard` as a general early return | banned | `term-anf` one-conclusion (E4) |

</roster-addenda>
<direct-ports>

### 14.4. Direct Ports Omitted from the Roster

The TS rule inventory, checked row by row against §2–§10, leaves the following directly portable rules unplaced. None requires macro or type-checker integration; every row is SwiftSyntax-decidable per write.

| TS rule | Swift port |
|---|---|
| `complexity` (budget `2`) | at most one decision per function — `if` / ternary / `&&` / `\|\|` / `guard` condition each count. An exhaustive `switch` over an owned enum counts as one eliminator, not one per case: it is the sanctioned data-shaped elimination of §5, and per-case counting would tax exactly the form the port prefers. The §9.7 builder budget presupposes this rule. |
| `max-len` (`80`) | `80` columns, verbatim. |
| `indent` (`4`) + `max-indentation` (`12`) | four-space indentation; twelve leading spaces cap (three levels) — the unit-decomposition forcing function, verbatim. |
| `term-anf` — one conclusion (E4) | a block body concludes exactly once, with its final `return`; any earlier `return` is a second conclusion. Single-expression bodies take Swift's implicit return (the collapse arm). Composes with §14.3: `guard let` is the sanctioned absence eliminator, `guard`-as-general-exit is the banned early conclusion. The §5 wire forms are exempt as in TS. |
| `term-anf` — ANF argument positions (P4) | call, binary, and decision expressions banned in argument positions — name the operand, pass the name; binaries never nest inside binaries. The term twin of the §10.2 ANF field law. |
| `jsx-depth` (≤ `2`) | builder content in a `body` nests at most two levels; deeper trees split into named child views. Gives §9.7's depth cap its number. |
| `typedef` / `binding-form` (E1, annotation) | every binding is annotated with a declared type name; inference-only bindings banned. Role types (§6) supply the names. |
| `binding-form` (E1, non-const) | local and stored `var` banned outside declared cell forms (actors, `@State`, `~Copyable` typestate cells) — mutation flows only through channels. Slot mutability is already fingerprint structure (§10.1). |
| `array-type: generic` | one spelling per former: `[T]`, `[K: V]`, `T?` sugar banned in favour of applied names (`Array<T>`, `Optional<T>`; `Dictionary` is banned regardless). The §10.1 fingerprint needs one spelling per form; this closes the sugar the ANF field law alone does not reach (signature positions). |
| `valid-tuple` (T6, named members) | labelled tuple elements banned — a named product is a struct; positions stay positional. |
| `valid-union` (T5, underfilled) + `no-identity-alias` | single-case enums: payload-less legal only as the phantom axis markers of §10.2 and §16; a payload-carrying single-case enum is an identity wrap — reference the payload type. |
| `no-banned-terms` (optional chain) | `?.` banned outside the boundary class — guard absence first; access is total on the present value. Completes §9.1 and the §14.3 `guard` rows. |
| `valid-fn-type` (void codomain) | `-> Void` legal only in the sanctioned wire forms of §2 theorem 2 and §5; elsewhere the codomain carries data. Pairs with the existing `@discardableResult` ban. |
| `no-banned-terms` (IIFE) | immediately-applied closures `{ … }()` banned — name the construction as a module-level function and apply it. §10.2 already kills the stored-default habitat; this closes the expression position. |
| `no-banned-terms` (`.bind`) | method references as values (`self.method`, an applied `Type.method`) banned — receiver capture is a closure by other means; stage the dependency explicitly. |
| `ban-ts-comment` + `eslint-comments/no-use` | tool-suppression comments banned — `swiftlint:disable`-class directives, `@available` misuse as silencing, and the port's own directives alike; there is no inline opt-out. |
| `provenance-comments` (D11) | ports verbatim — the same marker classes (tickets, stage narration, authorship, tracker keys) over comment trivia. |
| `no-unused-vars` | unused declarations and bindings are findings, not warnings — the compiler's diagnostics promoted to the gate. |
| `refine` (G7) | a generic constraint wider than every observed instantiation is a finding: refine to the observed set or write one wide witness. Rides the same whole-program index as §10.3. |
| T1 strata + E2 prefix folder | the unit-layout laws port as file classification within a target: declaration-class files (a type stratum carrying only type declarations; a const stratum for literal consts, upper-snake named), and duplicate basename prefixes enclosed in their single prefix folder. Orthogonal to §6's sharding — these are lint rows at any target granularity. The I/T name prefixes themselves do not port (§4.2: stratum membership lives in file class, not in names). |

> [NOTE:] `explicit-function-return-type` needs no row: Swift `func` declarations carry their return types natively, and inline closures are already quarantined.

</direct-ports>
</corrections>
<type-layer-decidability>

## 15. The Decidability Premise for the Type Layer

Swift generics are formally undecidable: protocols with associated types plus same-type constraints encode finitely-presented monoids, and type equivalence reduces to the word problem (Pestov). The compiler's answer — the Requirement Machine — is Knuth–Bendix completion: equivalence decided by rewriting to canonical forms, grown by closing counterexamples. That is the `canonicalise` methodology executed inside the compiler, and the strongest available precedent that canon-by-rewrite works at scale.

Consequence: the lint grammar must admit only a decidable protocol fragment — constructive elimination's judgment applied to Swift's own type layer — or §10's canonical-form machinery inherits an undecidable input language. §13 item 3 also partially resolves: finite Π is the owned or `@frozen` enum with `CaseIterable`, whose `allCases` order is the declaration-ordered key tuple (the choice-function discipline, native); infinite Π is generic refinement over packs. In Swift the boundary is *declared*, not inferred — stronger than the TS criterion it ports.

</type-layer-decidability>
<typestate-canon>

## 16. The Typestate Canon

Typestate is utilised in Swift and is unavailable in TypeScript — the first judgment that *upgrades* rather than ports: a family of would-be lint rows becomes type definitions the checker enforces.

1. **Mechanism.** State-indexed generics over uninhabited marker enums; `~Copyable` cells; `consuming` transition methods returning the successor state's type. Fallible transitions return owned-enum sums of successor typestates (noncopyable payloads per SE-0427), eliminated by the exhaustive `switch` — the constructive eliminator again.

2. **Precision — amends §5's linearity bullet.** The compiler enforces *at-most-once*: no double transition, no stale-state use. *Exactly-once* — the leak half of arm/disarm — is not type-level: it is a trapping `deinit` (runtime) or a lint row. Affine, not linear; "cannot desync, double-arm, or leak" over-claimed the third verb.

3. **Why TypeScript cannot.** No consumption: the predecessor binding remains alive and well-typed after a transition, and retiring it is alias analysis. The TS dialect's own laws (no closures, ANF, `const`-only) would make an affine *lint* decidable — recorded, unratified, as §17 row 9.

4. **The detector.** §9.3 one level up: `var state: <$enum/>` plus methods guarding on it is a hidden typestate — a state machine encoded in values instead of types. The rewrite is prescribed: hoist the state to a generic parameter; transitions become consuming methods. The markers are the §10.2 declared-axis mint, so states enter the fingerprint's compared form.

5. **Composition.** `sending` (SE-0430) carries consumed transitions across actor and task boundaries, so typestate survives concurrency hops.

6. **Boundary.** Model and resource layer only. SwiftUI views are copyable by design and re-instantiated by the framework; the §11 view-body canon is unchanged; tokens flow through view actions and never into stored view state.

7. **Anti-oracle targets.** The nine-optional `PersistedWizardSelection` telescope becomes a staged wizard typestate carrying exactly the fields that exist by each stage; the offline draft lifecycle becomes `Draft<Editing> → Draft<Queued> → Draft<Flushed>` with consuming flush (idempotency by construction); the `tokenProvider` optional-closure channel becomes `Session<Unauthenticated> → Session<Authenticated>` with `401` recovery as a declared transition; the finalise compare-and-set becomes a one-shot consuming token, double-finalise unrepresentable.

The residue left to the linter is exactly two edges: the relevance half of item 2, and the detector of item 4 that forces code into the form at all.

</typestate-canon>
<ts-linter-pending-modifications>

## 17. Footer — Pending Modifications to the TS Linter

Recorded 2026-07-10. These rows amend `org-platform/linter-ts` and the mk5a dialect, not the port.

| # | Modification | Class | Status |
|---|---|---|---|
| 1 | Uniqueness of function type aliases — the unique Π-inhabitant programme: parameterise step families over the literals they test (`TIsNodeStep<"BarBarToken">`); composites in union form (with type-level `is` predicates) or mapped form `{[k in T (as R<k>)]: V<k>}` keyed by tuple-defined domains | new lint | ratified; implementation feasible now |
| 2 | Relax the conditional-type restraint over generic tuple/array parameters — complete conditionals (false branch definable) licensed there; brings numeric decidability near the string regime; conjecture: complete conditional ⇒ finite Π | modification (`constructive-elimination`) | ratified; paired with row 1 |
| 3 | Type-level `is` predicate enforcement — unions plus ternaries as type-level narrowing, in place of dispatch at the type layer | new lint | stated |
| 4 | Shared types defined at the shared root — a type used by multiple units is declared at their common ancestor, never imported sideways between siblings (recursive-import guard) | new lint | stated |
| 5 | Comments must carry a codetag — the markdown callout constraint applied to source comments | new lint | idea |
| 6 | Deprecate the `value=` index channel on non-form components in the mk5a dialect (the `Number(props[0].value)` decode through `ButtonHTMLAttributes`) | dialect ruling, then lint | probable |
| 7 | Narrow the insufficiently-wide mk5a boundary interfaces | corpus fix | acknowledged; minor |
| 8 | `cell-form` and `mutation-form` — incorrect and unprincipled; remain unwired, to be deleted, never revived | deletion | ruled |
| 9 | Affine-reuse lint — a binding passed to a consuming-marked stage is never referenced again; decidable under the dialect's no-closures, ANF, and `const`-only laws (§16 item 3) | new lint | noted; unratified |

</ts-linter-pending-modifications>
<ts-lint-initial-fixes>

## 18. TS-Lint Initial Fixes

The TS linter works well as it stands. Of the §17 rows, exactly two are in scope for the first execution pass; every other row is deferred — do not implement, prepare, or partially scaffold them.

1. **§17 row 4 — shared types at the shared root** (new graph lint). A type declaration imported by more than one unit shall be declared at the nearest common ancestor of its importers; a sideways import between sibling units is the finding. Implement it in the house grammar — its own rule directory, a `TRuleStep` emitting the standard finding tuple — and wire it beside `dedupe` / `unify` / `totality` / `refine` in the graph batch.

2. **§17 row 8 — delete `cell-form` and `mutation-form`.** Remove the two rule directories and their commented-out wiring in the CLI. They are ruled incorrect and unprincipled: no replacement, no revival.

</ts-lint-initial-fixes>
<next-steps>

## 19. Next Steps

<phase-1>

### 19.1. Phase 1 — TS Linter Modifications

Execute §18. The working process:

1. The existing gate applies throughout: every file write or edit runs the currently built linter — stale with respect to the rule under construction, and binding regardless.

2. After a rule lands, rebuild the linter and run the rebuilt lint over the whole of `linter-ts/src`, resolving every finding it reports — the new rule's first corpus is the linter itself, and the phase completes when the rebuilt lint is green over its own source.

</phase-1>
<phase-2>

### 19.2. Phase 2 — Swift Linter and Probe Application

1. **Build the initial Swift linter**: the §7 roster with the §14.3 and §14.4 addenda as the seed rule set. Self-conformance is explicitly not required — the artefact is a bootstrap, to be rewritten under its own law later, at the author's signal only.

2. **Enumerate the component surface.** Survey the components used in `dev/mobile/ios` and `dev/ui/swift`; enumerate each component's properties and behaviours — exhaustively where feasible — and flag every behaviour anticipated to be hard under the lint.

3. **Derive the minimal probe set.** Select the smallest set of components such that every enumerated behaviour — the hard ones above all — is exhibited by at least one member. Record the enumeration and the covering derivation in-tree so coverage is auditable.

4. **Build a small application from the probe set**, written under the Swift lint, using only SwiftUI for UI — no UIKit, and no UIKit wrapping. What the application does is the builder's choice and carries no weight: the deliverable is the behaviour coverage under the lint, not the application's use. The finished corpus doubles as the §12 oracle seed — the reference compliant codebase — and as the first drafts of the `dev/mobile/ios` and `dev/ui/swift` component re-implementations.

</phase-2>
</next-steps>
<member-eta-law>

## 20. The Member η-Law

Ratified 2026-07-16. §10.2's inert-declaration law extracted `init`; §14.2 correction 2 extended the extraction to `callAsFunction`. Both are instances of one law, stated here in full generality.

<member-law-statement>

### 20.1. The Law

A type member with a body is legal only when a declared conformance forces that member's name to exist, and the body is a single application of a module-level function to `self` or its projections — the η-wire of §11, generalised from `body` to every member class. Members not forced by a conformance are banned — not rewritten as wires, banned: the module-level function *is* the unit, and dot-syntax convenience carries no proof content. An extension adding a bodied member is the same escape hatch one door over and carries its own roster row, extending §14.2 correction 3's extension discipline from conformances to bodies.

</member-law-statement>
<extraction-totality>

### 20.2. Extraction Is Total

A method is the curried presentation of a module-level function with a distinguished first argument — `S.m` already has type `(S) -> (Args) -> R` — and struct dispatch is static, so uncurrying loses nothing semantically and costs nothing at runtime. The residue Swift genuinely forces into member position is finite:

1. **Conformance requirements** — `body`, `makeBody(configuration:)`, protocol methods, subscripts, operators, the `ExpressibleBy*Literal` initialisers §10.2 already exempts. Each takes the η-wire form.
2. **Channel storage declarations** — `@State` and actor stored state are shape, not process; they live in the fingerprint and carry no body.
3. **The §16 typestate `deinit` trap** — the one forced body outside conformance; satisfied as a single application of a module-level trap function.

Corollary amendment to §16 item 1's spelling: consuming transition *methods* become module-level consuming functions (`queue(consume draft)` rather than `draft.queue()`); the typestate content is unchanged, and a transition returns to member position only as an η-wire where a protocol requires the name.

</extraction-totality>
<eta-premise-of-amortized>

### 20.3. The Law Is a Premise of §10.3

The §10.1 fingerprint is body-blind, and member bodies are exactly the term content the compared form cannot see: two fingerprint-identical declarations carrying different method bodies would be shape-equal yet not interchangeable, and the amortized theorem's conclusion fails. Like the extension discipline of §14.2 correction 3, the member law is an unstated premise of §10.3 — surfaced here and promoted from preference to premise.

</eta-premise-of-amortized>
<cell-surface>

### 20.4. The Cell Surface — Reads Are η, Writes Are Commit

Declared cell forms own the one member class the η-form does not cover: writes. On a cell, the member surface is the channel's operation set, and each body is either the **η-wire** (one application, returned) or the **commit-wire** (one assignment of one application to the cell's own storage — `state = f(state, args)`, the §21 commit statement in member position). §11's two view forms become instances of the same law: the channel-free view carries no process members at all (its body is stored data); the channel-owning view carries exactly the η-wire getter; actors take the commit-wire. Every member body in the legal language is at most one application.

</cell-surface>
<member-payoff>

### 20.5. Payoff and Roster Addenda

The term population becomes a flat module-scope name graph: the §10.3 machinery covers terms as it covers types, the member check is a single syntactic judgment (is this body one application, or one commit, of a module-level name), and every analysis — dedupe, anti-unification, complexity, `term-anf`, the unique-Π programme — runs over one uniform population with no descent into declarations. §14.4's `.bind` row resolves by depopulation: with no interior methods there is no receiver to capture; the row survives as a guard.

| Swift form | Disposition | TS ancestor |
|---|---|---|
| member function or computed property not forced by a declared conformance | banned — the unit is the module-level function | inert declarations (§10.2); the no-closures law |
| conformance-forced member body | η-wire — single application of a module-level function | §14.2 correction 2, generalised |
| cell-member write | commit-wire — one assignment of one application to own storage | the two effect shapes (§2 theorem 2); binding-form (§14.4) |
| extension member with a body outside the η-wire class | banned | §14.2 correction 3 |
| `mutating` member | banned — `inout self`, per the mutation canon (§21) | `binding-form` (E1, non-const) |

</member-payoff>
</member-eta-law>
<mutation-canon>

## 21. The Mutation Canon — Mint and Publish

Ratified 2026-07-16. The candidate boundary considered first — endomorphisms as content, `inout` as the commit at a channel — does not survive scrutiny: the two forms are one operation, so the non-arbitrary cut lies elsewhere, between minting and publishing.

<inout-is-a-spelling>

### 21.1. `inout` Is a Spelling, Not an Operation

The language defines in-out passing as **copy-in/copy-out** (call-by-value-result): the argument's value is copied in, the body works on the copy, and the copy is assigned back at return. In-place mutation is explicitly an optimisation, and the law of exclusivity (SE-0176) exists to make the optimisation unobservable. `f(&cell)` therefore *is* `cell = f(cell)` by definition. The behaviours that could distinguish the spellings in unrestricted Swift are each already unrepresentable in the dialect: aliased access to the original during the call (exclusivity — compile-time for locals, a trap for globals), closure capture of the `inout` binding (the closure quarantine), `didSet` firing on copy-back (§10.2 row). A distinction carrying zero information in the legal language is deleted by the valid-quotient principle — one spelling per form, the §14.4 sugar discipline applied to parameter passing. **`inout` is banned in the interior language.**

Independently, form-codes-semantics convicts the spelling: an `inout` signature declares that the function participates in a timeline without naming whose — an *anonymous channel parameter*, precisely the unrostered cross-unit flow §9.6 exists to close. Either the function is pure and the spelling lies about its effect class, or it genuinely wants a channel and shall take a named roster member.

</inout-is-a-spelling>
<mutation-canon-statement>

### 21.2. The Canon

1. **Functions are uniformly pure.** The surviving parameter-mode axis is `borrowing` (default) versus `consuming` — an ownership distinction (who pays for the copy), never an effect distinction; a consuming function is still pure. Transition content is `(S, Args) -> S` at module level, `consuming` where ownership transfers; §16's transitions already have the shape.
2. **Mutation is a statement class, not a function class.** The only mutation in the legal language is the **commit statement**: an assignment whose left side roots in a declared cell form. Its right side is a single application by the ANF rows already in force (§14.4 E4/P4). Minting is the function's business; *publication* is the statement's.
3. **The boundary is observational, not stylistic.** A mint with no publish is invisible to every other unit; a publish changes what every observer of the channel sees next — SwiftUI invalidation, actor readers. The commit set is exactly where the program's time enters, and the check stays syntactic: the left-hand side's root.

</mutation-canon-statement>
<temporal-fiat-nominality>

### 21.3. Temporal Fiat-Nominality

§4.1 bans identity minted by declaration at the type layer; the same ban applies to time. A `var` local is fiat identity-over-time — an unregistered timeline minted by declaration. Declared cells are the sanctioned timeline mints, each with a defined observer set. §14.4's binding-form row was this law's shadow; the canon states it directly: identity-over-time, like nominal identity, is earned at a rostered declaration.

</temporal-fiat-nominality>
<mutation-performance-residue>

### 21.4. Performance and Residue

The copy-on-write rationale for in-place spellings dissolves on the assumed toolchain: `cell = f(consume cell)` transfers ownership, and the uniquely-held buffer mutates in place. `~Copyable` needs no exception — consuming transitions mint new bindings; no `var`, no `inout`; §16 is unchanged. The affine dividend rides along: `let s2 = advance(consume s1, step)` is §17 row 9's affine-reuse discipline compiler-checked — the TS side needs a lint for what `consume` gives natively. The residue is interop: stdlib and Foundation signatures that demand `&`, and `withUnsafeMutableBufferPointer`-class in-place work for a *measured* hot path — boundary-only.

| Swift form | Disposition | TS ancestor |
|---|---|---|
| `inout` parameter on an interior function | banned — copy-in/copy-out sugar; an anonymous channel | one spelling per form; closed channels (§9.6) |
| `inout` at interop signatures; unsafe in-place buffer work | boundary-only, measured-hot-path ADR | boundary quarantine (§2 theorem 4) |
| `borrowing` / `consuming` parameter modes | sanctioned — the ownership axis, never the effect axis | §16; affine reuse (§17 row 9) |

The §20.5 and §21.4 rows join the §19.2 phase-2 seed rule set.

> [NOTE:] The commit statement needs no roster row of its own: an assignment whose left side roots outside a declared cell is already unrepresentable under §14.4's binding-form row — the commit form is induced, not imposed.

</mutation-performance-residue>
</mutation-canon>
<macro-policy-and-successors>

## 22. Macro Policy and Open Successors

Ratified and recorded 2026-07-16.

<macro-policy>

### 22.1. Macro Policy (Ratified)

Org-authored macros only, and only where hand-written forms are untenable. §13 item 4 narrows accordingly: with every macro in-house, the generated-then-checked trust step of §6 reduces to linting the org's own expansions (§14.1), and the candidate inventory stays minimal — case-path/prism derivation (§22.2) and the macro-derived total table of §5.

</macro-policy>
<scoping-algebra>

### 22.2. The Scoping Algebra (Open)

Feature composition is a state lens paired with an action prism: the lens is a `KeyPath` (§14.1's principled projection); the prism's embed half is the case constructor and its extract half a total `switch` returning `Optional` — honest partiality, eliminated by `guard let`, the §9.2 codec-pair discipline applied to enum cases. The combinator family (`scope(keyPath, prism, childEndo)`) composes a child endomorphism into a parent endomorphism and is derivable in pure Swift. Open ruling: prisms hand-written as codec pairs, or the first org macro.

</scoping-algebra>
<effect-canon-pending>

### 22.3. The Effect Canon (Open)

§5 and §9.6 sanction the effect wires but never fix which trigger class takes which form. The §11 treatment applied to effects: a finite roster of effect wire forms keyed by trigger class — lifecycle (`.task`), state-transition (`.onChange`), user event (the §2 Kleisli stage) — each concluding in a §21 commit statement, cancellation riding `.task(id:)` identity. Section-sized; pending drafting.

</effect-canon-pending>
</macro-policy-and-successors>
<choice-canon>

## 23. The Choice Canon and Port Corrections

Recorded 2026-07-25, from the first full pass of the §7 roster and a one-level §10.1 fingerprint over the post-TCA corpus (`dev/library/application-swift`, `dev/ui/swift`, `dev/library/ontology-swift`, `dev/mobile/ios`), and from the axiom-of-choice question that pass forced. §23.1–§23.3 amend §5; §23.5 amends §9's decidability promise and §3's inverse proportionality.

<choice-claim-narrowed>

### 23.1. §5's Choice Claim Is Narrow

§5 holds that the finite Π and its choice function are native, on the ground that `CaseIterable`'s `allCases` is declaration-ordered. That is sound, and it is not AoC at all — a declared enumeration is an explicit rule, statically known and canonical, exactly the status the TS side gives a tuple. But it holds only over the inhabitants of a *declared finite type*. It says nothing about a `Set` or `Dictionary` **value**: an arbitrary finite subset minted at runtime, whose element type is typically a `String` wrapper and so neither is nor can be `CaseIterable`. Every choice violation in the corpus lives on that second side. The claim shall be read as scoped to declared-finite types, and the correspondence with the TS criterion stated outright:

| TS | Swift | choice |
|---|---|---|
| union member; mapped-type key | `Set<T>`, `Dictionary<K, V>` value | none — unordered |
| tuple; array | `Array<T>`; `CaseIterable` enum | free — a distinguished element exists |

`Set` is the Swift spelling of the union key set, not of the tuple. The `linter-ts/TODO` §Final Lint criterion — that tuples and arrays "provide us a principled way to pick items with no context of the contained terms" while unions and mapped keys do not — ports unchanged, with `Set` and `Dictionary` on the unpickable side.

</choice-claim-narrowed>
<quotient-argument>

### 23.2. The Ground Is the Quotient, Not the Hash Seed

§5 justifies the iteration ban by hash-seed randomisation. That is the wrong register: it is a contingent implementation detail, and a toolchain that stabilised the seed would leave the ban's real content untouched — the program would report the *same* arbitrary element every time, and stable-arbitrary is still arbitrary.

The principled ground is that `Set<T>` is a **quotient**: elements are identified by a supplied `Hashable` / `Equatable` conformance and the storage is quotiented by that equivalence. Two consequences follow, and only the first is needed.

1. **The operation is not well-defined on the quotient.** A function on a quotient must respect the equivalence. `Set` iteration order is a function of hash values and insertion history, neither of which is determined by the set's value: two `Set`s that compare equal can iterate differently. So `Set.first` is not a morphism on `Set` — it is a function on the underlying storage, mislabelled as one on the quotient. This is checkable rather than foundational, and it convicts the form under classical and constructive readings alike.
2. **Choice over quotients is the dangerous half of AC.** The type-theoretic axiom of choice is a theorem — `∀x:A. ∃y:B. P(x, y)` already unfolds to a dependent function — and costs nothing. The setoid form is not provable and yields excluded middle (Diaconescu). Swift's `Set` sits on the second side. The linter therefore need not, and shall not, take a position on AC: item 1 disposes of the form before the question arises.

The sanctioned form is an **explicit choice function that respects the equivalence** — `min()` under a `Comparable` conformance, which constructs the choice rather than assuming one. Lawfulness of that conformance (a total order consistent with `==`) is asked for by the language and checked by nothing, which is exactly what §9.5's relation registry supplies: the rows compose, and *lawful* acquires content.

</quotient-argument>
<fiat-choice>

### 23.3. Fiat Choice — the Third Identity Axis

§4.1 bans identity minted by declaration at the type layer; §21.3 extends the ban to identity over time, a `var` local being an unregistered timeline. Selection from an unordered collection is the same move on a third axis: it mints a *distinguished element* by fiat, unrecorded structure introduced at the term level. What fails is not existence but canonicity — finite choice always exists, and never uniquely, so the selecting program is one of many with no principle separating them, and the unique-inhabitant programme loses its conclusion. An ordered container never invokes choice at all: it *has* a distinguished element, which is why tuples are free.

Open ruling: whether elective identity is stated as its own section beside §4.1 and §21.3, or absorbed as a §9 algebra. The content is settled; the placement is not.

</fiat-choice>
<elimination-not-container>

### 23.4. The Row Targets the Elimination Form

§7's row reads "iterating `Dictionary` / `Set` — banned". Stated over the container it is too wide, and it fights a normal form the system elsewhere commits to: a grow-only content-addressed set is the right carrier for the model's own increments, and union, membership, difference and fold are all `==`-invariant. Only *selection of one inhabitant* is the violation. The row shall be restated over the elimination form — carrying, mapping and folding a `Set` are sanctioned, choosing from one is not — which both narrows the ban and lets it survive the flattening of §23.7 rather than obstruct it.

</elimination-not-container>
<declaration-site-enforcement>

### 23.5. Declaration-Site Enforcement, and Where §3 Inverts

§9 claims every spelling in its algebras is detectable at the syntax level with no type-checker dependency. The choice row breaks that claim: `for x in expr` is syntactically identical whether `expr` is an `Array` or a `Set`, so a use-site check needs type resolution. The remedy keeps the promise by moving the check — under §10.2's ANF field law every stored position references a module-level name, so banning `Set` and `Dictionary` in stored and signature positions is a pure syntactic judgment, and an unordered collection cannot then be in scope to be eliminated. **Enforce at the declaration, not at the loop.**

§3's complement principle also inverts here, the first observed axis on which it does. §3 argues the Swift linter is smaller because Swift's checker is larger. On choice the reverse holds: TypeScript's obstruction is type-level and the checker enforces it — a union cannot be indexed, the compiler refuses — whereas Swift permits iteration of a `Set` silently, legally, with no diagnostic. Here the Swift linter must manufacture what the TS checker supplies free, and the row is *larger* in Swift. §3's inverse proportionality is a tendency, not a theorem.

</declaration-site-enforcement>
<arity-row>

### 23.6. Characterise, Don't Point — the Arity Row

The corpus supplies the canonical shape twice in one file (`WorkClosure.swift`, the dispatch-scope derivation and the attestation derivation): a *plural* fact — some subset of the required elements fails a condition — reported through a *singular* error payload, with the set iteration serving as the silent collapse. The defect is at the type layer, an arity mismatch between the proposition and its witness type, and it is §1's first principle stated as a lint: reporting one inhabitant is pointing; reporting the characterising set is characterising.

The same file supplies the licit contrast in the adjacent function: a canonicalisation that sorts a key set carries the whole set and pins only serialisation order, which is the §23.2 sanctioned form. The discriminator is therefore not whether an ordering is applied but whether the payload's arity matches the fact's — **a result or error payload shall carry the characterising set, never a witness of it.** The rewrite is a set difference and an emptiness test, shorter than the loop it replaces, so §1's valid-quotient test passes.

The hot-store rule that a phase tally "must be a set-cardinality over content-addressed sign-offs, not a simple increment counter" is the same law one domain over: a counter is a projection of a set, and storing the projection in its place is what permits a re-push to double-count. One law, three spellings — witness for set, counter for set, traversal order for graph.

</arity-row>
<mu-and-storage-normal-form>

### 23.7. Declared-μ Coincides with the Storage Normal Form

The corpus's central domain type is a nested tree — a struct one of whose stored positions is an array of itself — with no recursion marker in the corpus, which is §10.2 law 3's struct-through-container case exactly. Independently, the system's storage design commits to a flat, content-addressed model in which insertion is a containment check with no subtree tracing and no merge protocol. The client consequently re-derives the flat index by full traversal at every query — 54 call sites, three traversals for a single lifecycle lookup — re-materialising per query the normal form the storage layer treats as native.

The observation that generalises: the declared-μ form of a recursive type *is* the flat keyed representation with edges as data, so wherever a system already commits to a flat content-addressed model, §10.2 law 3 is not hygiene but **alignment** — lint law and storage design demand the same normal form, and the traversal is the standing cost of holding the other one. Where the two coincide the law should be argued from the coincidence; it is far more persuasive to an author than the cycle-detection rationale alone.

</mu-and-storage-normal-form>
<corpus-and-sequencing>

### 23.8. Corpus Refresh and Implementation Sequencing

§8.1's figures are stale, and the staleness is itself evidence. The TCA refactor relocated the application logic out of the §8 anti-oracle into a new package without reducing the retraction surface: `82` `try?` against §8.1's `84`, plus `215` `??`, `129` `guard … else { return nil }` and `92` `… else { return .none }`. Structural relocation does not discharge §9.1; only the rule does. Fresh measurements over the four source trees (~`34k` non-blank lines): `26.6%` of lines exceed the twelve-space indentation cap, `3.1%` exceed `80` columns, `30` structs are closure-only wrappers (`17` of arity one), and `329` hand-written `public init`s re-declare the memberwise initializer that §10.2 expects target sharding to supply.

§10.4's sequencing advice is confirmed in the strongest form: **build the fingerprinter first.** A one-level implementation of §10.1 over a regex parser — some sixty lines — recovered the closure-wrapper family, a same-file triplicate, and a DTO-wraps-domain trio, none of which any token-level clone detector reports. It also confirmed §10.4's prediction against itself: a two-`String` multiset bucket is noise, while a `String`-plus-`RawRepresentable` bucket is the *sanctioned* role-tagging of §6 and no finding at all. Report-tier precision really is a function of how far the role law has landed, and the detector is cheap enough to precede every other rule.

One rule trigger worth naming: the highest-yield moment for `no-dead-components` and `valid-union` (underfilled) is **immediately after a purity refactor**. Removing a mechanism leaves its type surface standing, and the states it encoded become representable but unreachable — the corpus carries a five-case phase enum with two constructible cases, a projection provably constant at `nil`, a client struct with no callers, and a blocker case with no producers but a live consumer whose rendered flag is therefore always false. An author who has just eliminated a class of unreachable *conditions* is the author least likely to notice the unreachable *declarations* left behind.

</corpus-and-sequencing>
<tightening-loop-status>

### 23.9. Status of the Tightening Loop

§12 grows the rule set adversarially without saying what its limit is. Recorded so the question is not re-opened: the programme is a fixpoint approximated from above, well-founded by §12's own monotonicity — each rule's passing set is a subset of the last, so the sequence descends and any prefix is a *sound over-approximation*, not a broken partial. Stopping early costs precision, never soundness, which is why an unbounded refinement schedule is no objection to the method.

The target is also weaker than decidability, and usefully so. What the programme needs is not a decidable sublanguage but one whose undecidable residue is **unreachable by the generator's search**; since the generators are heuristic, a rare violation no agent produces costs nothing whether or not a rule could exist for it. §12's agent-adversarial loop is therefore not an approximation to a decidability result — it is the correct method for the actual target, and the curriculum of escape hatches agents take is the real specification.

</tightening-loop-status>
<choice-roster-addenda>

### 23.10. Roster Addenda

| Swift form | Disposition | TS ancestor |
|---|---|---|
| selection of one inhabitant from a `Set` / `Dictionary` — `first`, `randomElement`, `for`-loop early exit | banned — fiat choice; not well-defined on the quotient | AoC discipline (`TODO` §Final Lint): union members and mapped keys are unpickable |
| selection mediated by a registered ordering conformance — `min()`, `sorted().first` | sanctioned — the choice is constructed, not assumed | §9.5 relation registry supplies lawfulness |
| `Set` / `Dictionary` in a stored or signature position | banned — declaration-site enforcement of the row above | §10.2 ANF field law; preserves §9's syntax-only promise |
| carrying, mapping, folding a `Set` | sanctioned — the container is not the violation | grow-only set as the model's own carrier |
| result or error payload carrying a witness of a plural fact | banned — carry the characterising set | §1 "characterise, don't point"; `valid-union` (underfilled) |
| recursive struct through a container, unmarked | banned — declared μ, whose form is the flat keyed representation | §10.2 law 3 |

</choice-roster-addenda>
</choice-canon>
<reference-type-canon>

## 24. The Reference-Type Canon

**Provisional, recorded 2026-07-31.** Not ratified: §24.2's boundary arm rests on the premise that some external framework strictly forces class inheritance with no mitigation, and that premise is under review. §13 item 5 recorded the reference-type disposition as the port's most consequential open ruling. The `class` ban of §24.1 is the author's stated direction; the *shape of its exemption* is what remains undecided, and §24.2 shall not be implemented as a lint row until it is. The observation half remains open per §24.5.

> [!!!: Provisional] Until this section is ratified, no rule in `linters/linter-swift` enforces it. §24.2 in particular may collapse: if no external API strictly forces inheritance in a pure-SwiftUI Swift 6 target, the correct form is a flat ban with an ADR-gated escape, and the `interfaces` file class earns no standing exemption.

<reference-type-ruling>

### 24.1. The Ruling

`class` is banned in the interior language. Value types carry data, actors carry shared mutation, and the §9.6 roster carries every cross-unit flow, so a reference type supplies nothing the roster does not already supply — it only adds an unrostered identity-over-time, which §21.3 already bans on the temporal axis. A class declaration is legal solely in the boundary file class of §2 theorem 4, and only where an external framework's inheritance requirement is the constraint being wrapped.

</reference-type-ruling>
<reference-type-boundary-form>

### 24.2. The Boundary Form Is the `interfaces` File Class

The author's statement of the exemption fixes its shape: framework-forced inheritance is an external constraint, and the program interfaces into it as a single well-formed node, explicitly constrained and semantically notated. That is the `linter-ts` `*.interfaces.ts` file class, and it ports by file classification per §14.4's T1 row, not by name prefix per §4.2.

- **The boundary spelling:**

    ```swift
    // <$name/>.interfaces.swift — the only file class admitting a class
    final class WorkIdGoldenVectorTests: XCTestCase {
    }
    ```

§2 theorem 4's existing constraint governs the arm unchanged: the boundary declaration wraps the external type and may not add members absent from it. A class that inherits nothing external is not a boundary form and is banned wherever it sits.

</reference-type-boundary-form>
<reference-type-efficiency>

### 24.3. The Efficiency Objection Does Not Survive §21.4

The standing objection to a value-only language is copy cost. §21.4 already retired it for the mutation canon and the same argument discharges it here: `cell = f(consume cell)` transfers ownership and the uniquely-held buffer mutates in place, so the copy the objection assumes is not performed. The residual case a class genuinely serves is the identity-bearing shared graph — caches, observers, mutable stores — and §5 and §9.6 route every one of those to an actor. A program made slower by the ban has reached for reference semantics where the roster already offered a channel, which is a design defect and not a cost of the constraint. §1's valid-quotient test therefore passes: the ban removes a degree of freedom carrying no domain information, and the program gets shorter.

</reference-type-efficiency>
<reference-type-corpus>

### 24.4. Corpus Evidence

Measured 2026-07-31 over the four source trees, excluding build and checkout segments:

|observed|count|
|---|---|
|`class` declarations|`6`|
|`actor` declarations|`17`|
|`@unchecked Sendable`|`0`|

The ruling is far cheaper than §13 item 5 assumed, on two counts. First, the `@unchecked Sendable` surface that item 5 names as its evidence — the anti-oracle's seven classes — measures zero: the TCA refactor eliminated it, and §23.8's warning that structural relocation does not discharge a rule does not apply, because the escape hatch itself is gone rather than relocated. Second, three of the six classes are `XCTestCase` subclasses and land in the §24.2 boundary arm; only three interior sites are affected. The actor count exceeding the class count by nearly three to one is the roster already carrying the load the ban assumes it can carry.

</reference-type-corpus>
<reference-type-open>

### 24.5. What Remains Open

§13 item 5 bundles four questions. This section rules the first two — value-by-default, and classes boundary-only — and leaves the `@Observable` question open, since `@Observable` and `ObservableObject` are class-only and their disposition follows a production ruling not yet made. Until it is made, an observation class is banned by §24.1 with no exemption, and no rostered exception is written for it: the resolution shall be an amendment here, never a silent hole in the ban.

</reference-type-open>
<reference-type-roster-addenda>

### 24.6. Roster Addenda

| Swift form | Disposition | TS ancestor |
|---|---|---|
| `class` declaration in the interior | banned — value types carry data, actors carry shared mutation | no fiat nominality (§2 theorem 5); closed channels (§9.6) |
| `class` required by an external framework superclass | boundary-only — the `interfaces` file class, wrapping the external type | boundary quarantine (§2 theorem 4); `boundary-wraps-external` |
| `ObservableObject` conformance | banned — a class by construction, with no exemption pending §24.5 | closed channels (§9.6) |
| class inheritance between two owned types | banned — no owned superclass exists to inherit from | no fiat nominality (§2 theorem 5) |

</reference-type-roster-addenda>
</reference-type-canon>
</swift-lint-port>
