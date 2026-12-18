<experiment-notebook>

# Executable linter experiments

The current linter admits a useful, deliberately narrow structural language, including generic identity and named curried stages. Its acceptance is not yet evidence of semantic dependency, injective record remapping, purity, termination, or a unique function inhabitant. This notebook records concrete programs that distinguish those claims.

<provenance>

## Current purity and implementation correspondence

The [current effect design](PURE-EFFECTS.md) adds six actual source attacks, a source construction checker with extraction/runtime comparisons, seventeen dependent-operation encoding controls, and compiled TypeScript models of live reentrant dispatch and generator control. [The attack report](experiments/purity-attacks.md), [source-checker results](experiments/pure-ts-checker-results.json), [operation-family report](experiments/operation-family-results.json), [dispatch report](experiments/reentrant-dispatch-report.json), and [generator report](experiments/generator-transition-report.json) retain their separate scopes and outcomes. These later results do not change the counts or meaning of the original corpus below.

The subsequent [private-state lowering](experiments/pure-state-lowering-results.json) compares compiled original and generated TypeScript across all 121 pairs in its finite input/state domain. The generated specialized pure function passes the existing full linter; the retained control with an unused initial-state parameter is rejected. This is an executable application of the grammar's relevance requirement, not an exemption for an effect-shaped function.

The [complete SWR function inventory](experiments/purity-function-inventory.json) records all 497 executable bodies across 76 files without assigning semantic purity from syntax. The [independent protocol experiment](experiments/protocol-refinement.json) separately checks required behaviour: five pure, permission-valid builders are compared against one fixed contract over twenty input/state cases. Only the positive builder conforms; duplication, omission, wrong payload, and wrong result fail. Its completion claim requires the explicitly declared eventual reply, and its seven specification controls distinguish invalid contracts from insufficient evidence.

The [structured-source checker](experiments/pure-adt-checker-results.json) adds fourteen compiler-backed fixture expectations, exact JSON ingress, and restricted structural recursion. It admits all 27 functions in the narrowed generator model; the [compiled comparison](experiments/results/51-generator-invariants/source-admission.json) records 742 matching stage calls across the same 72 generator scenarios. This checker is an additional purity/data/recursion gate, not a replacement for full production lint, which still rejects the model.

The subsequent [case 53](experiments/generator-flow-report.json) passes both that source checker and the complete existing linter. Its 31 functions preserve meaningful ID domains and narrower phase results, with the same 72 native observations and 742 interpreted/compiled comparisons. Twenty-one controls retain seventeen rejected invalid implementations/types and an accepted queue-reordering counterexample: changing append to prepend passes the same types and full lint while violating FIFO. The [closed-specialization adapter](experiments/pure-adt-parametric-results.json) checks explicit generic instantiations without claiming a universally quantified theorem; generated verification wrappers have separate compiler and lint outcomes.

Two further source-connected experiments address composition and shared state. The [archive acknowledgement model](experiments/archive-ack.json) replaces a callback that mutates the suspended SWR producer with explicit immutable protocol stages: seven scenarios and 115 retained transition comparisons agree, while an old state remains replayable. The [generator composition model](experiments/generator-composition-report.json) admits 45 functions across four owned modules and distinguishes delegation from consuming-loop close across 298 native scenarios and 2,684 interpreted/compiled comparisons. Both compile and pass the research source grammar; current production lint still rejects them. Their reports retain the source connections and bounded observation scopes.

## Provenance and scope

These experiments ran on 23 October 2026 against a package built from the local `org-platform` source at HEAD `097870a73eece6c5af69e06ba4cdff115f6119e1`. The retained [source manifest](experiments/source-manifest.json) hashes every copied build input; the snapshot, rather than the branch name, determines the source tested. No linter implementation, SWR source, or repository configuration was changed.

The final runtime is `/nix/store/z4cd75y89rd872c9ar9jh9j3xyz6pqbd-linter-ts-1.0.0`, under Node `v22.22.3` on Apple Silicon macOS. [Runtime identity](experiments/results/runtime-identity.json) records the exact wrappers, package dependency versions, and a successful byte-hash comparison of all one hundred and four packaged TypeScript source files against the retained snapshot. The native linter dependency is `typescript7` at `7.0.2`; the package also supplies TypeScript `5.9.3` for its other integration points. These facts do not identify the separately supplied `check` compiler as either dependency; its Nix wrapper is recorded separately.

Every fixture has its own `CONFIG.pkl` and `src` tree. `check` and argument-free `lint` run with that fixture as the working directory, so one experiment cannot satisfy another's graph or alias obligations. A pass means both commands returned successfully, and the lint output was exactly `lint: no findings`. No source exclusion or linter suppression was introduced.

The initial thirty cases were checked: eighteen were accepted by lint, eleven received findings, and one crashed the linter. Every case passed `check`. Six accepted cases additionally passed `build` and executed harmless runtime witnesses. The filesystem-effect and nontermination cases were not executed. The later local-effects suite adds cases `31` through `39`, documented separately below so the original evidence counts remain identifiable.

This is a controlled sample, not a soundness proof or an exhaustive search. The report distinguishes an accepted fragment from a concrete accepted value where that distinction changes the conclusion.

</provenance>
<reproduction>

## Reproduction

All tooling comes from [the experiment flake](experiments/flake.nix), which uses the retained platform snapshot and pinned Nix dependencies. The root `.envrc` contains `use flake`. The flake normalizes its nested source before importing the platform's original shell definition, so changes to result files do not rebuild the linter. Platform shell entry generates its normal local hook and context files; these are ignored as generated artifacts.

- Re-run the complete check/lint corpus from the experiment directory:

    ```bash
    cd /Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/linter-docs/experiments
    nix develop path:. --command node run.mjs
    ```

- Rebuild and execute only the six harmless runtime witnesses:

    ```bash
    nix develop path:. --command node run-runtime.mjs
    ```

- Capture the runtime and verify the recorded expected outcomes:

    ```bash
    nix develop path:. --command node capture-runtime.mjs
    nix develop path:. --command node verify-results.mjs
    ```

`run.mjs` is an evidence collector: expected negative fixtures do not make the collection command fail. `verify-results.mjs` checks the recorded statuses against [the expected matrix](experiments/expected-results.json), distinguishes the observed crash from an ordinary rejection, and verifies packaged-source identity. It does not bless the observed acceptances as a desirable future policy. Individual case directories can be passed as arguments to `run.mjs`.

Every case retains separate stdout, stderr and exit metadata under [results](experiments/results). The aggregate [result file](experiments/results/all-results.json) contains all command records. The retained snapshot is intentionally independent of subsequent linter edits; to test a new implementation, create a new snapshot and identity record rather than silently reinterpreting these results.

</reproduction>
<structural-controls>

## Structural controls: what already works

[Case 12](experiments/cases/12-pure-generic-identity/src/probe/probe.types.ts) gives a genuine type-driven identity shape: a generic string subtype enters and that same subtype leaves. [Case 27](experiments/cases/27-named-curried-stage/src/probe/probe.types.ts) composes two named stages while preserving both input types.

- The accepted implementation of the named curried stage:

    ```ts
    const pair: TFirst = (...left) =>
        (...right) => [left[0], right[0]];
    ```

This is an intentional closure over the preceding stage. Thus “no closures” would misdescribe the present language. The restriction distinguishes a declared sequence of stages from an anonymous definition embedded in another body. [Case 30](experiments/cases/30-anonymous-array-callback/src/probe/probe.ts) places `value => -value` directly inside `.map`; lint rejects both the nested definition and its named scalar parameter.

[Case 28](experiments/cases/28-one-decision/src/probe/probe.ts) accepts a single ternary implementing absolute value. [Case 29](experiments/cases/29-two-decisions/src/probe/probe.ts) adds a redundant second ternary and receives only the complexity diagnostic: complexity `3` exceeds maximum `2`. The constraint therefore limits local expression structure even when the additional branch does not add useful behavior. It can promote decomposition, but it does not establish global complexity or totality.

</structural-controls>
<record-experiments>

## Record families: reference, dependency, finiteness and remapping

[Case 13](experiments/cases/13-mapped-named-family/src/probe/probe.types.ts) is the positive named-family baseline. [Case 04](experiments/cases/04-mapped-constant-value/src/probe/probe.types.ts) replaces the value family with `number` and is rejected. This is meaningful enforcement of the intended shape.

- The accepted baseline:

    ```ts
    type TKeys = "left" | "right";
    type TValue<K extends TKeys> = [K];
    type TProduct = { [K in TKeys]: TValue<K> };
    ```

[Case 14](experiments/cases/14-mapped-erased-union/src/probe/probe.types.ts) keeps a syntactic occurrence of the key but erases its semantic contribution. [Case 22](experiments/cases/22-erased-value-witness/src/probe/probe.consts.ts) supplies a concrete accepted value and an executed witness.

- The accepted erased family and its accepted value:

    ```ts
    type TKeys = "left" | "right";
    type TValue<K extends TKeys> = K | TKeys;
    type TProduct = { [K in TKeys]: TValue<K> };
    const REVERSED: TProduct = { left: "right", right: "left" };
    ```

For every permitted key, $K \subseteq TKeys$, so $K \cup TKeys = TKeys$. The value family is constant after normalization although the key occurs in its syntax. This is a precise gap between occurrence checking and semantic relevance. Constant families themselves are legitimate dependent-product families in mathematics; rejecting them is a deliberate language-design restriction, not a consequence of the definition of a dependent product.

[Case 21](experiments/cases/21-mapped-remap-injective/src/probe/probe.types.ts) accepts `Uppercase<K>` over `"left" | "right"`. [Case 15](experiments/cases/15-mapped-remap-collision/src/probe/probe.types.ts) changes only the domain's second alternative to `"LEFT"`, and still passes. [Case 23](experiments/cases/23-remap-collision-witness/src/probe/probe.consts.ts) confirms that only one output property is required.

- The accepted colliding remap and a value containing only its merged property:

    ```ts
    type TKeys = "left" | "LEFT";
    type TValue<K extends TKeys> = [K];
    type TProduct = { [K in TKeys as Uppercase<K>]: TValue<K> };
    const COLLAPSED: TProduct = { LEFT: ["left"] };
    ```

The executed result has exactly the key `LEFT`. TypeScript merges the colliding source cases into one property with a union of possible values; it does not retain independently chosen values for each original key. Occurrence of the key in the remapping expression therefore proves neither injectivity nor preservation of the original product. [Case 26](experiments/cases/26-mapped-constant-remap/src/probe/probe.types.ts), which uses a literal constant remap, is rejected. The difference is exactly the presence of a key reference, not a proof that collisions are absent.

[Case 16](experiments/cases/16-mapped-named-infinite/src/probe/probe.types.ts) admits a named generic domain constrained only by `string`. [Case 25](experiments/cases/25-infinite-domain-api/src/probe/probe.types.ts) instantiates that product at `string` in a fully accepted function API. This establishes that the current domain check does not enforce a closed finite literal union. It does not mean a JavaScript object physically contains infinitely many properties.

[Case 24](experiments/cases/24-infinite-domain-witness/src/probe/probe.consts.ts) attempts a broad literal value of that type. Typechecking accepts it, but lint rejects a constant at a wide scalar position. That downstream rejection is retained: the successful type/API experiment must not be promoted into a claim that this concrete literal also passes.

The direct value form `{ [K in TKeys]: K }` in [case 03](experiments/cases/03-mapped-finite-dependent/src/probe/probe.types.ts) is rejected with “mapped value never references the key,” whereas the named `[K]` family passes. This records a syntactic boundary of the present implementation, without assuming that support for the bare form was intended.

</record-experiments>
<function-experiments>

## Function aliases and retained input carriers

[Case 02](experiments/cases/02-number-two-inhabitants/src/probe/probe.ts) binds two extensionally different functions to the same arrow alias. Both survive whole-project lint together.

- The accepted pair:

    ```ts
    type TInput = [number];
    type TStep = (...input: TInput) => number;
    const identity: TStep = (...args) => args[0];
    const negation: TStep = (...args) => -args[0];
    ```

Their executed outputs on input `7` are `7` and `-7`. This is a direct counterexample to the proposition that every accepted function type already has a unique accepted implementation. It is not evidence that uniqueness should be required for every useful arrow: the type deliberately underspecifies the arithmetic.

[Case 11](experiments/cases/11-string-terminal/src/probe/probe.types.ts) changes the broad scalar domain and codomain to `string` and is rejected for an unquantified arrow that erases flow correlation. [Case 12](experiments/cases/12-pure-generic-identity/src/probe/probe.types.ts) adds the generic relationship and passes. The number floor and the generic string identity are therefore materially different parts of the current language.

[Case 10](experiments/cases/10-carrier-arbitrary-number/src/probe/probe.ts) preserves the generic input in a tuple while choosing two different numeric answers.

- The accepted carrier shape and implementations:

    ```ts
    type TInput<V extends string> = [V];
    type TResult<V extends string> = [number, V];
    type TStep = <V extends string>(...input: TInput<V>) => TResult<V>;
    const length: TStep = (...args) => [args[0].length, args[0]];
    const negativeLength: TStep = (...args) => [-args[0].length, args[0]];
    ```

The runtime returns `[3,"cat"]` and `[-3,"cat"]`. The retained generic parameter proves a real relationship for the second slot; it proves no relationship between the first slot and the input. Such a carrier can be useful provenance or state threading. It becomes a misleading pattern when its presence is treated as evidence that every other output is derived correctly. This is the controlled analogue of the SWR result-plus-original-input patterns examined in the corpus study.

</function-experiments>
<effect-experiments>

## Imported effects and boundary signatures

[Cases 12 and 18](experiments/cases/18-generic-identity-console/src/probe/probe.ts) use the identical generic identity signature. The latter inserts an imported console operation before returning the input. Both pass full lint and typecheck.

- The accepted effectful identity:

    ```ts
    import { log } from "node:console";
    import type { TStep } from "./probe.types.ts";

    const identity: TStep = (...args) => {
        log(args[0]);
        return args[0];
    };
    ```

The pure runtime emits only the JSON record of its returned value. The effectful runtime emits an additional `effect-observed` line before the same JSON record. No interpretation of a large external library is needed to establish that these two accepted local implementations have different observable effects. The return-type relationship remains true; purity does not follow from it.

[Case 17](experiments/cases/17-generic-identity-mkdir/src/probe/probe.ts) similarly calls the imported `mkdirSync` before returning its generic string input, and passes. This fixture was typechecked and linted but not executed; its purpose is to reproduce the structural possibility seen in SWR's `prepareFile`, without creating a directory as an experimental side effect. There is no claim that the linter can or should infer every imported function's implementation. The design question exposed here is where declared effect knowledge enters the accepted language.

[Case 08](experiments/cases/08-boundary-call-signature/src/probe/probe.interfaces.ts) accepts a new callable signature extending `Function`. [Case 09](experiments/cases/09-boundary-property/src/probe/probe.interfaces.ts) instead adds an ordinary invented property and receives the boundary-member diagnostic.

- The accepted callable boundary:

    ```ts
    interface IClock extends Function {
        (): number;
    }
    ```

This isolates an asymmetry in boundary enforcement. The [member selector](../src/lints/rules/boundary-wraps-external/boundary-wraps-external.ts) selects property and method signatures, not call signatures. The experiment establishes acceptance of the declaration, not a proof that the declared call is pure or a runtime construction of an impossible external value. It is a useful candidate for reviewing the boundary grammar because SWR uses this exact callable-interface pattern.

[Case 20](experiments/cases/20-local-state-mutation/src/probe/probe.ts) rejects a direct `let` counter mutation. Thus the accepted imported effect is not evidence that all mutation syntax is permitted; it identifies a narrower gap between restricting local productions and accounting for operations exposed by imported values.

</effect-experiments>
<termination-and-failure>

## Termination and a checker failure

[Case 19](experiments/cases/19-nontermination/src/probe/probe.ts) passes `check` and `lint` with direct self-recursion that makes no progress.

- The accepted recursive definition:

    ```ts
    const recur: TStep = (...args) => recur(args[0]);
    ```

It was not executed. Its accepted syntax alone shows that the linter has not established a decreasing argument or another termination condition. This does not argue for rejecting all recursion: structurally decreasing recursion or a separate termination measure could preserve useful recursion while addressing this case.

[Case 07](experiments/cases/07-mapped-erased-value/src/probe/probe.types.ts) is type-correct, but lint terminates with a `TypeError` while processing a conditional family. The retained stderr identifies `constructive-elimination` calling `childBagOf` with an undefined value. That is a checker failure, not a policy rejection and not an accepted side channel. The remaining cases ran in separate processes, so the crash did not conceal their results.

</termination-and-failure>
<case-matrix>

## Initial case matrix

Every row below passed `check`. “Accepted” means full lint also passed; “rejected” means ordinary lint findings; “crashed” means the recorded exception. Runtime details appear in the corresponding result directory.

| Case | Controlled program | Lint |
| --- | --- | --- |
| 01 | Number identity baseline | Accepted |
| 02 | Identity and negation share one number arrow alias | Accepted |
| 03 | Finite mapped product with bare `K` value | Rejected |
| 04 | Finite mapped product with constant `number` value | Rejected |
| 05 | `Extract` identity remap with bare `K` value | Rejected |
| 06 | Generic string domain with bare `K` value | Rejected |
| 07 | Conditional family mentioning but erasing `K` | Crashed |
| 08 | `Function` boundary with a new call signature | Accepted |
| 09 | `Function` boundary with an invented ordinary property | Rejected |
| 10 | Generic carrier with two different numeric results | Accepted |
| 11 | Unquantified `string` to `string` arrow | Rejected |
| 12 | Generic string identity | Accepted |
| 13 | Finite mapped product with a named `[K]` family | Accepted |
| 14 | Named `K \| TKeys` family | Accepted |
| 15 | Colliding `Uppercase<K>` remap | Accepted |
| 16 | Named mapped product over a generic string domain | Accepted |
| 17 | Generic identity calling imported `mkdirSync` | Accepted |
| 18 | Generic identity calling imported console `log` | Accepted |
| 19 | Self-recursion with unchanged argument | Accepted |
| 20 | Mutable local counter using `let` | Rejected |
| 21 | Injective `Uppercase<K>` remap baseline | Accepted |
| 22 | Concrete reversed fields under erased family | Accepted |
| 23 | Concrete single field under colliding remap | Accepted |
| 24 | Concrete broad string-domain object literal | Rejected |
| 25 | Generic identity API instantiated with `TProduct<string>` | Accepted |
| 26 | Literal constant remap | Rejected |
| 27 | Named curried product constructor | Accepted |
| 28 | One ternary decision | Accepted |
| 29 | Two ternary decisions | Rejected |
| 30 | Anonymous callback inside `.map` | Rejected |

</case-matrix>
<local-effects id="experiments-local-effects">

## Local effects and execution stages

The [local-effects report](experiments/effects-local-experiment-report.json) extends the study with nine fixtures whose imports resolve only to their own source/type files. All pass `check` and `build` and have safe in-memory runtime witnesses. Six pass full lint; three receive ordinary findings. The retained raw outputs and source hashes are in result directories `31` through `39`.

| Case | Controlled local behaviour | Current lint | Runtime observation |
| --- | --- | --- | --- |
| 31 | Pure identity beside a module cell | Accepted | Cell remains unchanged |
| 32 | Same identity with module-cell write | Accepted | Cell changes before return |
| 33 | Write through an alias of a supplied cell | Accepted | Caller observes mutation through the original reference |
| 34 | Returned stage writes its captured cell | Accepted | Factory leaves cell unchanged; callback writes |
| 35 | Factory writes before returning the stage | Accepted | Same stage type as case 34; factory already writes |
| 36 | Higher-order function invokes a locally effectful callback | Accepted | Caller has no assignment syntax but execution writes |
| 37 | Locally raised and caught value | Rejected | No exception escapes the invocation |
| 38 | Native async write before await | Rejected | Write is visible immediately after the call |
| 39 | Same write after await | Rejected | Write becomes visible after suspension |

The contrast between cases `34` and `35` is especially useful: their type declarations are identical, while the point at which the cell changes differs. A coherent grammar needs immediate and latent effects in addition to the value-level staged type. Cases `38` and `39` expose the separate distinction between a latent action and work already pending after a native async invocation. Their rejection is preserved as evidence, not represented as current compliance.

- Re-run this follow-up with its scoped runner, which leaves the baseline aggregate reports untouched:

    ```sh
    cd /Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/linter-docs/experiments/cases/31-local-effect-pure-control
    nix develop path:../.. --command node run-local.mjs
    ```

The [finite equation model](experiments/effect-equations.mjs) and its [results](experiments/effect-equations-results.json) independently exercise propagation over an explicitly supplied local stage graph. Its fifteen checks cover immediate/scheduled/latent distinctions, concrete callback and region specialization, recursive fixed points, and failures of order/multiplicity information in effect sets. It does not infer a graph from these TypeScript fixtures. The [candidate grammar](EFFECT-GRAMMAR.md) distinguishes that model from the proposed source analysis.

</local-effects>
<pure-source-experiments id="experiments-pure-source">

## Pure-source and behavioural follow-ups

The interpretation and limits of these experiments are maintained in [PURE-EFFECTS.md](PURE-EFFECTS.md). Source admission, ordinary TypeScript checking, full production lint, and behavioural correspondence are separate gates. A research model passing one gate does not imply that it passes the others.

| Evidence | What it establishes within its stated scope | Important remaining limit |
| --- | --- | --- |
| [Cases 40–45](experiments/purity-attacks.md) | Two full-lint-admitted mutation backdoors; four rejected negative controls | The class/getter case is already rejected by production lint |
| [Case 46](experiments/operation-family-results.json) | Concrete operation/continuation correlation failure and variance controls | Current full lint crashes on the fixture; no general registry proof |
| [Case 49](experiments/pure-state-lowering-results.json) | One source-derived private-state elimination yields full-lint-compliant ordinary code | One finite equation, not a complete canonicalizer |
| [Case 52](experiments/protocol-refinement.json) | An independent finite protocol distinguishes permission from required behaviour | Conditional environmental progress and acyclic protocol |
| [Case 53](experiments/generator-flow-report.json) | Pure-source and full-lint-admitted generator stages preserve 72 native scenarios | Accepted queue-reordering mutant exposes a missing relation |
| [Case 54](experiments/archive-ack.json) | Actual archive callback protocol agrees across seven scenarios and 115 source/runtime comparisons | Threaded-path ownership; old states remain replayable |
| [Case 55](experiments/generator-composition-report.json) | Delegation and consuming-loop close agree on 298 native scenarios | Settled sequential requests and one selected child |
| [Case 56](experiments/dispatch-source-report.json) | Source-admitted live dispatch preserves 1,329 scenarios and 12,288 source/runtime calls | Production lint rejects; frame types do not encode every reachable history |
| [Case 57](experiments/promise-scheduling-report.json) | Actual SWR Promise stages agree on 15 pulse-relative traces and 432 source/runtime calls | Internal arithmetic/reporting is outside this report and subsequently addressed in case 59; arbitrary external Promise behaviour remains unresolved |
| [Case 58](experiments/fifo-source-results.json) | Source-bound FIFO insertion: three proved forms, six concrete refutations, one remaining unknown | Insertion relation, not whole-generator order or uniqueness |
| [Case 59](experiments/progress-state-report.json) | Pure progress/state stages agree with twenty standalone and twelve native pipeline scenarios; 517 positive source/emitted calls | Declared count/result projection and finite resources; owned downstream listeners remain open; production lint rejects |
| [Case 60](experiments/source-typing-obligations-report.json) | Eight source controls expose alias/storage, correlated-product, numeric-flow and contextual-void obligations; the numeric result mismatch passes full lint | All check/build and migration-admit; only two pass full lint; five of nine native results become migration tool diagnostics |
| [Case 61](experiments/flow-preservation-controls-report.json) | Eight controls distinguish public aliasing, copied references, repaired products, captures, evaluation order, callback reentry and an actual SWR generic-refinement failure | Thirteen native scenarios; all check/build and migration-admit, only two pass full lint; supplied entry views do not cover unseen narrower aliases |
| [Production write-rule trace](experiments/production-write-rule-trace.json) | Current and frozen rule identities explain the accepted tuple-alias write in case 60 | Source predicates and retained successful gates; lexical absence scans alone are not a semantic mutation proof |
| [Number extension](experiments/pure-adt-number-results.json) | Primitive Number source gate and lossless wire: nineteen fixture expectations, seventy compiled comparisons and forty controls | Finite evidence; six positive projects pass check/build but retain fourteen production-lint findings |
| [Imperative source migration](experiments/pure-state-source-results.json) | Symbol-bound heap/closure interpretation: seventeen fixture expectations and 198 source/native scenarios | Comparison tool, not pure-authoring admission; replayable worlds and bounded type checks |
| [Source-lowering metadata](experiments/source-lowering-analysis-results.json) | Source/IR structural joins with types, generic binder identities and lexical capture/call facts | No heap/value-flow preservation certificate, generation-readiness verdict or pure emitter |
| [Source-flow derivations](experiments/source-flow-preservation/results.json) | Twenty-four source entries: ten establish supplied-view preservation, six have concrete refutations, eight remain unknown | Shared trusted transfer kernel; unseen caller refinements and persistent/callback/generic lifecycles are outside established results |
| [Private-region compiler](experiments/pure-region-lowering-results.json) | Mechanical ordinary pure output for three actual SWR arithmetic helpers, with checked flow premises and bounded native/source/generated comparisons | Production lint remains separate; no general translation correctness or minimum-complexity theorem |

The [requirements ledger](PURITY-REQUIREMENTS.json) connects these results to the unchanged research objective. The [integrity audit](PURITY-AUDIT.json) checks retained evidence and document references; it does not turn bounded witnesses into proofs of whole-program equivalence.

</pure-source-experiments>
</experiment-notebook>
