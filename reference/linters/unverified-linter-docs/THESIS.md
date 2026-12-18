<linter-thesis>

# From structural discipline to inevitable implementations

Research thesis on the TypeScript linter, inspected and experimentally studied on 23 October 2026.

<abstract>

## Abstract

This linter is an attempt to change the economics of writing programs with language models. Instead of asking a model to remember every convention, recognize every distant duplicate, and reason correctly about every interaction, it restricts the language in which the model can express an implementation. Small named functions, explicit domains, disciplined staging, named type structure, and reusable families make more of the program available to deterministic analysis. The desired endpoint is stronger than ordinary type safety: refine a specification until little or no implementation choice remains, and recognize equivalent constructions so that an existing implementation can be reused.

The most promising foundation is structural composability. The complexity bound, closure discipline, and administrative normal form expose a graph of small computations. Rich types can then describe the edges, preserve correlations, and progressively constrain what each vertex may do. Semantic equivalence becomes tractable for selected fragments of that graph. This is a credible research programme without claiming a decision procedure for arbitrary TypeScript.

The current implementation already enforces substantial parts of that structure. It does not yet establish the full semantic ambition. Experiments find admitted examples with distinct functions sharing a signature, key-dependent syntax whose dependency disappears on evaluation, colliding key remaps, and identity-shaped functions that perform external effects. These are useful observations about the gap between the grammar and its intended interpretation. They are not reasons to abandon the restriction strategy.

The initial empirical notebook contains 30 isolated cases: all typecheck; 18 pass lint, 11 receive findings, and one crashes the checker. Six accepted cases also have executed witnesses. Later experiments test pure-program construction, dependent operation correlation, and compiled TypeScript transitions against actual runtime observations. The current results and explicit limits are in [PURE-EFFECTS.md](PURE-EFFECTS.md). Earlier Lean notebooks remain mathematical background; without a connection to the TypeScript implementation, they do not validate the linter or its proposed replacement rules.

The later generator representation now passes the complete existing linter and an additional source purity/recursion checker. It also supplies a sharper counterexample to uniqueness: the same accepted types admit a queue-reordering implementation that disagrees with the native reference. This identifies a missing specification relation, FIFO order, after meaningful domain and phase refinements have already succeeded. Separate source-connected experiments cover bounded generator composition and the archive producer's mutable callback. Their progress and remaining limits are recorded together, rather than treating successful compilation as proof of the intended behaviour.

</abstract>
<reading-guide>

## 1. Evidence and reading guide

This document is the argument. The companions retain the detail needed to challenge it:

- [RULE-CATALOGUE.md](RULE-CATALOGUE.md) describes all 37 current rule families, native diagnostic codes, CLI filtering, and ESLint rules.
- [CORPUS-STUDY.md](CORPUS-STUDY.md) follows actual SWR declarations into their implementations and consumers, including meaningful and decorative uses of the same patterns.
- [EXPERIMENTS.md](EXPERIMENTS.md) records isolated TypeScript and full-linter experiments, accepted examples, rejected controls, and checker failures.
- [PROOFS.md](PROOFS.md) retains the historical [Lean notebook](proofs/LinterProofs.lean), its assumptions, and the missing TypeScript correspondence.
- [PURE-EFFECTS.md](PURE-EFFECTS.md) is the current research direction: pure application implementations, checked computation descriptions, pure internal interpretation, and a sealed external driver. It records concrete TypeScript attacks and outstanding implementation obligations.
- [EFFECT-GRAMMAR.md](EFFECT-GRAMMAR.md) retains the earlier inference-only candidate and its stage, alias, and scheduling analysis. Its admission policy was insufficient: describing possible impurity did not prohibit unnecessary impurity.
- [SOURCE-SNAPSHOT.json](SOURCE-SNAPSHOT.json) identifies the inspected local sources by revision and content hash. The working trees contain pre-existing changes; a commit identifier alone would not identify this study's inputs.

There are four evidence levels. An **implementation observation** describes an actual predicate in the linter. An **experiment** reports the compiler and complete linter on a retained fixture. A **mathematical result** concerns the explicitly defined model, with checked results identified by Lean declaration names. A **research proposal** is a candidate rule or theory, not existing enforcement.

The [Swift manifesto](../../../../SWIFT-LINT.prototype.md), the linter's [Final Lint discussion](../TODO), and [merge/split notes](../docs/MERGE-SPLIT-THEORY.md) explain the intention. They are valuable design records, but sometimes contain different stages of the argument or stronger claims than the current source supports. The Swift linter itself is outside this task. No linter rule or SWR application implementation has been changed for this study.

</reading-guide>
<structural-basis>

## 2. Begin with the structure of composition

An arbitrary implementation hides choices in many places: local closures, long control flow, compound expressions, inferred types, mutable state, and duplicated declarations. A model can produce locally plausible code while losing the relations between those choices. The linter's early restrictions are useful because they expose those relations in a uniform form.

The complexity limit is `2`, the usual baseline path plus one decision. Alongside the other restrictions, it pushes a function toward one small computational step. The important unit is not a line count: it is a named operation whose inputs, result, and decision are inspectable together. A decision moved into a dispatch table or a shared predicate remains visible as data or an explicit dependency.

The closure opinion is similarly about where dependencies may hide. The current dialect does not ban every semantic closure. It permits staged arrows returned directly by arrows or returns, while rejecting many nested callback forms. A declared first stage can accept dependencies and produce a second stage that accepts an event or item. The captured environment is then represented by the earlier domain instead of appearing as an arbitrary subset of a surrounding function's scope. This is a controlled form of closure conversion.

Named rest-tuple domains give those stages a common application shape. Term administrative normal form asks for intermediate computations to be named rather than buried inside arguments. Type administrative normal form gives compound types reusable names. Together these decisions make the program resemble a graph: vertices are small operations; edges carry typed results; staged edges carry explicitly introduced environments.

This yields immediate, bounded benefits even before a soundness theorem exists. A reviewer can locate what a stage depends on. A checker can inspect a relatively uniform application grammar. A duplicate detector has fewer syntactic variants to compare. A change to a shared alias affects all its consumers instead of leaving several independently copied shapes behind.

However, the bound alone cannot establish maximal composability. Splitting a function into ten fragments can increase the number of concepts a reader must remember. A closure moved to module scope can still depend on ambient state. A single opaque imported call can conceal substantial control flow. The structural foundation therefore needs a quality criterion: extraction should expose a reusable operation or a meaningful dependency, rather than merely move syntax until the complexity counter is satisfied.

One candidate criterion is the **compositional interface** of a stage: its complete inputs, result relation, possible effects, and relevant domain distinction. Two fragments with the same interface and the same normalized computation are candidates for reuse. A fragment whose only purpose is to carry a discarded witness is a candidate for removal or a more precise result type. This criterion gives the structural restrictions a semantic direction without requiring all semantic questions to be solved at once.

</structural-basis>
<implementation-pipeline>

## 3. What the implemented checker actually does

The [CLI](../src/engine/cli/cli.ts) opens `tsconfig.json` through the TypeScript native API exposed by `typescript7/unstable/sync`. The [native adapter](../src/engine/native/native.ts) retains the first returned project. Source ownership and library exclusion determine the universe available to the project analyses. This is a configured project, not every file in the repository or every external caller.

The [pipeline](../src/engine/pipeline/pipeline.ts) directly collects 18 bundles of project facts and invokes the rule families. The small `rules.ts` barrel is not the registry. Project facts are collected before findings are restricted to the requested file paths; individual rule predicates may impose narrower comparison scopes. The CLI's repeated-prefix folder rule uses the selected file set, so a scoped invocation is not equivalent to a whole-project run for every rule.

The native passes check type grammar, binding and arrow forms, correlation syntax, file roles, reuse approximations, and recursion-related shapes. Separate passes inspect comments and indentation. ESLint adds the complexity limit, restricted syntax, hooks rules, explicit annotations, and formatting. A program must satisfy their composition; a form that escapes one predicate may still fail another.

Effect exceptions are also compositional. Native findings are filtered when the finding's particular node matches `isSanctionedEffect`; `P4` has an additional tightly shaped nested-call exception. That does not exempt the entire surrounding body. Explicit-return-type messages have a separate file-and-line filter. This matters when interpreting either a suspected hole or a rejected experiment: the accepted language is the final combination of checks and filters, not the union of everything an exception recognizer can see.

The CLI does not turn its checker API usage into a full TypeScript diagnostic check. Accordingly, the experiment harness runs both `check` and `lint`, and retains their statuses separately. A crash is a checker failure, never an accepted example. A type-correct snippet with lint findings is also not evidence that the complete language admits the snippet.

</implementation-pipeline>
<grammar-payoffs>

## 4. The language being selected

The full catalogue is substantial, but its rules mostly serve six related purposes.

| Structural choice | Intended payoff | Current proof strength |
| --- | --- | --- |
| Named tuple domains, explicit bindings, staged arrows | Uniform units with inspectable dependencies | AST and checker-relative shape constraints |
| Named sums, tuples, mapped families, total fields | Put domain distinctions in shared types | Representational restrictions, with rule-specific exceptions |
| Small terms and named intermediate expressions | Expose composition and prevent hidden control | Syntactic normalization discipline |
| Literal carriage and parameter relevance | Preserve input distinctions into results | Occurrence and checker heuristics, not a complete relation calculus |
| Type deduplication, family recognition, narrowing | Reduce repeated representations and unnecessary width | Text, assignability, and observed-reference analyses |
| Boundary files and sanctioned effect forms | Keep external assumptions and effects inspectable | Structural quarantine, not verified external behavior |

These choices are mutually useful. A literal can be more than a constant: its singleton type is evidence that downstream operations retained a distinction. A named union makes alternatives explicit. A product family can relate each key to a different permitted value. A function signature can retain the same type parameter across stages. The resulting implementation can become a constructor, projection, or application of an already declared operation.

For example, SWR's success constructor has the shape of a generic pair-to-result operation. Given a directory `D` and count `N`, its result is `[true, D, N, null]`. At singleton instantiations there is almost nothing left to invent: introduce the fixed tag and project the arguments. The available and unavailable device states similarly tie the status to either a session or a reason. These are substantial improvements over independent booleans, nullable fields, and repeatedly reconstructed objects. The [corpus study](CORPUS-STUDY.md) shows the declarations and the actual constructors.

The merge/split principle explains why rich type families and small terms belong together. An indexed family can compress shared structure while a dispatch record keeps distinct implementations separate. Mathematically, a function on a product can be presented as a family of functions. Selecting one presentation for types and another for implementations is a deliberate normal-form policy. It does not require combining every branch into one increasingly complicated function.

The point where extraction becomes ceremony is equally important. If a generic parameter survives only in a result component that every caller drops, the signature may look precise while leaving the answer unconstrained. If a key/value lookup merely reconstructs any arbitrary record declaration, the syntax may be uniform without reducing semantic freedom. These are the central empirical questions of this study.

</grammar-payoffs>
<dependent-products>

## 5. Records as finite dependent products

For an explicitly enumerated finite key set `K` and a family of value types `V`, a mathematical dependent product is a selection of one value in every fibre:

$$
\begin{equation}
\prod_{k\in K}V(k).
\end{equation}
$$

The intended mapped-record spelling is a useful implementation of that idea. Every key is required, and lookup at a particular key returns the corresponding value type. SWR's transfer API is a good example: its five keys select different operations, and its live object supplies all five members. The relation is not decorative; it determines which function may occupy each position.

Several conditions are separate from the mapped syntax. The key domain must be finite and closed. Every required coordinate must be present. The value at a coordinate must inhabit the intended fibre. Runtime key representation must preserve the distinctions between coordinates. External construction and mutation must respect the representation. Ordinary TypeScript structural types do not automatically provide an exact, immutable mathematical record with all these properties.

The current `valid-mapped-pi` checks that the domain is syntactically named and that the key parameter occurs in the value and any remapping expression. This is useful discipline, but occurrence is weaker than dependence. The experiments retain a value family of the form `K | TKeys`: for a key already drawn from `TKeys`, this evaluates to the whole key set. The expression mentions `K`, yet the resulting value type is constant. A complete checked object can consequently exchange the values associated with the two keys.

A constant family is still a perfectly valid dependent product mathematically: ordinary products are a special case. If the intended language rejects constant mapped families, the reason is a stronger design policy about meaningful indexing or canonical representation. Stating that policy explicitly prevents a mathematical definition from being made responsible for a restriction it does not imply.

The entry-union technique in SWR makes the distinction especially clear. A union of `[key, value-type]` entries, a key projection, and an `Extract` lookup can encode any finite record field list. This can be the correct representation of a heterogeneous relation. It can also elaborate a simple record into several aliases without adding a new invariant. A singleton-key instance cannot demonstrate variation with its key. The current renderer retains some such type scaffolding without a corresponding component consumer. These observations identify candidates for simplification; they do not prove authorial intent or justify rejecting all entry-union encodings.

Key remapping introduces a different obligation. To preserve one independently recoverable coordinate per source key, a remap must yield one target key per source key and be injective. A bijection onto the intended target domain gives a reindexing isomorphism. Mapping to `never` filters coordinates; mapping to several keys expands them; collisions merge them. These are different operations and should have different claims.

The experiment using `Uppercase<K>` over `"left" | "LEFT"` is decisive: both source keys become `"LEFT"`, and the accepted object has one property. It cannot represent two independent source coordinates. This does not make remapping unusable. It suggests an inexpensive finite-domain check: evaluate the source key witness and the remapped keys, detect collisions, and distinguish reindexing from filtering or aggregation. TypeScript expressly supports these broader operations; the restriction would belong to this dialect. [TypeScript mapped types](https://www.typescriptlang.org/docs/handbook/2/mapped-types.html).

</dependent-products>
<uniqueness>

## 6. What would make an implementation inevitable?

Four meanings of uniqueness need separate names and separate evidence.

| Claim | What is unique? | What it enables |
| --- | --- | --- |
| Alias uniqueness | A declaration naming a recognized type form | Reuse of a shared schema |
| Implementation ownership | A chosen declaration for an operation | One place to maintain a behavior |
| Canonical representation | The normal form of an equivalence class | Mechanical recognition and reuse |
| Semantic uniqueness | The observable function satisfying a specification | An implementation determined by its contract |

The present duplicate-type checks address the first approximately. An index of signatures could enforce an ownership policy, but it would reject distinct behaviors sharing an underspecified type as well as duplicates. It would not discover which behavior was intended. Normalization requires an explicitly chosen equivalence relation. Semantic uniqueness requires a sufficiently strong specification.

The relevant theorem is straightforward and powerful. If every input permits at most one output, any two total implementations agree at every input. Function extensionality then identifies the functions. If a total inhabitant exists, there is exactly one. In the Lean notebook this is `singleton_fibres_unique` and `singleton_fibres_exactly_one`. The converse is proved with an inhabited product and decidable equality on keys: if a fibre allowed two values, replace that coordinate to obtain two distinct functions.

This formalizes the intended development style:

$$
\begin{equation}
\forall x:A,\ \exists!y:B(x),\ P(x,y).
\end{equation}
$$

The implementation's refined result is a value satisfying `P(x,y)`. The essential step is refining `P` until the permitted output is unique. A type that merely says the result belongs to `number` leaves many answers available. A tuple that additionally returns the input still leaves many answers available. A relation specifying the result as the increment, sum, projection, or uniquely selected case can eliminate that freedom.

There are four total Boolean functions, not one. Identity and negation remain different even after requiring bijectivity and equal domain/codomain cardinalities. The notebook gives an explicit bijection between Boolean functions and `Fin 4`. Thus the current finite-cardinality screen in `valid-fn-type` cannot by itself establish uniqueness. A codomain larger than the input domain can indicate that a declared result is wider than a finite function's actual image, but such a function type is mathematically valid; the screen is a minimality policy.

Parametricity can be much stronger than ordinary endpoint types. In a suitable total, pure parametric calculus, `forall A. A -> A` forces identity. But `forall A. (A, A) -> A` allows both projections; uniform operations on lists can include both identity and reversal. Genericity provides laws, not universal uniqueness. This is the distinction behind the classical parametricity programme. [Wadler's account](https://homepages.inf.ed.ac.uk/wadler/topics/parametricity.html).

The finite/infinite distinction also concerns domains, not notation. A Boolean arrow is a finite product; a mapped schema over `string` has an unbounded domain. A conditional can decide zero versus nonzero over all naturals, so a complete conditional does not imply that the entire domain is finite. The useful engineering distinction is finite tabulation versus uniform computation over an unbounded domain.

</uniqueness>
<variance-and-dependency>

## 7. Variance, dependency, and discarded evidence

Variance governs substitution. For ordinary function subtyping, accepting a wider input and producing a narrower output is safe: the domain reverses the subtype direction, while the codomain preserves it. Nested function domains reverse polarity again. A mutable container has both reading and writing obligations. This analysis differs from merely finding the same parameter name on both sides of an arrow.

The current `parametric-flow` rule does not implement a complete polarity calculus. It follows returned call signatures, recognizes broad number/boolean terminal floors, and examines selected parameter and codomain syntax. `relevant-type-params` detects certain unused or one-sided occurrences. These rules are practical approximations to information preservation, especially visible in string-carrying stages. Their actual scope is documented in the catalogue.

The experiments confirm a useful limit: a generic function can return `[number, V]`, retain the input `V`, and compute either the input's length or its negative. Both implementations pass. The correlation is real in the second coordinate; it says nothing about the first coordinate beyond `number`. Increasing variance strictness alone will not make these answers equal.

SWR contains the corresponding pattern in ordinary work. A local-path stage returns a truth flag, a path string, and its original inputs; callers use the flag and path while dropping the echoes. SFTP transfer options are returned alongside their callback type parameter, but the primary options type is not indexed by that parameter and the caller discards the echo. Several pure selectors return their registry or index and are immediately projected back to the selected value.

These examples suggest a more discriminating notion of relevance: **relevance to the result actually observed by the consumer**. If a caller immediately applies projection `p` to a result, inspect the composite `p ∘ f`, not just the full signature of `f`. A type axis retained only in the discarded coordinates cannot justify a claim about the observed answer. This is a candidate analysis over explicit tuple projections and known call sites, not a general theorem about all higher-order consumers.

For a pure function with several inputs, actual dependence on input coordinate `i` means that there exist two admitted inputs differing only at that coordinate for which the observed results differ. Small finite domains permit an exhaustive decision. Exact affine expressions permit a narrower algebraic analysis: an input with a nonzero normalized coefficient matters, subject to the admitted domain. Syntactic occurrence alone remains insufficient, as `x - x` demonstrates. For a public operation, the observation belongs to its declared contract; today's callers cannot silently define away obligations owed to future consumers.

Such an analysis must preserve legitimate reasons to return context. A resource wire may return an action and a health cell that consumers actually retain. A state transition can return a changed state and a result. A witness may be required by a later stage. The corpus study includes a disconnect wire where both components are consumed for different purposes. A blanket ban on carriers would remove a useful compositional mechanism along with decorative instances.

The development question is therefore precise: what relation does each returned coordinate establish, and where is that relation consumed? This is stronger than counting parameter occurrences and more useful than assuming every familiar tuple shape is justified.

</variance-and-dependency>
<canonical-equivalence>

## 8. Canonical equivalence and reuse

The objective of recognizing duplicate implementations does not require deciding every possible program equality. It requires deciding a useful relation on an intentionally selected language.

Let `N` map accepted terms to normal forms, and let the meaning of a term include the observations relevant to reuse. If normalization preserves that meaning, equality of normal forms implies semantic equality. The Lean theorem `canonical_equality_sound` proves exactly this implication with the preservation premise explicit. The converse needs completeness: semantically equal terms must normalize identically. `complete_normalizer_iff` separates that premise, and a checked counterexample shows preservation alone does not imply it.

The current `dedupe` implementation does not supply those premises for term behavior. It compares type declarations using textual normalization and checker mutual assignability. Its textual normalization includes whitespace removal and regex replacement of parameter names. It does not prove arbitrary functions equivalent or select the cheapest implementation. TypeScript's own compatibility documentation explains that its structural compatibility system deliberately admits some unsoundness; compatibility is therefore not automatically equality in a sound semantic model. [TypeScript type compatibility](https://www.typescriptlang.org/docs/handbook/type-compatibility.html).

A practical next fragment is the pure acyclic composition graph exposed by the structural grammar. Give each primitive an identity and a trusted meaning. Represent applications, tuple construction, projections, and explicit environments as nodes. Normalize binding names using binding-aware syntax rather than text replacement. Apply only equations justified for those primitives: projection after construction, composition association, and explicitly permitted arithmetic or finite-dispatch laws. Share equal nodes in a directed acyclic graph.

This would recognize more than surface clone detection while making a limited claim: equality under the chosen equations. It should not commute effectful operations, reorder floating-point arithmetic as if it were integer arithmetic, or erase an evaluation that can throw. Even a familiar eta law needs a declared observation model if function identity or allocation is observable.

The user's preference for exact minimal complexity can be made precise within such a fragment. Define a cost, such as unique computation nodes plus decisions, and choose a deterministic representative among minimal candidates in a finite search space. That is different from claiming the globally shortest implementation among all equivalent programs. The latter does not follow from a normal form or from totality. Local canonical equations and an explicit cost model are a tractable place to begin.

</canonical-equivalence>
<effects>

## 9. Effects, external libraries, and useful structural honesty

The effect problem has two layers: representing computations uniformly and knowing what a called operation actually does. TypeScript does not directly provide the higher-kinded quantification needed for a general `Monad<M>` interface that abstracts over an arbitrary type constructor `M`. Encodings are possible, but requiring that machinery would add another abstraction burden. Concrete effect families, explicit capabilities, and named staged operations can support composition without a general monad interface.

Nor does a monadic-looking signature prove an effect contract. A result pair can carry dependencies while its function mutates state, logs, reads time, or invokes a callback. Conversely, local mutation of fresh, unshared storage can implement a pure observable function. The relevant property must be stated at the right observation boundary.

The supplied paper, *Detecting Function Purity in JavaScript*, studies observable writes to caller-visible state. It combines pushdown control/value-flow analysis with write effects and a freshness analysis, allowing some local mutation. It models a JavaScript subset and parts of built-in behavior. This is evidence for useful conservative analysis, not an impossibility result for every purity check or a complete oracle for arbitrary libraries. Its write-based notion also differs from deterministic dependence on explicit inputs: an ambient clock read needs consideration under that stronger notion. [Nicolay et al., sections I–IV](https://soft.vub.ac.be/Publications/2015/vub-soft-tr-15-09.pdf).

An import whose implementation and effect contract are unavailable is underdetermined by its TypeScript signature. Two libraries can expose the same `A -> A` declaration while one returns its argument and the other writes a file before returning it. No inspection of that shared declaration can distinguish them. With implementation access, a restricted semantic analysis may establish more; with a trusted contract or proof, composition can use that evidence; otherwise the effect remains unknown. This is a precise boundary, rather than a demand to solve an unavailable whole-world problem.

There is still valuable work inside the codebase. SWR's `prepareFile` is identity-shaped in its result type and visibly calls `mkdirSync` before returning its input. The experiment harness checks an analogous identity-shaped imported-effect call under the current linter. This does not depend on guessing the meaning of an opaque wrapper: the local call site is visible and the Node operation has an explicit external role. The result relation and the effect relation are simply different dimensions.

The interface boundary is another concrete experiment. A new call signature inside `interface IClock extends Function` is accepted, while an invented ordinary property is rejected by the adjacent control. The current member classifier checks property and method signatures, not call signatures. That means an inheritance clause can lend a newly authored callable contract the appearance of an external wrapper. Whether such a contract is desirable is a policy choice; it is not proved to be inherited behavior merely by extending `Function`.

The current research direction requires pure application implementations, including functions that construct computation descriptions. Checked descriptions carry internal state and control explicitly; pure handlers discharge internal operations, and a sealed driver implements residual host interaction. Declared permissions alone do not establish necessity, and an effect-shaped return type grants no exemption from source purity. Operation contracts remain attached to concrete implementation evidence or an explicit trusted boundary. [PURE-EFFECTS.md](PURE-EFFECTS.md) develops this revision and its actual TypeScript tests.

This does not make every existing wire suspect. An action paired with dependencies can expose a real lifecycle relationship. The disconnect example retains both the action and health state; a progress callback is intentionally effectful even when its returned carrier is ignored. The concern is unjustified inference from the shape, or gratuitous replication of the shape where neither composition nor a consumed relation requires it.

The subsequent [local effect grammar](EFFECT-GRAMMAR.md) made effect accounting concrete, but allowed an agent to introduce unnecessary writes and merely have them recorded. The revised [pure implementation direction](PURE-EFFECTS.md) removes that privilege: program builders and continuations obey the same pure grammar as other application functions. Effects become checked descriptions, and internal interpretation becomes an explicit pure transition. Current-linter fixtures demonstrate both immediate mutation inside a builder returning pure-looking data and a writing callback stored inside a program tuple. The outstanding obligation is executable correspondence from actual TypeScript source to its checked representation and interpretation; independent mathematical models do not discharge it.

Three later results sharpen that direction. A full-lint-compliant generator model still admits a queue-reordering mutation, demonstrating that generic domain retention is weaker than the intended input/output relation. The [source-bound FIFO checker](experiments/fifo-source-results.json) checks that relation through constructor induction on the actual TypeScript, accepting equivalent renaming and factoring while keeping unsupported equivalence unknown. The [SWR scheduling witness](experiments/promise-scheduling-report.json) shows the complementary constraint: removing a seemingly redundant Promise gate preserves tested values but changes observable job ordering. A canonicalizer needs a declared observation model as well as an equality method.

The [live-dispatch experiment](experiments/dispatch-source-report.json) also makes the cost of the grammar measurable. An eager fold made some syntax simpler while doing unnecessary traversal that the selected short-circuit implementation avoids. Purity and structural termination alone do not establish minimal complexity. These are separate source-connected results with explicit limits; the [requirements ledger](PURITY-REQUIREMENTS.json) records which broader obligations remain open.

The later [progress-state comparison](experiments/progress-state-report.json) translates selected SWR mutation and arithmetic into pure transitions while retaining the original Promise scheduling. It compares actual source execution with the emitted pure replacement. The synchronous owned handler bodies also run through a symbol-bound imperative interpreter; native Promises supply the scheduling oracle. Shared locations, writes before failure and reentrant updates are observations of this translation. The pure source gate remains distinct from the migration interpreter: accepting legacy writes for comparison does not authorize them in the new implementation. This is also why the returned dependency carriers can be projected away only under the actual consumer contract, while the consumed count and job order remain visible.

The subsequent [source-lowering work](SOURCE-LOWERING.md) addresses the manual translation still present in those comparisons. Typed state variants need source-derived expression, capture, call and storage relations. Copying TypeScript annotations into generated state types is insufficient where mutable aliases can invalidate those annotations. A bounded checker now replays local source-flow derivations for supplied closed entry views; a metadata extractor alone does not discharge them. Its trusted transfer kernel, input representation and unresolved caller/capture relationships remain explicit.

This is now a measured current-linter gap: [case 60's numeric heap-flow fixture](experiments/source-typing-obligations-report.json) passes check, build and full lint but returns `"x1"` from a Number result signature. A wider mutable alias accepts a string write while the original view retains its Number annotation. The repair needs a relation between aliases and admissible storage contents, rather than another annotation on the arithmetic expression. The paired fresh-copy control retains the original scalar value, so a useful restriction can distinguish sharing from copying.

[Case 61](experiments/flow-preservation-controls-report.json) extends this distinction to public inputs and the actual SWR completion handler. Two argument positions may refer to one location, and copying an outer tuple does not copy its nested storage. Both counterexamples pass full lint. Separately, a compiled instantiation of the real generic handler changes a progress count from literal `0` to `1` while retaining a result typed as the original dependency `D`. Reference identity does not preserve every refinement of a mutable dependency. That source copy is rejected by current lint; it exposes a generic contract problem without being another full-lint escape.

</effects>
<recursion-and-numbers>

## 10. Numbers and admitted recursion

The [wallpaper prototype](../../../../typed-wallpaper-group.ts) is a useful step beyond generic information carriage. Its active implementation begins at line 725; earlier alternatives are commented out. It represents decimal digits, threads a carry, and computes division by three with bounded local tuple operations.

If the carry is less than three and the next digit less than ten, the local value `10c + d` is less than thirty. Its quotient is a digit and its remainder is another valid carry. Each outer recursive step consumes one digit. Thus an input with many decimal digits does not require a tuple whose length is the numerical magnitude of the input.

The Lean model proves the local bound and, by structural induction, full decimal long-division correctness. The invariant is that the processed input equals three times the quotient plus the remainder. It then proves conservation for the wallpaper layout's quotient/remainder cases. For a positive quotient `q`, the three layouts are `(q+1,q,q-1)`, `(q,q+1,q)`, and `(q+1,q,q+1)` for remainders zero, one, and two. The separate zero-quotient case returns `(r,0,0)`. All coordinates are natural numbers and sum to the input.

This is the desired style of development in a concrete form: derive bounds and representation first; the allowed computations then become small. The condition `q > 0` explains why `q-1` is legitimate instead of adding a fallback for an impossible negative result. The proof concerns a validated digit alphabet and mathematical natural numbers. It does not prove the existing TypeScript string parser, numeric conversions, or runtime layout implementation correct.

Two representation obligations remain in the prototype. A generic `string` is not yet a validated nonempty decimal string, and failing to consume a digit must not silently become successful end of input. Exact decimal naturals also differ from JavaScript numbers, whose representable values and arithmetic require their own bounds. These issues belong at the representation boundary, not as repeated guards throughout the arithmetic.

The current `totality` rule is weaker than this proof method. It screens selected recursive type-alias shapes; it does not tie every recursive call to a strictly smaller argument, establish a decreasing measure, or check term-level recursion. The experiments admit a directly self-recursive term. It is retained without executing it.

Structural recursion over finite data and recursion with a checked decreasing measure are reasonable additions. Lean distinguishes these methods explicitly. [Lean recursive definitions](https://lean-lang.org/doc/reference/latest/Definitions/Recursive-Definitions/). This supports the user's refinement of the anti-recursion position: the relevant exclusion is unrestricted recursion, not every recursive definition.

Termination still does not make all extensional equality decidable. For any machine, define a total function that simulates it for at most `n` steps and returns whether it halted. Every call terminates. Deciding whether that function equals constant false for every `n` would decide nontermination of the simulated machine. A total language can therefore need separate, restricted equality procedures.

For numbers, a promising initial fragment is exact bounded integers or naturals, addition, comparisons, constant multiplication, and fixed-divisor quotient/remainder. Closed finite instances can be tabulated; unbounded cases can use canonical arithmetic forms or reusable proved lemmas. Choose the numeric model before importing algebraic identities. An equation valid for naturals need not preserve JavaScript floating-point behavior.

The subsequent [Number source experiment](experiments/pure-adt-number-results.json) addresses the existing SWR signatures without inventing bounds they do not declare. It admits primitive JavaScript Number operations in their original order and uses tagged text to retain signed zero and non-finite results. Seventy interpreted/emitted comparisons include rounding, overflow, underflow and an observable failure of associativity. This supplies a conservative migration basis; a stronger count, duration or bounded-integer domain would require a separately justified representation change. The six positive projects pass official check/build but retain fourteen classified production-lint findings, making the current grammar conflicts concrete.

</recursion-and-numbers>
<consistency>

## 11. Type files as a checked specification

Replacing drifting prose with types is valuable when the types actually carry the claim. A shared discriminated result makes contradictory field combinations unrepresentable within the model. An indexed family makes callers respect a relationship. An exact operation contract makes an incorrect implementation fail mechanically. Those are stronger maintenance mechanisms than asking a reader to reconcile comments with code.

However, acceptance of a collection of type declarations does not establish that its required operations are implementable. Empty types are legal and useful. They can exclude an impossible state, or accidentally make a required result impossible. A generic signature can also be wider than any intended implementation. The relevant consistency questions concern the inhabited, reachable part of the system.

A model-level consistency argument can identify an admissible initial state, show that each constructor produces admissible values, prove transitions preserve the invariant, and show that each required operation has an implementation on its declared domain. A finite model may support exhaustive checks. An infinite algebraic model may need a small library of inductive proofs. Neither approach requires every alias to be inhabited: impossible branches should remain impossible.

The same care applies to the linter's own rule set. Adding a rule shrinks its passing set, but an indefinitely descending sequence need not terminate. An overapproximation of the desired language can still admit undesired programs. Monotone restriction alone is not a soundness proof. Each new rule should retain justified positive constructions as well as reject a demonstrated escape route.

This also clarifies the manifesto's preference that constraints shorten programs. It is a useful design pressure if measured over the whole program's meaningful structure. A correct abstraction may introduce a declaration while eliminating several duplicated bodies. Conversely, many small wrappers can satisfy local limits while increasing the number of dependencies a reader must hold. The metric needs to expose that tradeoff rather than equate fewer lines with stronger semantics.

Documentation still has a role: to state the intended observation model, justify a chosen normal form, and explain what the checker does not establish. Keeping those statements separate from generated rule facts and checked theorems reduces the opportunity for an old design note to masquerade as implemented law.

</consistency>
<related-work>

## 12. Relationship to the supplied research

Pickard argues for surrendering unrestricted computational power to improve analyzability and automation. His suggested functional subset removes recursion and retains collection operations. This thesis shares the restriction strategy while admitting structural or measured recursion. It also separates totality from decidable semantic equivalence: choosing a non-Turing-complete language does not by itself select an equality algorithm or a useful specification language. [Pickard, 2020](https://www.gabrielpickard.com/posts/programming-languages-shouldnt-and-neednt-be-turing-complete/).

Anthropic's article, published 22 October 2026, reports proofs for 239 entry points across 123 libraries, using compiled RISC-V programs and Rocq under stated execution assumptions. Its approach largely derives specifications from existing fuzz entry points and checks the resulting proofs. This is a different intervention point: the linter constrains construction before a large implementation exists, aiming to make reasoning and reuse cheaper by design. The methods can complement each other. Small proved normalization or arithmetic kernels can support the linter without turning every application into a large binary-verification project. The article also leaves specification quality and trusted models as explicit obligations. [Anthropic's report](https://www.anthropic.com/research/formal-verification).

The JavaScript purity paper supports a third middle ground: conservative semantic analysis over a defined language and modeled primitives. Its distinction between observable and fresh local writes is particularly useful for deciding which implementation restrictions buy a semantic property and which merely simplify the checker. The linter can deliberately select the simpler structural discipline while stating that choice as policy.

</related-work>
<research-programme>

## 13. A research programme built upward from composition

The following proposals are ordered by the information they need. They are candidates for joint refinement, not instructions to change the linter immediately.

**First, define a small compositional kernel.** Start with named pure primitives, typed tuple introduction/projection, application, explicit staged environments, finite dispatch, and a precisely admitted recursion scheme. Give each construct a meaning and an effect classification. The existing complexity, closure, and ANF rules already make this a natural unit of study. The first experiment is whether representative SWR operations elaborate into this kernel without losing their domain distinctions or multiplying wrappers.

**Second, distinguish a key schema from a key relation.** Elaborate named finite key witnesses and value families before asserting finite-product properties. A source-key-to-target-key table can certify injective reindexing. A value-family table can reveal a constant family hidden behind `Extract`, union absorption, or redundant parameters. Constant families need a canonical treatment, not arbitrary prohibition: a homogeneous finite table can be legitimate, while a singleton-dependent wrapper may add no information.

**Third, inspect the composition after the consumer's projection.** The carrier experiments show why whole-signature relevance is insufficient. On a closed, known call graph, record which result coordinates are consumed and which generic axes remain in those coordinates. A discarded echo should not count as evidence that the observed answer depends on the input. This analysis can initially be report-only because public APIs, higher-order escapes, and ownership hand-offs complicate a universal rewrite.

**Fourth, prove equality for specific fragments.** Use canonical graphs for the pure projection/application fragment, finite tables for small closed domains, and exact arithmetic normalization for a selected numeric theory. Attach the equality method to the fragment. A checker can then say exactly why two terms are interchangeable. Unknown equality should remain unknown; it should not force accidental merging or encourage an invented distinction solely to satisfy a uniqueness registry.

One particularly useful fragment is a predicate over a finite discriminant domain. Its meaning is exactly its accepting subset. Predicate disjunction becomes set union; conjunction becomes intersection. Canonical sets or bit vectors can therefore collapse equivalent combinations such as separately staged token tests without requiring a dispatch table of separately named Boolean functions. A heterogeneous handler family still needs one handler per key; a membership predicate needs one subset. Choosing the smallest faithful representation for each is closer to the composability goal than applying one familiar pattern everywhere.

**Fifth, make effect construction pure and tie operations to their semantics.** Check ordinary helpers, computation builders, and continuation bodies under the same source grammar. Represent requests through one indexed operation family and checked continuation code/environments. Interpret internal state and control as explicit pure transitions. Keep host execution in a sealed driver; an unknown external callable cannot enter ordinary pure source merely through a suitable arrow declaration. This does not require a general higher-kinded monad interface.

Effect summaries remain useful information about descriptions, but do not authorize immediate mutation or establish that an operation is necessary. Independently fixed behavioural contracts constrain the residual interaction and required progress. Handling an internal effect should expose an ordinary pure implementation when possible. The interpretation must preserve order, multiplicity, aliasing, reentrancy, and scheduling wherever these are observable; a set of effect labels forgets those distinctions.

**Sixth, evaluate the cost of the grammar.** For each proposed rule, compare a meaningful positive program, a known evasive program, and the prescribed rewrite. Count unique computation nodes, decisions, duplicate representations, and wrappers with no consumed relation. The question is whether the rule makes a correct program easier to compose and understand, not merely whether the agent can find a spelling that passes it.

<requirements>

### Proposed requirements for a next research prototype

- 1. The prototype shall identify the source language fragment and observation model associated with each semantic claim.
- 2. When the prototype classifies a record as a finite dependent product, the prototype shall retain a finite key witness and the value family evaluated at each key.
- 3. When the prototype classifies a remapping as reindexing, the prototype shall establish one target key per source key and injectivity over the retained key witness.
- 4. When the prototype reports equivalent implementations, the prototype shall identify the normalization rule, finite comparison, or checked proof supporting the report.
- 5. When a result is immediately projected by known consumers, the prototype shall distinguish parameter relevance in the consumed result from relevance confined to discarded coordinates.
- 6. When an external callable lacks an analyzed implementation or trusted effect contract, the prototype shall preserve its unknown-effect status through local composition.
- 7. When the prototype admits recursive computation on termination grounds, the prototype shall identify the decreasing argument or measure for every recursive edge in the admitted component.
- 8. The prototype shall retain both positive construction examples and negative mutation controls for each new restriction.

</requirements>
</research-programme>
<proof-ledger>

## 14. What this study establishes

| Statement | Evidence | Remaining boundary |
| --- | --- | --- |
| The current linter selects a substantial structural dialect | Complete source catalogue and executable controls | Not a formal proof of the checker implementation |
| Certain key/value, function, and effect patterns leave semantic freedom | Retained full-check/full-lint experiments and actual SWR consumers | No claim of exhaustive vulnerability discovery |
| Singleton fibres plus existence determine a total dependent function | Checked Lean theorems | Requires a faithful connection from the TS representation to the model |
| Ordinary function endpoints do not determine an implementation | Checked four-element Boolean function model; numeric TS experiments | Stronger refinements may determine particular operations |
| Meaning-preserving canonicalization justifies reuse on equal normal forms | Checked conditional theorem | Current normalizer preservation/completeness are not proved |
| Useful exact numeric computation permits structural recursion | Checked decimal division and layout conservation | TS parser, number transport, and runtime correspondence remain separate |

The central research opportunity is to connect the structural graph already exposed by the grammar to a small set of semantic theories that the checker can actually decide. The grammar need not express every human-preferred implementation. It needs to retain the domain information, remove choices that carry no useful meaning, and make the remaining choices visible enough to compose, compare, and refine.

</proof-ledger>
</linter-thesis>
