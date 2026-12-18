<source-lowering>

# From checked source to generated pure implementations

<status id="lowering-status">

## Current result and remaining scope

The original pure replacements in [case 59](experiments/progress-state-report.json) are linked to actual SWR source, but their bodies were written by hand. The subsequent work derives flow evidence and ordinary pure arithmetic implementations from the source itself. Passing the imperative migration checker alone does not justify generation: its representation intentionally checks generic bounds, permits opaque boundary values and retains some type relations only as signature text.

This document separates static metadata, checked local flow derivations, compiler evidence and the broader preservation argument still needed. An analysis record is not a certificate merely because its fields describe the desired invariant. The full objective remains [pure application implementations with minimal necessary effect structure](PURE-EFFECTS.md); generating a larger interpreter around every function would not establish that objective.

</status>
<existing-ir id="lowering-existing-ir">

## What the existing source representation supplies

The frozen [migration interpreter](experiments/pure-state-source.mjs) extracts eighteen node forms and uses sixteen continuation-frame forms. It already resolves source bindings, preserves evaluation order and represents closures by code identities plus environments. Its source schema checks are useful runtime diagnostics for the comparison tool, rather than a proof that every TypeScript annotation remains true after every mutation.

| Source forms | Mechanical translation obligation |
| --- | --- |
| Literal, variable, closure, array | Preserve primitive values, binding identity, fresh allocation and captured references |
| Projection, assignment | Preserve location identity; for compound assignment retain the old value before evaluating the right-hand side |
| Unary, binary, conditional | Preserve primitive semantics, evaluation order and the selected branch |
| Owned call, member call, intrinsic | Resolve the actual operation; read a member's receiver and callable before evaluating arguments |
| Block, declaration, discard, return, throw, conditional statement | Preserve statement order, scope, completion and all preceding writes |

The existing continuation frames make saved operands explicit. They do not yet have the exact per-program types needed by the generated application. A universal value union paired with a universal frame union would permit combinations that the intended source relation excludes. Adding wrong-value or missing-location guards would conceal that loss of information.

Closure identity also matters. Equal code and captures do not imply the same allocated function: the admitted strict-equality operations can distinguish two closure allocations. The generated baseline therefore retains identity before any separately justified elimination.

</existing-ir>
<source-facts id="lowering-source-facts">

## Facts to retain from the actual TypeScript

Every generated control point needs a source span, the corresponding extracted node, its expression type, its live bindings and the continuation that consumes its result. Closure environments need actual free bindings and their alias relationships. Call sites need possible code identities, argument/result relations and any generic substitution. A binding name or rendered signature string cannot replace those relations.

Generic variables retain their binder identities. Knowing that a variable is bounded by `number` can help establish which primitive operation is intended; it does not establish that an arbitrary numeric result inhabits every possible subtype of that variable. Likewise, contextual `void` describes a use-site typing rule, not a guarantee that a call returns the JavaScript value `undefined`. TypeScript explicitly permits other returned values under such a contextual function type. [TypeScript handbook: return type void](https://www.typescriptlang.org/docs/handbook/2/functions.html#return-type-void). The actual returned value can be erased only when its discard is established.

Source type queries are evidence about the compiler's typing judgment. They do not establish heap invariance. The analysis therefore distinguishes static type facts from unresolved value-flow, alias, call and boundary obligations. Unsupported type forms and unresolved mappings remain explicit rather than being widened silently into a universal value type.

</source-facts>
<source-controls id="lowering-source-controls">

## Executable controls for those obligations

[Case 60](experiments/source-typing-obligations-report.json) compares eight small source programs with their official emitted JavaScript and the frozen migration interpreter. All eight pass official `check` and `build`; only the broad-cell and numeric-heap-flow fixtures pass full production lint. Every source shape is admitted by the migration grammar. The nine native calls complete normally, while the interpreter produces four normal results and five tool diagnostics.

| Fixture | Source observation | Migration observation | Full lint |
| --- | --- | --- | --- |
| Direct alias | A result declared as `0` is `1` after a wider alias writes | `RETURN_DOMAIN` | Rejects |
| Helper alias | The same result mismatch occurs through an owned helper | `RETURN_DOMAIN` | Rejects |
| String addition | Two strings concatenate to `"leftright"` | `NUMERIC_DOMAIN` | Rejects |
| Broad cell | Writing `1` remains within the declared Number result | Agrees | Passes |
| Fresh scalar copy | Writing the copied cell leaves the original `0` unchanged | Agrees | Rejects |
| Correlated discriminant | Changing only the numeric variant's tag returns `["text", 1]` with the original tuple identity; an already-text input remains valid | `RETURN_DOMAIN` for the numeric input; agrees for the text input | Rejects |
| Contextual void | A callable typed with a `void` result actually returns `7`, which the caller observes | Agrees | Rejects |
| Numeric heap flow | A Number-typed read contains a string after a write through an alias; addition returns `"x1"` | `NUMERIC_DOMAIN` | Passes |

- The exact accepted [numeric fixture body](experiments/cases/60-source-typing-obligations/fixtures/08-numeric-heap-flow/src/probe/probe.ts), with its named types declared in the adjacent [type file](experiments/cases/60-source-typing-obligations/fixtures/08-numeric-heap-flow/src/probe/probe.types.ts):

    ```ts
    const probe: TProbe = (...args) => {
        const narrow: TNumberCell = [args[0]];
        const wide: TNumberOrStringCell = narrow;
        wide[0] = "x";
        return narrow[0] + 1;
    };
    ```

Here `TNumberCell` is `[number]`, `TNumberOrStringCell` is a singleton tuple over the named `number | string` union, and `TProbe` returns `number`. No assertion, suppression, class, imported runtime dependency or artificial carrier is involved. The final function body is identical to the first candidate; the only changes needed for full lint were wrapping the type-only import and naming the nested scalar union. The report retains the original rejected formatting and a passing intermediate version with an unnecessary local, as well as the final minimal source and its three gate outcomes.

The five diagnostics are exceptions from the comparison tool. They are not source throwing completions, and they do not expose the transient current world. Treating them as generated application error variants would change the source behaviour. The string-addition control also demonstrates that refusing the Number-only interpretation does not establish impurity: concatenation of primitive strings is itself pure.

The numeric fixture is a current-linter counterexample to storage preservation. A mutable `[number]` is widened to a mutable `[number | string]`; the write accepted through the wider alias invalidates the first view. The relevant correction belongs in the relation between mutation authority, aliases and storage invariants. Merely requiring a Number type at the later addition cannot repair it. The fresh-copy control shows why shared storage and copied scalar values need separate treatment.

This is a typing counterexample, not evidence of an externally observable state effect: its mutated cell is private. The proposed pure-authoring gate still rejects the assignment. The migration question is whether annotations on existing imperative source suffice to generate sound narrow state types; this example shows that they do not. Eliminating its private state while preserving its actual string result and reconciling the false public Number signature are separate obligations.

</source-controls>
<production-path id="lowering-production-path">

## Why the current grammar admits the numeric witness

The accepted source is not passing a hidden allocation-invariance test. [Binding rules](../src/lints/rules/binding-form/binding-form.ts) admit its annotated `const` declarations, [tuple rules](../src/lints/rules/valid-tuple/valid-tuple.ts) screen tuple syntax, and [term ANF](../src/lints/rules/term-anf/term-anf.ts) permits the standalone assignment and directly returned addition. None of these connects the two bindings to one mutable location. The [parametric-flow rule](../src/lints/rules/parametric-flow/parametric-flow.ts) operates on arrow type aliases and exempts Number/Boolean floor codomains; it does not enforce invariance of these term aliases.

Neither the current checkout nor the frozen installed rule registry contains a `mutation-form` or `cell-form` rule. The [banned-terms implementation](../src/lints/rules/no-banned-terms/no-banned-terms.ts) contains a readonly diagnostic claiming that mutation forms are banned directly, but its actual rule composition has no assignment-rejection arm. That wording is not evidence of enforcement. The retained successful lint run is consistent with these concrete predicates.

The [production rule trace](experiments/production-write-rule-trace.json) retains the paired current/frozen file identities, relevant source spans, registry references and the exact accepted case 60 gate evidence. Its lexical scan records the absence of the named rules and selected tokens; that scan is not a semantic proof about every way JavaScript can mutate state.

Directly rejecting writes in the pure authoring grammar and proving a legacy-source translation are separate changes. The former closes an authoring escape; the latter still needs actual location and observation relationships. Generic `in`/`out` annotations alone cannot constrain the witness's two nongeneric tuple aliases. Conversely, a blanket prohibition on mutable widening would also reject private widening after the last narrow observation. Accepting that case safely requires ownership, escape and liveness evidence.

</production-path>
<flow-controls id="lowering-flow-controls">

## Aliases, sequencing and the actual generic handler

[Case 61](experiments/flow-preservation-controls-report.json) tests eight further source mechanisms before relying on the transfer checker. All eight pass official check/build and migration admission. The public-alias and nested-reference-copy fixtures also pass full lint. Thirteen native scenarios establish the following concrete observations; they are controls for the analysis, not universal preservation proofs.

| Mechanism | Native observation and implication |
| --- | --- |
| Aliased public inputs | Shared inner storage produces `"x1"` through a Number result; distinct storage returns `1`. Distinct parameter positions do not establish separation. |
| Copied reference | A fresh outer tuple retains the same inner location; writing through it still produces `"x1"`. Copying a reference differs from copying a primitive. |
| Branch repair | Four constructor/branch samples return valid final tagged tuples after transient mismatches. Intermediate and public states need distinct obligations. |
| Captured cells | One factory's reader and writer share state across calls; a second factory has independent state. An allocation site is not one globally unique location. |
| Compound assignment | Starting at `1`, a right-hand-side helper writes `10` and returns `2`; the compound assignment finishes at `3`, using the old left value. |
| Replaced callee | The selected old callable still runs after argument evaluation replaces its slot; the subsequent call uses the new callable. Results are `[11, 21]`. |
| Callback reentry | A no-op callback preserves the numeric read; an owned reentrant writer makes it produce `"x1"`. A callback signature supplies no write-preservation contract. |
| Actual generic completion handler | An exact copy of the retained case 59 source accepts a dependency whose progress count is literal `0`, then exposes `1` through that declared `0` result. |

The final witness refutes a specific generic relationship. The source's `TTransferComplete<D>` returns `[D, [N]]` after updating fields inside `D`. Keeping the same dependency reference does not keep every valid refinement of `D` true. The callback suspension snapshot separately retains the count-argument tuple `[0]`, while the progress count has become `1` and its byte count `7`. The `N` relationship and the mutated `D` relationship therefore cannot be treated as one claim.

This source copy receives 188 production-lint findings. It is a compiled generic-contract counterexample, not a new full-lint bypass or a refutation of the previous broad closed-pipeline comparisons. A truthful replacement needs to retain the unchanged count relationship while describing the resulting state with a family justified by its writes, instead of reusing `D` unchanged. That distinction motivates the state representation; it does not itself implement the required family or prove its composition.

The normal-completion records retain output and input alias graphs. Requests retain receiver and current-world identities, including the world returned by reentry. Interpreter-domain errors remain distinct from source exceptions and do not expose the transient final world. The branch-repair controls concern their supplied views: they do not prove that an unseen caller with a narrower alias remains valid after a public write.

</flow-controls>
<metadata id="lowering-metadata">

## What the new extractor checks

The [source-lowering analysis](experiments/source-lowering-analysis.mjs) joins the frozen migration IR back to the actual owned TypeScript and records its prerequisites. It checks parent/child structure and source origins, including synthetic concise-arrow returns and bare-return values. A position alone is insufficient: nested binary expressions, tuple accesses and calls can share the same starting coordinate. Unjoined or ambiguous mappings are analysis failures, rather than a reason to choose the first nearby source node.

Structured type records preserve generic binder declarations instead of replacing each variable with its bound. Lexical capture records identify free bindings, while call records distinguish the source use-site signature from known owned implementations. These are static relationships. A captured reference is not a proved heap invariant; a source-resolved declaration is not a complete dynamic call-target set; a resolved generic signature is not automatically a checked substitution preserving every input/output correlation.

The [retained report](experiments/source-lowering-analysis-results.json) binds its observations to source, configuration, compiler, migration IR and analysis implementation identities. Its replay and tamper controls concern those records. The numeric heap-flow fixture still has a static Number fact with an unresolved execution-domain obligation. The contextual-void fixture retains both the contextual `void` result and the implementation's returned Number information. Unsupported relations remain explicit unknowns.

The packet covers ten projects and nineteen source files: the selected case 59 migration source, the eight case 60 controls and one small production-coverage fixture. It joins all 437 extracted nodes across twenty-four functions, retaining seven generic binder identities, three lexical capture relations and fourteen call sites. Ten exact replays, nine regression controls and eight rejected tamper controls pass. The retained official check/build results pass for all ten projects; only case 60's broad-cell and numeric-heap-flow fixtures pass full lint. Prior project gates are reused by exact source/configuration/build/log identity; the coverage fixture has its own gate run.

Analysis uses the frozen migration compiler options recorded in each result. Seventy-two retained type-display comparisons separately agree with queries under the officially rendered configuration. Equality of those displayed types is neither semantic equivalence of the two configurations nor a proof of generic substitution. The analysis also has an explicit 10,000-type-node resource bound.

Coverage of the eighteen migration productions means that those metadata extraction paths have retained source examples. It does not mean all linter productions, all TypeScript syntax, every corpus function or every path through those examples has a preservation proof. This packet supplies neither a pure emitter nor a certificate that authorizes one.

</metadata>
<invariants id="lowering-invariants">

## Preservation obligations

A mutable location needs an admissible content family that is respected by every possible write through every alias. Checking only the type printed at the write site is insufficient. An analysis can attach abstract environments, heap invariants and possible code identities to source control points, then check entry inclusion and preservation across every successor edge. Reads derive their possible values from those heap invariants. Numeric operations require primitive Number values in that flow, rather than merely a Number annotation at one reference.

An allocation-site analysis can merge several concrete locations. Updating such an abstract location as though it were a unique concrete cell would lose possible earlier contents; a stronger update requires evidence of singleton identity. Fresh copies and shared aliases consequently need different treatment. Read-only covariance can remain useful where no write authority is conveyed; a blanket prohibition on all widening would discard that distinction. A read-only view does not freeze storage against another alias, and copying a reference still shares its location. A copied primitive value retains its own value.

Correlated products and tagged unions require a whole-state obligation too. A tag and its payload are not independent unions. A sequence of field writes can temporarily violate a public product type even when its final state is valid. The translation needs control-point-indexed states for those intermediate combinations, or a justified larger step whose intermediate state cannot be observed. It cannot assert the public invariant at every instruction without checking it.

Owned calls propagate actual code alternatives, captured locations and argument/result constraints. Unknown callbacks are not automatically external operations, and describing them as requests does not establish their resource authority. Reentry resumes against the current compatible world; a continuation retains scalar temporaries and references rather than a stale whole-world snapshot.

These obligations can be replayed as a finite source-bound derivation when a conservative analysis finds suitable invariants. Absence of diagnostics in the metadata extractor does not substitute for the preservation checks. The bounded checker below makes part of that distinction executable.

</invariants>
<verified-transfer id="lowering-verified-transfer">

## A bounded source-flow checker

The [source-flow checker](experiments/source-flow-preservation.mjs) consumes the actual migration IR and structured source metadata. Its property is preservation of the supplied entry views. For closed, nonrecursive tuple/scalar inputs, it covers union constructors and every compatible alias partition between nested input locations. The rest-argument tuple is freshly allocated. Primitive domains include the full JavaScript Number domain, with signed zero, infinities and NaN; positive results are not inferred from a finite set of numeric samples.

Each represented control path retains its own heap. Reads use the current contents of their actual abstract location, rather than reusing the TypeScript annotation at the read. Acyclic calls allocate distinct locations for each activation. Saved compound-assignment operands and selected callees precede right-hand-side and argument effects, respectively. Correlated products remain separate alternatives; changing a tag and then repairing its payload need not satisfy the final public type at the intermediate instruction. Observations and escape points still impose obligations.

The producer emits a derivation, and a separate verifier checks its source identities, complete entry cover and every local transfer's premises and conclusions. Both share the same transfer-rule kernel. This is implementation-connected checked evidence, with that kernel and input-cover construction trusted; it is not a mechanized soundness theorem about the checker. Concrete failed contracts require a checked concrete witness derivation before the report calls them refuted. Unsupported domains, incomplete analysis or unresolved operations remain unknown.

The scope distinction matters for mutable public inputs. Preserving the supplied `[number]` view after writing a Number does not establish preservation of an unseen caller's `[0]` view. Public writes therefore retain a modular-composition obligation. Generic parameters are not replaced by their bounds to obtain a preservation claim. Recursive inputs, cyclic calls, unknown external callbacks and captured or module-state lifecycles likewise remain unresolved. Canonical plain tuple/scalar ingress is a premise; arbitrary getters, proxies and ambient aliases are outside that representation.

The checker models primitive string concatenation as source semantics. This extends the flow analysis without changing the frozen migration interpreter's Number-only arithmetic semantics, and therefore does not create a correspondence claim for a string execution of that interpreter. The [retained results](experiments/source-flow-preservation/results.json) separate established supplied-view claims, concrete refutations and unknown entries.

The packet covers twenty-four entries in seventeen source projects: ten establish the stated supplied-view property, six have checked concrete counterexamples and eight remain unknown. Thirty-two represented input cases produce 1,244 local derivation nodes; every retained certificate is reread and verified. The six concrete witnesses also match official compiled returns and caller alias graphs. Seventeen domain tests, eighteen source-schema joins, ten semantic controls and eleven rejected certificate mutations exercise the declared boundary. All seventeen projects retain passing official check/build gates; only four pass full lint.

The three actual SWR arithmetic helpers establish their supplied closed entry contracts without public writes or external calls. The five other actual-source function bodies remain unknown, including factories, generic inputs and captured or callback state. The compiled generic counterexample in case 61 therefore remains useful separate evidence even though the flow checker cannot analyze that entry domain.

</verified-transfer>
<generation id="lowering-generation">

## Generated baseline and later simplification

The intended baseline has per-program control, closure and continuation variants. Each variant carries only the typed values meaningful at that point. Input and reply admission remain separate from ordinary execution. A missing internal invariant is a reason to refuse generation; a violated certified invariant is a compiler/checker defect, not a new application failure case.

| Layer | Result categories and responsibility |
| --- | --- |
| Source analysis | Report unresolved obligations, or supply a source-bound certificate after all required preservation checks exist |
| Boundary admission | Reject malformed input, replies or provenance before creating a valid machine state |
| Pure transition | Continue, return the current world and original result, throw with the current world, or describe a typed request and continuation |
| Driver | Maintain the authoritative world, deliver interactions and preserve the declared scheduling contract |

Returning the original result includes its observable alias graph. The case 59 return projection to a count or report-completion label is a later refinement under its actual consumer contract. Its two named progress cells, single count register, finite error labels and discarded snapshot calculation are also distinct choices; none should silently become a general translation rule.

A private region can disappear when its references cannot escape and its operations can be discharged without changing observations. In that case the result should be an ordinary pure function, rather than a gratuitous state or effect wrapper. Conversely, observable allocation identity, shared storage, exceptional state and scheduling cannot be erased solely to simplify syntax.

A total single transition does not establish termination of the complete source computation. An execution-budget pause is a tool outcome, and does not authorize interleaving unrelated Promise jobs into a synchronous source computation. Dynamic allocation, escaped closures, cycles in input graphs and authoritative continuation ownership also remain separate obligations from the finite control vocabulary.

</generation>
<private-regions id="lowering-private-regions">

## Mechanical elimination of private regions

The [private-region lowerer](experiments/pure-region-lowering.mjs) derives ordinary pure TypeScript for the actual `speedOf`, `progressOf` and `progressDue` helpers in the retained SWR source. It consumes the source IR and verified flow result, rather than selecting hand-written replacement bodies by function name. Private tuple slots become successive immutable values. A retained returned tuple is materialized once; references to the same retained location share that materialization. Branch-local arithmetic stays inside a branch helper whose arguments are the values actually used by that branch.

Lowering requires complete supplied-input coverage and checks the relevant flow evidence for public writes, external requests, escaping closures, source throws and observed identity. Each erased write joins to the source transfer that establishes its private target. These conditions justify attempting elimination; they do not independently prove that every generated expression is correct. The [result packet](experiments/pure-region-lowering-results.json) records compiler checks and native/source/generated comparisons separately from those premises.

Number operations retain source association and evaluation order. In particular, speed's multiplication and division remain conditional, whereas the original progress helper computes the ETA division before testing the speed. The source-resolved `Math.max(+0, x)` becomes `x <= +0 ? +0 : x` under the intact intrinsic and primitive Number premises. This rewrite follows the [ECMAScript maximum algorithm](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math.max): it keeps NaN and makes a negative-zero input produce positive zero; `x > 0 ? x : 0` would incorrectly replace NaN. No finite integer bound or generic identity relationship is invented for an arithmetic result.

Review exposed a genuine gap between premise checking and compiler correctness. A conditional expression could write different values to a private slot in its branches; the early compiler discarded both branch heaps and later returned the initial value. The retained [isolated reproduction](experiments/pure-region-lowering-fixtures/history/pre-conditional-write/reproduction.json) passes extraction, flow verification, target check/build and target pure admission, yet the original returns `1` or `2` while the generated function returns `0`. The repair refuses that expression-branch form until its continuation and heap merge are supported. Matching source write identifiers was insufficient to establish the missing state relation.

A second [admitted counterexample](experiments/pure-region-lowering-fixtures/history/pre-token-substitution/baseline.json) exposed identifier replacement inside quoted string tokens. The earlier generated helper changed the result for both `"v0"` and `"args[0]"` inputs. The [isolated repair](experiments/pure-region-lowering-fixtures/history/pre-token-substitution/repair.json) uses the pinned TypeScript scanner to replace identifier tokens without rewriting string contents. A separate [speculative-branch repair](experiments/pure-region-lowering-fixtures/history/pre-speculative-branch/repair.json) removes an orphan helper left by an abandoned lowering attempt; its evidence concerns unnecessary output, not a claimed runtime divergence.

The final retained comparison has 147 Number-edge scenarios across the three helpers, giving 441 agreements between native original, source interpreter, generated JavaScript and pure Number interpreter. Four allocation sites and all eight erased source write nodes are retained in the source relations. Eleven controls and the three isolated repair records remain separate evidence. The generated project passes official check/build and the additional pure Number gate. Full production lint reports 34 findings: twenty-eight primitive binding annotations, one unquantified arrow alias, three constants at wide positions and two canonical alias duplicates. The duplicate aliases are avoidable emitted structure, not evidence of a fundamental grammar conflict.

The output is a baseline source translation. Repeated pure projections and administrative bindings are still present. Deduplication, minimum complexity and a general translation-validation theorem remain separate work; a successful purity check and finite runtime comparisons do not imply any of them. Full production lint remains a separate gate, with truthful annotation and flow restrictions reported rather than bypassed with artificial carriers or generic correlations.

</private-regions>
<scope id="lowering-scope">

## Relationship to the ongoing research

This step addresses the missing translation in requirements R02, R04, R05 and R14 of the [ledger](PURITY-REQUIREMENTS.json). It does not establish a complete compiler, a unified scheduler, general generator composition, imported-library purity or the necessity of every permitted effect. The existing native/source comparisons remain evidence for their declared observations. They do not make the missing source relation true by analogy.

</scope>
</source-lowering>
