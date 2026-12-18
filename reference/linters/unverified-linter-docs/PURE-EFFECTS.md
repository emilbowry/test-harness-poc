<pure-effect-representation>

# Pure implementations and explicit computations

Research revision, 23 October 2026. This document replaces the admission policy proposed in [EFFECT-GRAMMAR.md](EFFECT-GRAMMAR.md). That earlier design accounts for possible effects but permits an implementation to introduce unnecessary mutation. Its source observations remain useful; its permission to author arbitrary checked writes is not the policy selected here.

This revision is being tested against actual TypeScript source. A mathematical model without an executable connection to that source is not evidence that the representation or linter is robust. Production linter and SWR implementations remain unchanged.

<decision id="pure-decision">

## 1. What changes

All ordinary application implementations obey the pure grammar, including implementations that construct effect descriptions. A return type, tuple shape, function name, or declaration that a function is effectful grants no additional language productions.

Internal state, errors, suspension, and control are represented explicitly. Their interpreters are pure transformations of explicit data. Only a sealed driver performs actual interaction with the host. The driver is not exposed as a callable that application code can import and invoke anywhere.

There are two distinct questions. Does the implementation execute hidden effects while computing its result? Does the result describe an unnecessary interaction? The first is addressed by the source grammar and execution boundary. The second needs an independently fixed behavioural specification and suitable equivalence rules. Merely recording a permission set answers neither question completely.

This is a candidate language and checker architecture, not a claim that adding a TypeScript `Program` alias achieves it. Cases 40 and 44 provide direct counterexamples to that claim.

</decision>
<requirements id="pure-requirements">

## 2. Requirements carried forward from the objective

- 1. The application grammar shall admit only computations whose execution is pure under the declared observation model.
- 2. The checker shall apply the application grammar to program builders, ordinary helpers, captured code, and continuations alike.
- 3. The checker shall reject an implementation that widens the effects or resource authority fixed by its specification.
- 4. The representation shall preserve the correlation between an operation, its arguments, its response, and its continuation.
- 5. The representation shall express state shared through aliases, closures, callbacks, and suspended computations without replacing shared references with stale snapshots.
- 6. The interpretation shall retain state changes on exceptional paths unless an explicit transactional operation specifies rollback.
- 7. The interpretation shall distinguish inert construction, synchronous execution, scheduled work, suspension, and later resumption.
- 8. The representation shall support consumer-driven generators, nested delegation, early close, and suspended finalizers.
- 9. The interpretation shall preserve synchronous callback reentrancy and the specified iteration behaviour of mutable collections.
- 10. The checker shall retain the existing small named stages, explicit domains, controlled captures, and complexity bound without granting effect-shaped exemptions.
- 11. When all effects of a finite computation are discharged by pure handlers, the normalizer shall produce ordinary pure code rather than retain a gratuitous effect wrapper.
- 12. The checker shall distinguish a conservative admission failure from a proof that the rejected program is semantically impure.
- 13. The evidence shall run concrete TypeScript representations and adversarial examples through the relevant checker and retain the observed outcomes.
- 14. A proof used as implementation evidence shall identify the actual checked representation, translation, primitive semantics, and implementation correspondence that it covers.
- 15. The design shall identify unsupported source mechanisms and unresolved semantic obligations explicitly rather than silently shrinking the objective to the executable prototype.

</requirements>
<contracts id="pure-contracts">

## 3. Purity, permission, and required behaviour

An ordinary specification fixes a function from inputs to a result. An interactive specification additionally fixes the permitted interaction protocol and the required result/progress behaviour. These are inputs to implementation checking. Inferring a permissive specification from the implementation would let the implementation authorize itself.

This does not mean type files can never change. A specification change is a visible change to the checked contract. The checker can expose that change and its consequences; it cannot establish that a human intended it. No representation can stop an agent with unrestricted editing authority from changing both a specification and its implementation consistently.

A capability limits which operations can be requested. It does not establish why they are necessary. For example, a program permitted to emit an audit message can emit two. A trace-inclusion specification can also accept doing nothing. A useful behavioural specification therefore contains obligations about completion or progress under stated environmental assumptions, as well as forbidden interactions.

Maximum purity has an enforceable reading here: ordinary source has no immediate host effects; all internal effects are interpreted as pure explicit transitions; no effect wrapper survives when its chosen handlers completely eliminate its effects; and the residual external protocol is constrained independently. This is not a claim of globally minimum resource usage among all equivalent TypeScript programs. A particular canonical fragment can have a stronger minimum-cost theorem once its observations, equations, and cost are specified.

The actual [protocol experiment](experiments/protocol-refinement.json) separates those obligations for five compiled TypeScript builders. Its independently stored [contract](experiments/cases/52-protocol-refinement/contract.json) requires exactly one `audit.emit` with the text `accepted`, then a result equal to the input and unchanged explicit state. All five builders pass pure-source admission and the same permission check. Across the complete declared domain of two inputs and two initial states, only the positive builder satisfies the protocol. Duplicating the request, omitting it, changing its payload, and changing the result fail distinct obligations. The checker interprets the exact compiled descriptions after comparing them with source extraction; fixture names do not decide protocol verdicts.

Completion here is conditional on the operation contract: the environment eventually returns the sole `Unit` reply and does not fail. Removing the progress premise, allowing an unmodelled failure, or declaring incomplete reply coverage produces `unknown`. Duplicate states/transitions, undeclared targets, and a false exhaustiveness claim produce an invalid-specification result. These seven controls prevent missing specification cases from becoming successful checks. The result is limited to finite input/state domains and acyclic protocols; it proves neither external-service liveness nor globally minimal implementations. Official check/build pass, while current production lint reports twelve findings separately.

</contracts>
<source-representation id="pure-source">

## 4. The TypeScript representation must be checked twice

First check the construction of a description. Then check the description. A pure-looking result does not retrospectively make its construction pure.

- This real fixture passes the current full linter but violates pure construction:

    ```ts
    const build: TBuild = (...args) => {
        STATE[0] = 1;
        return ["pure", args[0]];
    };
    ```

The source is [case 40](experiments/cases/40-program-builder-write/src/probe/probe.ts). Its ordinary type is the same as the companion pure builder. The new grammar must reject the write before it reasons about the returned tuple.

- This real fixture also passes the current full linter:

    ```ts
    const effect: TStep = (...args) => {
        STATE[0] = 1;
        return args[0];
    };

    const build: TBuild = (...args) =>
        ["pure-map", effect, args[0]];
    ```

The source is [case 44](experiments/cases/44-program-executable-callback/src/probe/probe.ts). Constructing the outer tuple does not perform the write, but the tuple contains executable host code that does. A data-only interpreter cannot accept that callback merely because its declared arrow returns the input type.

The selected normalized representation uses checked code identities and immutable environments for continuations. A source-level named function can elaborate to that representation only after its body and all reachable callees pass the same source checks. The code identity is assigned by the checker; a user-authored string, cast, or nominal-looking alias is not evidence that a callable was checked.

The pure source grammar excludes raw mutation, ambient mutable capture, unchecked calls, accessors/proxies, effectful coercion, native Promise creation, and arbitrary host functions embedded in descriptions. These exclusions are not a definition of semantic impurity: private mutation can be observationally pure. They select an authoring language with a stronger construction guarantee. A future compiler may lower pure code to private mutable storage under a separate semantics-preservation argument.

Plain `readonly` is insufficient because another alias can write the same storage. Values crossing the driver boundary need a representation-preserving ingress operation; accepting a caller-supplied object solely because it has a structural TypeScript type admits getters and mutable aliases.

The class/getter example in [case 42](experiments/cases/42-program-accessor-payload/src/probe/probe.ts) is a rejected negative control. The existing linter already rejects class declarations and class expressions with `class mints nominal identity by declaration`, as its [retained diagnostics](experiments/results/42-program-accessor-payload/lint.stdout.txt) confirm. This example demonstrates a limitation of a TypeScript structural annotation alone. It is not compliant source, a missing class ban, or an additional current-linter loophole.

The original scalar and structured-data bridges preserve JSON data observations. For example, a builder returning `[item, item]` can extract to two structurally equal records without preserving their shared JavaScript identity. This is appropriate only while reference equality, mutation, and accessor observations are excluded. Escaping shared locations require the explicit identity/store representation described below; JSON equality is not evidence that such locations were preserved.

The additional [structured-data checker](experiments/pure-adt-checker.mjs) derives schemas from actual source declarations and checks every owned arrow and every branch before execution. Its public entry accepts JSON text, checks that it is text before parsing, validates the declared schema, and reconstructs frozen plain data. It does not accept arbitrary host objects with matching TypeScript annotations. Fixed tuples, required record fields, tagged unions, literal refinements, and recursive data are supported in this fragment. A public entry with unresolved generic variables is rejected; direct generic helper calls retain those variables and rely on the official compiler for substitution and ordinary expression typing.

The separate [closed-specialization adapter](experiments/pure-adt-parametric.mjs) now checks selected generic public entries without replacing their variables by broad constraints. It snapshots the actual source, adds a forwarding entry for an explicit type substitution, runs official check/build, and applies the unchanged structured-data checker to every owned body. The resulting certificate retains the instantiated input and result schemas and checks source, configuration, and emitted-code hashes before use. The forwarding entry is verification scaffolding; application source keeps its original generic function. Its production lint result is recorded separately and is not an application-language exemption.

The [focused controls](experiments/pure-adt-parametric-results.json) contain six certificate expectations, six compiled comparisons, and three refused selectors. An explicit singleton substitution rejects a different literal in either input or result. An explicit union admits either member; it does not establish that a particular output member came from a particular input. A deliberately broad source result remains broad. These are certificates for chosen closed instantiations, not a theorem quantified over all substitutions or an independent proof of TypeScript's generic typing. A mutation of retained emitted code is rejected before execution.

The versioned [Number extension](experiments/pure-adt-number.mjs) adds primitive arithmetic without changing the frozen structured-data checker. It admits binary `+`, `-`, `*`, `/`, `>`, `>=` and `<=`, plus unary minus. Arithmetic and ordered-comparison operands must have primitive Number types, including genuinely Number-constrained generic variables. All owned bodies, branches, imports and call targets still pass the source gate. The admitted operators preserve ECMAScript evaluation order and binary64 results; they do not use real-number algebra, reassociate expressions, or infer safety from a helper's name. The [ECMAScript Number operations](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-numeric-types-number-add) make this distinction observable: rounding, signed zero and non-finite values belong to the semantics.

Ordinary JSON cannot retain that domain: [JSON serialization](https://tc39.es/ecma262/multipage/structured-data.html#sec-serializejsonproperty) replaces non-finite numbers with `null` and loses zero's sign. The [tagged wire codec](experiments/pure-number-wire.mjs) therefore carries canonical finite Number text and explicit `"-0"`, `"NaN"`, `"Infinity"` and `"-Infinity"` atoms. Its public ingress accepts primitive text and reconstructs frozen plain data. The encoder is not a purity certificate for arbitrary supplied objects. NaN payload bits are outside the observations, and TypeScript's literal `0` schema admits both signed zeros even though their wire encodings differ.

The [Number report](experiments/pure-adt-number-results.json) retains nineteen fixture expectations, seventy source-interpreter/emitted comparisons, forty controls and fourteen unchanged base-checker admission joins. All six positive projects pass official check/build. Full production lint still rejects them with fourteen substantive findings concerning broad-number witnesses, constants in broad scalar slots, flow correlation, and the deliberate generic or closed-entry controls. Those conflicts are exposed for grammar refinement; no dummy carrier, fabricated numeric refinement or effect exemption was added. The report is finite implementation-linked evidence, not a proof of every IEEE operation or a domain invariant for counts and durations.

Recursion is restricted by source provenance. Every self-call must pass a strict constructor subterm through the same designated formal slot. Aliasing that subterm is allowed; rebuilding an equal-sized value, wrapping the original input, alternating decreasing slots, mutual recursion, and an uncertified helper result do not establish descent. Finite acyclic ingress data and immutable construction give a decreasing finite-tree measure under these conditions. The checker implementation is tested against concrete counterexamples; this argument is not a machine-checked proof that its analysis is correct.

- The actual generator model uses the admitted recursive stage below, whose tail projection decreases slot zero:

    ```ts
    const append: TAppend = (...args) => args[0][0] === "nil"
        ? ["cons", args[1], ["nil"]]
        : ["cons", args[0][1], append(args[0][2], args[1])];
    ```

This is an additional purity/data/recursion gate. Existing naming, complexity, ANF, shape, and dependency-relevance rules still apply separately; passing it is not full dialect admission. The executable checker also has resource bounds. Exceeding them yields `RESOURCE_LIMIT`, distinct from `DATA_DOMAIN`; its bounded API is not claimed to be closed under arbitrarily large repeated transitions. A terminating transition can still participate in an indefinitely running interactive service through explicit suspension.

</source-representation>
<operation-family id="pure-operation-family">

## 5. Dependent operation families without general HKTs

The finite operation domain indexes one family of rows. Each row contains that operation's argument and response types. Arguments and responses are projections of this same family, so they cannot drift through independently duplicated case definitions.

A handler is a dependent product over operation names. An individual request is a dependent sum: there exists one selected operation, with arguments and a continuation for that operation's response. A product of three independent unions loses this relation.

- Schematic TypeScript for the request portion; this alone does not establish continuation safety:

    ```ts
    type TOperation = "read" | "write";
    type TUnit = undefined;
    type TReadArgs = [];
    type TWriteArgs = [number];
    type TReadRow = [TReadArgs, number];
    type TWriteRow = [TWriteArgs, TUnit];
    type TOperationRow<K extends TOperation> =
        K extends "read" ? TReadRow : TWriteRow;
    type TRequestCase<K extends TOperation> =
        [K, TOperationRow<K>[0]];
    type TRequests = {
        [K in TOperation]: TRequestCase<K>
    };
    type TRequest = TRequests[TOperation];
    ```

The complete continuation also depends on the selected operation's response type and its own result type. In normalized form it contains a checked code identity and explicit environment, not a field of arbitrary JavaScript function type. Where the response depends on an argument, such as the schema of a selected store location, the row must retain that argument index too. Widening every response to a union is not a substitute.

The concrete [operation-family fixture](experiments/cases/46-dependent-operation-row/src/probe/probe.types.ts) exposed a compiler-level correlation failure. Under the pinned `tsgo` compiler, a write-response continuation could inhabit the read-request slot through the same generic continuation alias, while an explicitly expanded read-response arrow rejected it. In the strongest [runtime witness](experiments/cases/46-dependent-operation-row/variants/used-write-reply-typed-call/src/probe/violation.ts), the checked TypeScript itself calls that continuation with a read response and annotates the result `TProgram<TBit>`; the compiled result is `["done", undefined]`. The observer only reads the exported result. This is an observed assignment/runtime discrepancy, not a diagnosis of the compiler's internal algorithm.

Explicit `in K` and `in out K` annotations both retained the valid fixture and rejected the mismatched continuation in the measured controls. This is a useful concrete improvement for that encoding. It is not a general purity certificate or a theorem that TypeScript's structural assignments preserve every dependent correlation. The normalized representation must still check each code body's actual domain and the operation response it receives.

- The actual contravariant control retains the single indexed row and changes the continuation declaration:

    ```ts
    type TSignature = { [K in TOperation]: TOperationRow<K> };
    type TReplyInput<K extends TOperation> = [TSignature[K][1]];
    type TResume<in K extends TOperation, A extends TBit> = (
        ...input: TReplyInput<K>
    ) => TProgram<A>;
    ```

The [17-variant report](experiments/operation-family-results.json) preserves the complete source, compiler/configuration identity, diagnostics, and runtime outputs. A first-order code/environment control also rejects a mismatched code in this bounded encoding, but does not certify a general code registry or interpreter. All these controls concern actual TypeScript assignments; they do not authorize embedding unchecked callables in a computation description.

This uses a fixed indexed family. It does not quantify over an arbitrary type constructor and therefore does not require a general `Monad<M>` interface. There is still a real rule change to discuss: the current constructive-elimination rule rejects the natural finite operation case split. Adding dummy type parameters or an irrelevant inference wrapper to evade that check would reproduce the pattern-copying problem.

The current `unify` heuristic also detects parallel conditional families over the same domain. Keeping one row family and projecting it is both more coherent and less duplicative. Unit and the empty tuple need explicitly designated intrinsic treatment; they should not require artificial dependencies. On this complete fixture the current full linter crashes in constructive-elimination rather than returning a normal admission decision. The independent check/build results must not be described as current full-linter compliance.

</operation-family>
<core id="pure-core">

## 6. A closed computation grammar

The semantic representation contains values, named code, and instructions. It never stores an arbitrary host-language callback as an instruction.

- The structural core, before effect-specific operations are interpreted:

    ```ebnf
    value        = scalar | product | variant | checkedCodeEnvironment ;
    expression   = value | name | purePrimitive | pureCall | projection ;
    computation  = return expression
                 | let name = expression in computation
                 | choose expression computation computation
                 | request operation arguments continuation
                 | handle computation handler
                 | recur checkedCodeEnvironment ;
    continuation = checkedCodeId immutableEnvironment ;
    ```

This grammar is an intermediate representation, not permission to evaluate arbitrary JavaScript that happens to construct such an object. The concrete source checker must establish the construction path. Every operation, primitive, code identity, and projection is resolved to its declaration and representation; spelling a call `pure`, `map`, or `request` grants no authority.

The existing ANF and closure opinion help here: compound expressions become named edges, and captured values become an explicit stage environment. The complexity limit still applies to source stages and handlers. Definitions do not get a larger language merely because their return type is a computation.

A finite description can be folded structurally. Long-running servers and recursive interactions require a resumable state machine or guarded recursive description; constructing an infinite ordinary JavaScript object is not the representation. A total single step does not prove that the full run terminates, produces another interaction, or avoids starving other work. Those are separate progress obligations.

[Interaction Trees](https://perso.ens-lyon.fr/yannick.zakowski/papers/itrees.pdf) provide a relevant precedent for pure descriptions of recursive interactive behaviour. Their existence supports this representational direction; it does not establish that the present TypeScript translation is correct or that equivalence is decidable in the chosen fragment.

</core>
<state id="pure-state">

## 7. Internal state becomes explicit data

A private-state handler translates a computation into a function of initial state producing a result and final state. Composition passes the state resulting from the first computation into the second. A stateful function does not gain ambient access to the whole application's store.

Aliases are represented by equal typed location identities into one explicit store. A closure carries the relevant identities and immutable value captures. Reading a location consults the current store; it does not read a copy captured when the closure was created. Persistent state returned through several closures remains part of the enclosing machine state, not a private state region that can be discarded.

A location has one invariant storage schema for its lifetime. Mutable writes cannot exploit covariant TypeScript views to install a value of an incompatible type. Generation-aware identities or fresh abstract identities prevent a stale reference from denoting a later allocation. Reference equality is an admitted observation only when explicitly represented; pure structural data should not accidentally inherit JavaScript allocation identity as an extra observation.

A scoped handler may erase a region only after proving that no reference to it, callable environment containing it, task, suspended generator, registered callback, or externally visible descriptor escapes. If that proof is missing, preserve the region explicitly. Returning the region's contents is different from returning authority to mutate the region.

For the strict authoring policy, state interpretation itself can be an immutable transformation. An in-place implementation of that interpreter is a compiler/runtime optimization requiring correspondence evidence. It is not an exemption for application functions to mutate arbitrary input objects.

The [archive acknowledgement experiment](experiments/archive-ack.json) connects this issue to actual SWR source. `archiveEntries` yields a `recorded` callback that closes over its current file list; `zip` calls it after compressed iteration finishes and before yielding the descriptor. The replacement [source model](experiments/cases/54-archive-ack/src/archive/archive.ts) receives completion data and threads an immutable owner-indexed record list through explicit stages. It admits no raw JavaScript callback. The types distinguish measurement, acknowledgement, descriptor emission, central-record construction, and owner resumption, so the next entry cannot be requested through the same state before that sequence completes.

Seven scenarios agree with a source-derived oracle, with 115 source-interpreter/compiled transition comparisons. The oracle retains the actual `zipDate`, `zip`, and `archiveEntries` source spans, two stated telemetry substitutions, and in-memory primitive fixtures. Expected byte counts and digests are computed independently from the fixture contents. The observations preserve run/file order, normal manifests, failures before acknowledgement, and cancellation at the header, final compressed yield, and descriptor. Descriptor cancellation occurs after acknowledgement but before the producer resumes. This is an event-fed ownership protocol, not a replacement implementation of compression, ZIP bytes, filesystem traversal, or Node stream scheduling. Official check/build pass for both projects; production lint rejects them separately.

The ownership limit is concrete. A retained callback from the original source can be called again after its producer has resumed; the oracle demonstrates that repeated mutation. The immutable replacement rejects repeated acknowledgement from the current progressed state, but an old state can be replayed or forked. Its once-only result is therefore about each threaded path of the closed `zip(archiveEntries(runs))` protocol. Structural TypeScript has not supplied linear or globally unforgeable ownership. A general boundary must retain the authoritative current state or establish an equivalent ownership discipline.

The subsequent [imperative source interpreter](experiments/pure-state-source.mjs) supplies a migration comparison for selected existing code. It resolves variables and owned calls through TypeScript symbols, extracts closure code identities and captured heap references, and represents tuple allocations by distinct locations. A host call produces a request containing its receiver, arguments, current world and continuation; it does not execute an arbitrary host callable inside the interpreter. Normal completion, throwing completion and suspension all retain the resulting world. A parent can resume after synchronous reentry using the descendant world rather than restoring its earlier snapshot.

This is explicitly an imperative-source migration tool, not the pure authoring gate. It accepts selected tuple writes so that their effects can be compared with the immutable replacement; it does not bless those writes as the desired implementation. Its bounded fragment excludes loops, native async/generators, `try`/`finally`, ordinary functions with `this` or `arguments`, dynamic indexing and arbitrary host objects. Module initialization is restricted to ground values and arrows. Normal host replies and owned returns are checked against their declared schema bounds; protocol rejection remains distinct from a source throw. Generic schemas check bounds, not parametric correlation; opaque boundary types provide no purity evidence. Recognizing the actual standard-library `Math.max` symbol in this migration tool assumes the intact native intrinsic and grants no application-level whitelist exemption.

Adversarial review produced actual repairs. Reusing a world object after a nested throw could make its ancestry point to itself, hanging a later outer resume; every finalized world now receives a fresh version without rewriting an existing parent's identity. An erased ambient declaration incorrectly supplied a runtime value, while `await using` was misclassified through an overlapping flag bit. Both source forms are now rejected. The [migration report](experiments/pure-state-source-results.json) retains these pre-repair witnesses and the bounded regressions. Lineage checks still do not establish linear ownership: old worlds remain replayable, and the surrounding driver must choose the authoritative branch.

The retained migration suite matches seventeen admission expectations: eight accepted migration fixtures and nine unknown or rejected source forms, plus two inherited rejection controls. All 198 declared source-interpreter/native-emitted scenarios agree. All seventeen projects pass official check/build; all seventeen fail current production lint. The distinction matters because an imperative comparison fixture is not an example of the intended pure authoring language, and unsupported source is not thereby proved semantically impure.

The subsequent [source-lowering investigation](SOURCE-LOWERING.md) separates this comparison tool from a generator of typed pure implementations. The current IR does not preserve every expression type, generic relation or lexical capture, and a TypeScript use-site type is not an invariant of mutable shared storage. A source-derived generator needs those facts plus a checked preservation argument. Merely porting the interpreter to a universal value/frame union would admit invalid combinations and require runtime guards for relations the intended application types should establish.

[Case 60](experiments/source-typing-obligations-report.json) makes that limitation executable. Eight additional fixtures pass official check/build and migration admission. Across nine normally returning native calls, five interpreter runs instead report `RETURN_DOMAIN` or `NUMERIC_DOMAIN`; these are tool diagnostics without the transient current world, not source exceptions. In the numeric heap-flow fixture, a mutable alias writes a string into a Number-typed cell and the declared Number result is actually `"x1"`. That fixture passes full production lint. A source generator must establish storage and value-flow preservation, or refuse the typed lowering; successful migration admission alone cannot justify it. The accompanying [source metadata analysis](experiments/source-lowering-analysis-results.json) supplies exact joins and prerequisites, but does not yet discharge those obligations.

The [case 61 controls](experiments/flow-preservation-controls-report.json) add public aliases, copied references, temporarily invalid products that are repaired before return, repeated closure allocations, compound-assignment order, saved callees and callback reentry. They also instantiate the actual SWR completion handler with a literal-refined dependency: its write invalidates `D`, while the separately retained count argument `N` remains unchanged. A state family must describe the changed contents rather than infer unchanged type refinements from unchanged reference identity. These are eight compiled source controls with thirteen native scenarios, not a universal preservation argument; only the first two pass full current lint.

The subsequent [source-flow checker](experiments/source-flow-preservation/results.json) verifies local derivations across complete represented tuple/scalar entry domains and compatible aliases. Ten of twenty-four entries establish preservation of their supplied views, six have concrete refutations and eight remain unknown. Its producer and verifier share a disclosed trusted transfer kernel. [Private-region lowering](experiments/pure-region-lowering-results.json) uses this evidence to generate ordinary pure code for the three actual arithmetic helpers. The generated-expression relation still needs its own argument: review found compiler errors even when the flow premises, source write joins and emitted purity checks passed. [SOURCE-LOWERING.md](SOURCE-LOWERING.md) retains those failures, repairs, gates and remaining proof boundaries.

</state>
<failure id="pure-failure">

## 8. Errors, cleanup, and state order

An explicit outcome distinguishes a normal result from a failure. When failure follows a state transition, the resulting state remains present. Returning only either a successful state/result pair or an error would incorrectly lose writes before failure.

A synchronous handler covers only its protected computation. Work after the handler is outside that protected scope. Finalization receives the retained completion reason; normal finalization preserves it, and abrupt finalization replaces it according to the selected operation's semantics. Discarding a return value does not discard a request or cancel scheduled work.

Cleanup is not an inverse proof. Releasing a handle may fail; successful release does not undo previously observable output. At-most-once ownership of a release action and eventual release under environmental assumptions are different obligations. An acquire/use/release protocol needs to specify acquisition failure, body failure, release failure, cancellation, and whether release can suspend.

Handler order is meaningful. Handling failure inside state gives different rollback behaviour from a deliberately transactional handler. The canonical form must record this order rather than commute handlers merely because their effect labels differ.

</failure>
<scheduling id="pure-scheduling">

## 9. Scheduling is also explicit state

A complete local execution model needs a typed store, fresh identities, continuation frames, task/resolver state, job queues, generator frames, and outstanding external calls. Its transition function is pure. The driver owns the actual host queue and maps host events into explicit inputs.

A step can continue internally, request an external operation with a continuation, wait for an input, yield to a consumer, or finish with a result and state. The application does not receive the whole machine state as an unrestricted parameter. Each operation accesses only the state component and resource authority declared by its signature.

Native Promise semantics supplies concrete obligations for a migration from existing code: executor invocation is synchronous; reaction jobs are later; awaiting even an ordinary value suspends; resolution can adopt another task; the original resolver pair is spent independently of eventual settlement. Direct self-resolution rejects, while an indirect adoption cycle can remain pending. A cold computation description must not silently replace an already-started task. The earlier [local effect grammar](EFFECT-GRAMMAR.md#effect-async) records additional timing distinctions; those observations survive the new pure authoring policy.

The [source-connected Promise experiment](experiments/promise-scheduling-report.json) now follows the actual SWR transfer chain through nine retained source spans. Constructing `ftpTransferFor` is inert; its callback later reports transfer start, registers progress, and calls `downloadTo` before installing `.finally`. The stop callback calls `trackProgress()` without returning its result. Consequently a pending Promise returned by the supplied client does not delay this cleanup, while a synchronous throw replaces the prior outcome. A synchronous download-setup throw happens before the finalizer is registered. These observations come from compiled extracted source with controlled in-memory boundaries, not from interpreting the name or shape of its effect wire.

The pure scheduler model represents Promise states, reactions, adoption, and a FIFO job queue as immutable data. Its declared scheduling rules retain separate jobs for `then` returning a Promise, `finally` restoration, and the two `Promise.all` subscriptions. The corresponding normative obligations are in the ECMAScript algorithms for [finally](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise.prototype.finally), [Promise.all](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-performpromiseall), and [thenable adoption](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-newpromiseresolvethenablejob). For 15 declared configurations, the model and compiled native source agree on ordered source events, supplied microtask pulses, and settlement/rejection events; 432 retained transitions also agree between source interpretation and emitted JavaScript. Three input controls reject unsupported configurations. Official check/build pass for both projects; production lint reports 290 model findings and 141 oracle findings separately.

This supplies a concrete limit on removing apparently redundant carriers. `gateTransfer` waits on the started transfer and a resolved copy of the previous count, then selects the count. Replacing it with a direct `then` preserves the tested result or rejection but changes observable ordering. In the settled control, the original selector runs after the first supplied pulse and its output after the second; the direct form selects before the first pulse and produces its output before the second. Both complete with the same value. The report retains both source forms and complete traces. Removing the scheduling structure therefore needs an observation contract that actually permits this difference; projecting away one tuple coordinate is insufficient evidence.

The scope remains a finite scheduler witness. The compared states are reachable from the 15 supplied configurations, with 20 observer pulses and a bounded job budget. The native side uses genuine native Promises; the structural `IAsyncPromise` declaration does not establish that an arbitrary external implementation returns one. Thenables, subclasses, resolver races, arbitrary callback graphs, delivered FTP progress callbacks, and host rejection-reporting timing remain outside the evidence. Completion arithmetic, shared progress-state mutation, and reporting are also unresolved internal handlers: the pure scheduler uses explicit stage tokens, while numeric results and counters are checked separately only for fixed native inputs. Those internal functions have not become sanctioned external operations merely because this experiment stops at their boundary.

The subsequent [progress-state experiment](experiments/progress-state-report.json), case 59, replaces that selected internal boundary with [actual pure TypeScript stages](experiments/cases/59-progress-state/src/progress/progress.ts). Its source oracle includes `transferCompleteFor`, `progressReporterFor`, `progressDue`, `progressOf`, `speedOf` and the owned `progressSend` body. Shared state and file tuples become explicit locations, while closures retain location identities. The model reads a captured file's current size when completion is invoked. It writes completed files, then bytes, before requesting the clock. The continuation retains the old reporting timestamp, but reads the current world after a reentrant clock callback. It writes the new timestamp before requesting the listener. A thrown clock or listener therefore preserves exactly the writes preceding that call.

The numerical domain comes from the source declarations, which use broad Number types. Ordinary, fractional, rounded, signed-zero and non-finite cases are therefore compared without silently narrowing the source to safe nonnegative integers. Exceptional numeric inputs and recursive supplied callbacks are signature or boundary controls, not claims that these states arise during a normal transfer. The pure replacement computes the progress snapshot only when a report is due. That removes discarded work from the original unreported branch: under admitted primitive Number operations and unobserved fresh allocation, the omitted calculation cannot call a coercion, mutate state or throw an application exception. The clock call and timestamp/listener ordering are preserved. This is one justified elimination, not a global minimum-complexity result.

The copied scheduler retains the actual gate and its jobs. A single Number register carries the count through this closed pipeline because the prior, retention, gate, completion and selection stages preserve that count; increment is the sole change, and the declared downstream consumers do not later observe the old value. This is a source-liveness argument for this pipeline, not a generally correlated Promise payload representation. The comparison records actual intermediate Number values as well as state, request payloads, failures and pulse ordering. At synchronous report/completion entries, the imperative source interpreter follows the original alias graph alongside the pure implementation, retaining the original returned carrier references instead of silently deep-copying them. Native extracted source supplies the Promise scheduling observations; this imperative interpreter does not interpret native Promise machinery.

The observation contract remains narrower than arbitrary JavaScript contextual equivalence. The pure result projects completion to its consumed count and reporting to completion, rather than preserving otherwise discarded dependency-carrier identity. The two progress and two file locations are explicit finite resources. Native receiver relationships are retained in the source comparison, while the pure boundary does not model arbitrary mutation of receiver arrays. Error labels cover the supplied failure cases, not every possible thrown value. Reentry is exercised by the standalone handler scripts; the twelve pipeline scenarios do not combine boundary-triggered reentry with Promise scheduling. The original listener may return a Promise which `progressSend` ignores. Actual web and collection listener bodies remain owned work to translate; calling them a boundary here does not turn them into sanctioned external dependencies.

The final case 59 packet retains twenty standalone native/pure scenarios and twelve native Promise pipelines. Nineteen standalone scenarios also run through the source interpreter; the file-change-after-capture control remains native/pure-only. There are 517 positive pure-source/emitted comparisons, with another 39 in a separate payload-state corruption control. The positive pipelines retain 61 live source-world joins and the control another six. Twenty-six fixed assertions check selected states, payloads and outcomes independently of cross-implementation equality. The corruption changes the carried count from `2` to `99`: event order and progress state remain equal, but numeric observations distinguish the resulting `100` from `3`. This checks the observer's sensitivity; it is not a source-code mutant or a new linter rejection.

Official check/build pass for the pure model, native oracle and imperative migration project. Full production lint rejects all three, with diagnostic partitions retained. The new progress implementation has seventeen remaining findings concerning unquantified flow aliases, honest broad scalar aliases and constants in broad scalar slots; routine staging, annotation, complexity and multiple-return findings were removed. The copied scheduler and oracle have separately recorded findings. Research admission and behavioural agreement therefore do not imply current dialect compliance.

Synchronous host callbacks require nested interaction. Before calling the host, the driver retains a resumable parent frame. A callback reenters the current model, and the parent resumes using the callback's updated model. Restoring the pre-call state would erase callback changes. Reentry does not by itself permit draining unrelated microtasks.

Live collection iteration is not necessarily a snapshot fold. In a live Set traversal, deleting an unvisited entry skips it, added entries may be visited, and deletion followed by reinsertion can revisit a value. A faithful representation needs ordered entries, deletion state, and an iteration cursor against the current collection. Nested dispatch adds another frame rather than overwriting the outer cursor.

The actual [TypeScript dispatch model](experiments/cases/47-live-dispatch-transition/src/dispatch/dispatch.ts) implements this mechanism using immutable slots, tombstones, independent cursors, and explicit callback/dispatch frames. Its compiled JavaScript matches a separate native `Set` oracle on all 1,329 tested scenarios, including nested additions/deletions and resumption after reentry. The [report](experiments/reentrant-dispatch-report.json) fixes the bounded scripts and observations. It excludes thrown callbacks, async scheduling, arbitrary listener bodies, and SWR transport arbitration. Official check/build pass; the current full linter rejects the representation with 120 findings. This experiment has not been admitted by the source-checker prototype.

The subsequent [case 56](experiments/dispatch-source-report.json) brings that same mechanism under the unchanged structured-source checker. Its 25 function bodies retain live slots, independent nested cursors, and callback frames. Types distinguish empty, dispatch-headed, and callback-headed stacks, and a done transition requires an empty stack. All 1,329 native observations and prior-model transition counts agree; 12,288 retained calls agree between source interpretation and emitted JavaScript on the same decoded inputs. Eleven compiler controls challenge the narrowed stack/transition shapes. Official check/build pass. The recorded full lint gate fails with 40 findings: 38 in selected source and two in a retained earlier attempt, with the command's source scope recorded in the report.

These type controls establish particular constructor constraints. They do not encode every reachable stack history: arbitrary mixtures of frame variants remain type-admitted even where actual execution alternates dispatch and callback continuations. Native correspondence concerns the retained reachable scenarios, not every value inhabiting the state type.

That earlier attempt exposes a conflict worth preserving. Replacing short-circuit searches with eager right folds reduced local branching, but traversed irrelevant tails. In a 150-slot lookup at cursor zero, it used 6,254 source-interpreter steps against 113 for the selected implementation. In the retained first-rule-hit control, the eager candidate exhausted the interpreter budget while the selected source completed. These counts concern interpreter evaluation, not total parsing/ingress cost or a wall-clock benchmark. The chosen source restores short-circuit behaviour even though it retains complexity and early-return findings. A suitable future rule would justify descent across small named stages, or provide a lazy elimination form; unnecessary traversal is not an acceptable substitute for such a rule. Neither the preserved output agreement nor the pure grammar establishes globally minimal work.

Algebraic handlers can express asynchronous control; [Structured Asynchrony with Algebraic Effects](https://www.microsoft.com/en-us/research/wp-content/uploads/2017/05/asynceffects-msr-tr-2017-21.pdf) gives a concrete precedent. It does not establish that a proposed scheduler preserves ECMAScript or the observed SWR behaviour. Differential traces against native executions remain required for those claims.

</scheduling>
<generators id="pure-generators">

## 10. Generators and backpressure are not optional coverage

The expanded SWR inspection found nested async generators, delegation, consumer-driven backpressure, suspended finalization, and callbacks returned in yielded data that mutate the producer's retained state. These cannot be represented correctly by eagerly collecting a list of requests.

A generator identity points to a suspended frame and its environment. Async generators also retain a queue of `next`, `return`, and `throw` requests, each with its own result task. Creating the generator is inert. Consumer demand starts or resumes it; yielding suspends it again. Concurrent requests are queued rather than concurrently executing the same generator frame.

A return request is not proof that the next result is final: a finalizer can itself yield or await. The original completion reason must survive that suspension. Delegation retains its own frame so that consumer control is forwarded and resumed correctly. A callback carried in a yielded value refers to the same current store as the suspended producer; copying the producer's store into the callback changes semantics.

Iterator closing is a distinct operation from ordinary finalization. In particular, async iterator close preserves an existing outer throw over a failure during close, whereas close failure can replace a nonthrow exit. These cases require explicit transition rules and executable witnesses before claiming support.

The live SWR archive path requires two different composition operators. In `export.ts`, recursive `filesIn` and `fileContents` use `yield*`; `measured`, `archiveEntries`, and `zip` consume iterators through `for await`. Delegation forwards consumer control to the child. Abrupt exit from a consuming loop instead invokes the child's `return` method with no argument and awaits that one result. It does not keep resuming a finalizer merely because the result has `done: false`. These distinctions follow the separate [delegation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-generator-function-definitions-runtime-semantics-evaluation) and [async iterator-close](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-asynciteratorclose) algorithms; an implementation experiment must preserve the relevant source observations as well.

The [compiled TypeScript generator witness](experiments/cases/48-generator-transition/src/generator/generator.ts) now matches a separate native async generator across 72 finite scenarios. It covers inert creation, demand, queued requests, early return, thrown requests, and a finalizer that yields before completing. In this slice, a return path needs an explicit suspended stage before finalizer entry; entering immediately produced a different synchronous trace. The [report](experiments/generator-transition-report.json) retains the initial failure and separate timing/instrumentation controls, so the correction is tied to a measured discrepancy.

This original witness compares immediate-call and fully drained batch observations for one fixed generator. It does not implement delegation, arbitrary awaited values, iterator-close semantics, or a complete microtask scheduler. Its state product admits combinations unreachable through its constructors. Official check/build pass and current full lint rejects with 91 findings; case 48 itself is not admitted by the research source checker.

The subsequent [case 51 types](experiments/cases/51-generator-invariants/src/generator/generator.types.ts) replace that product with idle/active phase sums. An idle state has no queue; immediate activation has an explicitly empty queue; suspended finalizers retain their completion reason; terminal outcomes cannot be yield outcomes. Settling a phase returns a correlated phase/outcome sum, and draining owns the queue explicitly. The [actual implementation](experiments/cases/51-generator-invariants/src/generator/generator.ts) preserves the original 72 native-generator scenarios while all 27 arrows pass the structured-data checker. This excludes specific invalid combinations without claiming that types encode every reachable history or request-identity invariant.

Its [source-to-runtime record](experiments/results/51-generator-invariants/source-admission.json) compares 742 public-stage calls: each compiled call receives exactly the reconstructed frozen input validated by the source-derived schema, and its JSON result equals the source interpreter's result. Native-oracle correspondence, source admission, output validation, and compiler checks are separate evidence. The [final report](experiments/generator-invariants-report.json) also retains twelve ordinary compiler fixtures: two passing controls, including the old permissive product, and ten rejected invalid combinations. Full current lint reports 27 findings: 23 unquantified flow aliases and four constants at wide scalar positions. Resolving those findings requires truthful input/output correlations and constant positions; obtaining a purity certificate does not exempt the model from the existing grammar.

The subsequent [case 53 implementation](experiments/cases/53-generator-flow/src/generator/generator.ts) resolves those current-linter findings. Its request-ID parameter describes an actual retained domain; it is not an added output echo. The terminal representation changes from a nested outcome to a success/failure sum with the existing request ID in the same slot used by the other active phases. This is a sum isomorphism: no new information or duplicated ID is introduced. Each fixed stage also has its narrower result type: beginning yields the first value, resuming the first yield reaches the second, and settling a terminal or finalizer stage cannot produce a first-yield state.

- A local annotation retains the contextually quantified ID without redeclaring the rest parameter:

    ```ts
    const finallyNext: TFinallyNext = (...args) => {
        const exited: TTraceList = append(args[2], ["finally-exit"]);
        const phase: TTerminal<(typeof args)[1][0]> = args[0][0] === "return"
            ? ["terminal-success", args[1][0], args[0][1]]
            : ["terminal-failure", args[1][0], args[0][1]];
        return ["active", phase, ["nil"], exited];
    };
    ```

The complete case passes official check/build and full current lint. Its [retained report](experiments/generator-flow-report.json) records all 31 function bodies passing source admission; the three closed entry certificates support 742 matching interpreted/compiled calls and the same 72 native scenarios. A separate [six-specialization pilot](experiments/pure-adt-parametric-fixtures/case53-results.json) includes singleton-ID and exact-empty-trace controls. The verification wrappers pass check/build but receive lint findings; they are not part of the compliant application representation. Earlier attempts remain evidence: explicit rest reannotation fails the grammar, omitting the required annotation on an explicitly generic arrow fails the compiler, and a conditional-`infer` alias crashes the current linter. Those failures are not claimed as acceptances.

The 21 compiler/control expectations include 17 intended rejections and a particularly useful accepted counterexample. Replacing queue append with prepend still passes check/build/full lint, but produces request outcomes in order `q0, q2, q1` instead of `q0, q1, q2`. A generic ID domain and correlated phase constructors do not specify FIFO, per-request value association, trace history, or uniqueness of inhabitants. The independent native comparison detects that discrepancy. Further refinement must express the missing relation; preserving an extra carrier would not establish it.

The subsequent [FIFO relation checker](experiments/fifo-source.mjs) addresses one of those missing relations directly on the actual TypeScript. An independent specification defines insertion by two constructor equations: appending to an empty list returns the singleton item; appending to a nonempty list retains its head and appends to its tail. Parsing and symbol binding connect those obligations to the original `append` body and its callers. A recursive call may use the induction hypothesis only for the exact strict tail and the unchanged item. The public enqueue obligation then checks that the active phase and trace remain unchanged while the queue becomes precisely that append result.

This is a relation between a particular input and its output, rather than membership of the same generic domain. The symbolic reduction accepts alpha-renaming, local bindings, and proven acyclic helper factoring; it does not recognize correctness from the function name. An unsupported reduction produces `unknown`. A different normal form is not itself a refutation: the retained mutant verdicts additionally require a concrete source-interpreter/emitted counterexample. Replay rebinds the source and recomputes the obligations, so modifying a saved conclusion cannot turn it into a valid certificate.

The [results](experiments/fifo-source-results.json) retain three proved forms, six concretely refuted mutants, and one equivalent but unsupported form whose 54 matching samples do not promote it to a proof. All ten fixture projects pass official check/build/full lint; all 540 retained source-interpreter/emitted comparisons agree. The source-derived proof also covers the frozen case 53 insertion implementation. Its argument assumes finite constructor data and the stated primitive semantics; the correspondence to emitted JavaScript is conditional on successful execution within host resources. Structural termination does not eliminate stack or memory limits. This checks FIFO insertion, not whole-generator draining, native scheduling, globally unique request identities, or uniqueness of all implementations. The proof engine and TypeScript binding remain trusted code, not a machine-checked metatheorem.

The [composition experiment](experiments/generator-composition-report.json) separately composes the frozen case 51 child with pure request/resume continuations for both `yield*` and consuming `for await`. It reuses the child's narrow idle-to-immediate and settle signatures, rather than widening a single step to an arbitrary result list and guarding against an impossible cardinality. The original child bodies and types are retained exactly, with only two additional helper exports for composition. All four owned source modules, comprising 45 functions, pass the same source grammar together.

Across 298 native scenarios, all observations agree; 2,684 retained stages also agree between source interpretation and emitted JavaScript. The discriminating cases include a delegated `return` whose child yields cleanup with `done: false`, a subsequent `next` that reaches code after delegation, and consuming-loop close that awaits one `return()` but leaves that same child finalizer suspended. Existing outer throws survive close failure; a close failure replaces a nonthrow exit. The close-failure adapter is a separate protocol control, not attributed to the frozen child. Official check/build pass; full current lint records 164 findings. This evidence covers finite domains and fully settled sequential outer requests, not queued outer requests, arbitrary child programs, missing iterator methods, thenables, or a complete native scheduler. It does not establish equivalence of the whole SWR archive pipeline.

</generators>
<normalization id="pure-normalization">

## 11. Where canonical purity can actually be enforced

After interpreting an internal effect algebra, inspect the residual computation. If it contains only pure operations in the admitted finite fragment, extract ordinary pure code. Do not leave a gratuitous `Program` or dependency carrier behind. If state persists, the extracted code is a pure transition on explicit state. If an external request remains, preserve its continuation and protocol.

Useful candidate equations include removing a pure unused binding, composing adjacent pure maps, replacing a private-state read immediately after a write with the written value, and collapsing consecutive writes to the same private location when no intervening observation exists. Each equation needs its actual representation assumptions. A public write, yielded callback, reentrant host call, suspension point, finalizer, or observing alias can invalidate the private-state simplification.

Normal form is relative to chosen equations. A deterministic rewrite strategy is not automatically confluent, complete, or minimum-cost. Implement the intended equations on the actual extracted representation and test semantics preservation, including failures and identity observations, before using normalized equality for deduplication.

Fixing an operation algebra and its primitive interpretation determines a structural interpreter for finite descriptions. This explains why composite interpretation can be reusable. It does not make the description itself a unique inhabitant of its result type. Two descriptions can request different interactions while returning the same value.

Permission checking runs before simplification so that an unauthorized operation cannot become permitted by hiding in an unused branch. This is conservative source admission, not a claim that an unreachable operation occurs. A future reachability proof may justify a more permissive rule explicitly.

The first concrete [source-to-source lowering](experiments/pure-state-lowering.mjs) now handles one isolated private-counter sequence: write the input, read the counter, return the read value. It derives the rule from the admitted source's symbolic template before any builder execution. With no intervening observer, both result and final state equal the input; initial state has no influence.

- The generated implementation, with `TInteger` retaining the fixture's exact eleven-member string-literal union:

    ```ts
    type TInput<I extends TInteger> = [I];
    type TOutput<I extends TInteger> = [I, I];
    type TLower = <I extends TInteger>(...args: TInput<I>) => TOutput<I>;

    const lowerState: TLower = (...args) => [args[0], args[0]];
    ```

The [actual generated source](experiments/cases/49-pure-state-lowering/src/lowered/lowered.ts) passes official check, build, and full current lint. The retained two-argument control fails lint solely because the initial-state slot is never read. Removing that slot is a justified domain reduction; returning a decorative echo of it would defeat the purpose. Both output coordinates remain because result and final state are independently observed.

The [results](experiments/pure-state-lowering-results.json) compare every declared input against the compiled original builder and the extracted template, then feed the original builder's exact JSON into the core for every one of the 121 input/state pairs. Both compiled generated forms agree on result and final state, with no external trace. Exact integer strings include negatives and values beyond Number precision; no floating-point conversion occurs. Out-of-domain inputs, a constant write that mimics one sample, residual external requests, an interleaved external observer, and unsupported primitives are rejected by the relevant extraction or lowering check.

The observation deliberately excludes private diagnostic transition logs. If those events are contract observations, erasing the read/write events would be wrong. This is one checked lowering rule for a finite declared domain, not a complete canonicalizer, globally minimum implementation, or validation of arbitrary JavaScript callers. The original description is admitted by the research source checker and rejected by the current production grammar; only the specialized ordinary output passes the existing full linter.

</normalization>
<trust id="pure-trust">

## 12. A semantic basis instead of source-pattern exemptions

The closed operation vocabulary is part of the language's meaning. New derived helpers and handlers are checked by the same rules as existing ones. They do not enter a growing list of privileged source shapes.

There remains a small trusted basis: primitive arithmetic/data semantics, the source translator and checker, and the driver implementations that reach the host. Pure dependency functions also require implementation evidence or an explicit trusted primitive contract; a familiar TypeScript declaration is insufficient. External implementations remain outside this study, and their observable callback/timing/response contracts are assumptions at the boundary.

A Haskell or Lean implementation can make some of these obligations easier to state and verify. Its language alone does not prove that a foreign function or emitted JavaScript obeys its claimed contract. Any proof presented here must name the actual TypeScript representation and the connection between that representation and the proved semantics.

There is no general `run`, `unsafe`, `liftThunk`, `modifyWorld`, or arbitrary `execute` operation available to application code. Such an operation would recreate the original backdoor under a new name. Stateful internals of an imported library stay behind the particular operation that exposes them.

</trust>
<evidence id="pure-evidence">

## 13. Evidence and current limits

The existing [local-effects experiments](experiments/effects-local-experiment-report.json) show that current arrow types and stage shapes do not establish purity. The new [TypeScript attack report](experiments/purity-attacks.md) tests six concrete Program encodings against TypeScript, the full linter, and runtime witnesses. Cases 40 and 44 pass full lint despite violating the proposed construction/payload policy. The four other cases pass typechecking and execution but are already rejected by the current linter; they are not current-linter loopholes.

The [expanded corpus record](experiments/purity-corpus.json) hashes the current 76-file SWR TypeScript tree and records 23 mechanism examples with 58 source-span anchors. It includes untracked and modified source. This is representative mechanism coverage, not a proof that every expression has been classified, and it makes no current-lint-acceptance claim.

The subsequent [complete function inventory](experiments/purity-function-inventory.json) enumerates all 497 executable function bodies in those same 76 files: 479 arrows and 18 function expressions, with 176 nested functions, 27 async functions, and six generators. It records lexical captures, source spans/hashes, 1,083 call/new/tagged-expression sites, and 81 explicit assignment/update/delete sites. No method, accessor, or constructor body occurs in this snapshot. These are syntax observations, not purity verdicts: a call may hide effects, and an assignment may be observationally private. The inventory identifies five concrete candidates for source-grammar integration and records what the bounded mechanism witnesses do not cover.

The [pure-program reference core](experiments/pure-programs.mjs) implements data admission, independent permissions, explicit state threading, and request/response continuations. Its [15 checks](experiments/pure-programs-results.json) concern that concrete implementation. It uses exact integer strings interpreted with BigInt; ordinary TypeScript Number arithmetic cannot be silently identified with that model. Its `normalize` export executes an admitted description for supplied inputs/state/responses; it does not yet extract a canonical ordinary TypeScript implementation.

The [source-checker prototype](experiments/pure-ts-checker.mjs) parses and binds actual TypeScript rather than executing an arbitrary builder and trusting its result. All [27 fixture expectations](experiments/pure-ts-checker-results.json) pass: six admitted examples and twenty-one rejections. Both current-linter backdoors, cases 40 and 44, are rejected. Text and private-counter plans complete the chain from checked TypeScript through extracted JSON, comparison with compiled runtime output, core admission, and execution. The counter plan writes seven, reads seven, and returns seven with final counter seven and no external interaction.

Review produced concrete checker repairs and regression fixtures for runtime reexports, empty/inline-type imports, ignored source suffixes, temporal-dead-zone initialization through a helper, ambient declarations, erased input refinements, compiler suppressions, and `await using` misclassified as `const`. The six admitted fixtures pass official check/build but are rejected by the current production linter. Their proposed admission is a grammar change to assess, not current compliance.

Module resolution required another actual repair. A conditional package import resolved to an owned TypeScript helper during checking but loaded a different JavaScript module at runtime. The [pre-repair witness](experiments/pure-ts-fixtures/import-resolution-witness/pre-repair.json) retains the old checker, source, official compiler outcomes, and differing results. Value imports now require explicit relative `.ts` edges to the exact owned executable file. A separate built-output check records the corresponding emitted `.js` edges and source/configuration/output hashes. The ordinary relative `.js` case that happened to agree is excluded conservatively; the adjacent declaration/runtime shadow control was already rejected. None of these import probes is claimed as a current production-linter bypass.

Symbolic extraction now retains explicit parameter-slot nodes and exact input domains, instead of inventing a template from sampled builder outputs. Controls cover repeated, reordered, unused, and helper-forwarded inputs, and a literal record resembling the template notation. The private-counter lowering exercises this connection through compiled original and generated TypeScript. This is not a general compiler-correctness theorem.

The original bridge handles fixed scalar rest inputs, fresh data, const bindings, and directly resolved acyclic helpers. The additional structured-data bridge handles the case 51 recursive transition source. Its [fourteen fixture expectations](experiments/pure-adt-checker-results.json) all match: two admitted list/product examples with six compiled comparisons, and twelve rejections covering fake descent, mutual recursion, hidden effects, callable/accessor data, mutable capture, mutation, assertions, and native async. All fourteen pass official check/build and all fourteen are rejected by current production lint. The negative fixtures therefore distinguish a proposed purity restriction from ordinary TypeScript type correctness, not fourteen current-linter bypasses.

Adversarial review found and repaired two defects in this additional checker. Exposed mutable schema metadata allowed a caller to widen an input literal before a subsequent check; metadata is now deeply frozen and that mutation is a retained regression. Schema traversal also conflated resource exhaustion with type nonmembership; raw-data limits and execution limits now retain a distinct outcome. Regressions include exact literal rejection, unresolved public generics, rejection before host coercion, re-admission after a 125-to-126 queue transition, and an oversized queue reporting `RESOURCE_LIMIT`.

The pure authoring gates do not admit arbitrary effectful TypeScript; the separately labelled imperative migration interpreter does not relax that policy. The original case 47 source remains outside the grammar; its case 56 reformulation is admitted as described above. The pinned TypeScript 5.9.3 API supplies parsing/binding queries, while the official check/build gate uses pinned `tsgo` 7.0.0-dev; equivalence between those compiler implementations has not been proved. Source/build consistency, official expression typing, finite reconstructed input data, and the declared data or Number-wire observation scope remain explicit assumptions.

Support must be stated by actual admitted productions and tested source, not by the vocabulary in this design document. Case 56 supplies source-admitted live dispatch; case 53 supplies a generator transition model admitted by both the source checker and current full linter; case 55 supplies bounded pure composition; and case 54 connects an explicit ownership protocol to the actual SWR callback path. Case 57 connects selected Promise scheduling to actual SWR source; case 58 checks an insertion relation against actual TypeScript. Case 59 supplies the selected progress arithmetic/shared-state replacement and its connection to that scheduler, using the Number gate and imperative migration interpreter for distinct purposes. The counter example supplies one source-connected pure-code lowering, and the independent protocol supplies one finite required-behaviour check. A complete scheduler, general and concurrently requested generator composition, authoritative ownership, source translation for the remaining mechanisms, and a broader canonicalizer remain outstanding. The FIFO relation repairs one missing obligation exposed by the accepted queue-reordering mutant; it does not establish the remaining generator history or ownership invariants.

The earlier Lean results are not counted as validation of this representation. They are retained as historical mathematical notes. A new independent calculus would not close the implementation gap.

</evidence>
<completion id="pure-completion">

## 14. Completion conditions for this research iteration

A complete representation needs a usable TypeScript encoding, a construction checker with explicit admission rules, an interpreter or compiler for the selected internal operations, and evidence linking them. The corpus coverage record must include state/aliasing, callable capture, exceptions, native scheduling, synchronous reentrancy, live iteration, and generators. A passing finite state model does not establish all of those.

The current direction resolves the policy flaw in the previous proposal: describing an effect no longer authorizes arbitrary immediate impurity. It does not yet establish the full objective. Missing source correspondence, unsupported corpus mechanisms, or untested normalization equations remain open work rather than implicit assumptions.

The [requirements ledger](PURITY-REQUIREMENTS.json) copies all fifteen requirements above exactly and associates each with identified evidence and unresolved obligations. Its [generator](experiments/requirements-ledger.mjs) pins the evidence hashes and validates references to named corpus mechanisms. The semantic requirements remain partial; evidence-recording requirements are marked only as maintained research practice. Neither a passing integrity audit nor the number of experiments supplies a completion percentage. In particular, the 497-function syntax inventory does not mark those functions translated, pure, or semantically covered.

</completion>
</pure-effect-representation>
