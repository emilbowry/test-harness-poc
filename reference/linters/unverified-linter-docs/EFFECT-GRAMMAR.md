<local-effect-grammar>

# A grammar for local effectful computation

Historical candidate, derived on 23 October 2026. Its admission policy is superseded by [Pure implementations and explicit computations](PURE-EFFECTS.md): inferred effects alone permit unnecessary impurity, and ordinary application functions must not acquire mutation privileges merely by having their effects recorded. The source findings and stage/alias/scheduling obligations below remain useful evidence. This document does not describe current linter enforcement. Imported implementations are outside this study; locally owned modules remain in scope across imports.

<decision id="effect-decision">

## 1. The central decision

Use one structural function grammar for pure functions and effectful functions. Preserve named operations, explicit tuple domains, small bodies, administrative normal form, and controlled staging. Infer an additional judgment describing what evaluating each stage can do. A function's returned value does not carry this judgment by pretending to be a dependency witness.

The basic interface is $A\xrightarrow{\epsilon}B$: an input, a result, and an effect bound. Higher-order results retain the effects of invoking the returned function. Async results additionally retain work already started. Neither a function value nor a promise is silently treated as inert data.

The selected source discipline has ordinary application for immediate execution and a returned arrow for suspended execution. It does not require all effects to be thunks, require a monad encoding in TypeScript, or require all functions to return their input. A pair containing an action and state is still valid when both are genuine results, as in SWR's disconnect callback and health cell.

This is a conservative effect system over a restricted expression language. Its initial guarantee concerns containment of possible local effects. It does not decide which effects actually occur on a particular input, whether every program terminates, or whether two effectful programs have the same behaviour.

</decision>
<requirements id="effect-requirements">

## 2. Requirements for the candidate

- 1. The analysis shall include every owned source module in the configured compilation unit, including locally resolved module imports.
- 2. When execution crosses into an implementation outside that unit, the analysis shall retain a boundary marker and stop making claims about that implementation.
- 3. The grammar shall preserve named tuple domains, explicit stage boundaries, ordered ANF bindings, and the existing per-function complexity bound.
- 4. The checker shall describe returned values independently from reads, writes, abrupt completion, scheduling, and invoked callback effects.
- 5. The checker shall distinguish evaluating a function-producing expression, invoking the resulting function, and continuing work that has already been scheduled.
- 6. When a reference or callable flows through a binding, product, projection, return, or mutable location, the analysis shall preserve conservative origin and target information.
- 7. The grammar shall provide an intrinsic unit domain and result without requiring an artificial data carrier.
- 8. When checking parameter relevance, the checker shall consider actual use in result construction, control, state access, stored values, invoked operations, and captured future computations.
- 9. The checker shall derive local function effects from implementations and flow, independently of the spelling or reuse of a TypeScript arrow alias.
- 10. The grammar shall define normal, throwing, and asynchronous completion without treating a discarded result as cancellation of execution.
- 11. The analysis shall preserve effect order, multiplicity, allocation sites, and closure instances in its computation graph, even when its summary sets discard those distinctions.
- 12. When analyzing recursive local calls, the effect solver shall compute a finite monotone fixed point independently of the program's termination judgment.
- 13. The checker shall reject or identify as outside the grammar every construct for which it has no transfer rule; it shall not classify such a construct as pure by default.
- 14. The evidence shall distinguish the proposed grammar, current full-linter admission, executable abstract-model checks, and machine-checked mathematical results.

</requirements>
<scope id="effect-scope">

## 3. Scope and observation

The unit is the actual owned source graph, not an arbitrary directory name or a count of imports. A local helper imported from another owned file is analyzed. A library declaration with no owned implementation is a boundary. This proposal neither verifies dependencies nor asks for a registry of their internals. A caller reaching such a boundary has a partial local summary; omitting the boundary is not evidence of purity.

Native language mechanisms need meanings even in a local study: assignment, exception propagation, function application, and promise scheduling are part of the host semantics. Their transfer rules below are assumptions about an admitted JavaScript runtime, not claims derived from dependency declarations. Clocks, randomness, filesystem APIs, and DOM operations can remain boundary leaves; no special analysis of their implementations is necessary to derive the local grammar.

The observations are normal or abrupt completion; ordered reads and writes to abstract regions; scheduling and suspension; and allocation/reference provenance. Termination is a separate property. Structural values and reference-bearing values are distinguished. A read of a mutable argument is a read effect even if its reference was supplied explicitly: calling twice with the same reference need not yield the same contents.

Fresh tuples, records, and function values have allocation sites. Their construction need not be labelled a mutation of existing state, but their identities are retained. No deduplication rule may merge their instances merely because their bodies or contents match. An optimization that ignores identity needs a separately established structural-value observation discipline.

TypeScript `readonly` alone does not establish that discipline. A readonly view can alias mutable storage. Data projections count as pure only when local construction and the admitted grammar establish plain data with no mutable aliases or user-defined access behaviour. Otherwise a projection is a region read, or a boundary if its implementation is outside the admitted object model.

</scope>
<source-grammar id="effect-source-grammar">

## 4. Selected source forms

This section selects a canonical surface. The examples illustrate the proposed language; they are not presented as passing the current linter. Named aliases and families remain subject to the surrounding type grammar, with the necessary changes in [the rule delta](#effect-rule-delta).

- A command can have an honest unit result:

    ```ts
    type TUnit = undefined;
    type TCell<T extends number> = [T];
    type TSetArgs<T extends number> = [TCell<T>, T];
    type TSet = <T extends number>(...args: TSetArgs<T>) => TUnit;

    const set: TSet = (...args) => {
        args[0][0] = args[1];
        return undefined;
    };
    ```

`TUnit` and the empty domain tuple are designated intrinsic productions. They are not ordinary degenerate families that must mention a type variable. `undefined` is chosen for the exact owned result because TypeScript `void` permits ignoring a value-producing return. A unit has one value; it is not an empty type. A stage that never completes normally instead has an empty normal-result type and a throwing or divergence judgment.

- Suspension uses the same named stages, with no required output echo:

    ```ts
    type TNoArgs = [];
    type TSetLater = <T extends number>(...deps: TSetArgs<T>) =>
        (...args: TNoArgs) => TUnit;

    const setLater: TSetLater = (...deps) =>
        (...args) => {
            deps[0][0] = deps[1];
            return undefined;
        };
    ```

The first stage constructs a function. The second writes through the captured cell. The empty rest binder is intrinsic administrative syntax; it is exempt from component-use checks and the unused-binding diagnostic because it contains no component. This exemption applies only to the proven empty-domain binder, not to a name-based ignore pattern. The numeric bound keeps the existing bounded-type-parameter discipline in these examples. The generic parameter matters through the value stored into a cell of the corresponding type, even though the normal result is unit.

An effectful factory is also expressible: perform its initial steps in a block, then call a named factory with the resulting environment. This keeps the stages visible instead of assuming that every factory is pure. No special `function` keyword marks effectful code.

The source restrictions are as follows:

- Bindings are `const`. State changes use explicit writes through a reference, not rebinding of local names. Updates such as `x++` are normalized to a named read, computation, and write. Their evaluation order is preserved.
- A mutable module cell belongs to an initialization root. Stateful operations receive it explicitly, including through a declared earlier stage. They do not capture it incidentally because it happens to be visible at module scope. The analyzer still records rejected ambient captures so that the diagnostic identifies the hidden dependency.
- A returned nested arrow captures only earlier stage domains and closed immutable constants or named code. A computed local environment is passed to a named factory before it is captured. This gives each closure an explicit environment without returning that environment again.
- Calls have named operands and a named callee or a separately named callable projection. Accessing a callback through state first incurs the read of that state; invoking the callback incurs its own effects.
- Mutation uses a named receiver in the normalized graph and a checked key. The surface may use a finite projection path rooted at a named domain, as in `args[0][0]`; elaboration names its intermediate references and accounts for each mutable read before the store. A computed key may range over admitted keys, but does not establish element disjointness. `delete` is excluded from total products; absence belongs in an explicit optional/sum value. Structural changes to a collection use separately admitted primitive operations with explicit transfer rules.
- Normal blocks have one terminal return. An exceptional terminal uses `throw`; a handler is explicit. Each body retains the existing complexity limit of `2`, including decisions in its expressions. Larger control structures compose named stages.
- Arbitrary accessors, proxies, prototype mutation, dynamic code loading/evaluation, reflective invocation, custom coercion, custom iterators, and arbitrary thenables are excluded from the admitted plain-value grammar. Unsupported owned productions are rejected; operations on foreign-origin objects can remain boundary operations. A local implementation cannot designate itself a boundary to escape its source checks. Their behaviour cannot be hidden inside a supposedly pure projection or primitive.

These restrictions specify a chosen subset. They do not assert that all TypeScript must be accepted or that rejected programs cannot be rewritten. Rewriting control flow or async code requires behaviour preservation; similar returned values alone are insufficient.

</source-grammar>
<core-grammar id="effect-core-grammar">

## 5. The normalized computation grammar

The surface elaborates into an ordered graph of closed code plus explicit environments. `bind` below means closure construction, not monadic bind. `invoke` executes a callable. The grammar is a semantic intermediate language, not a new runtime library the user must import.

- Core productions, with all operands already named or literal:

    ```ebnf
    program     = { definition }, { initialization } ;
    definition  = [ "async" ], "code", name,
                  "(", environment, ";", arguments, ")", block ;
    initialization = "init", block ;
    block       = "{", { statement }, terminal, "}" ;
    statement   = "let", name, "=", operation
                | "store", reference, key, atom
                | "perform", invocation ;
    terminal    = "return", atom
                | "raise", atom
                | "choose", atom, block, block ;
    operation   = atom
                | "data", constructor, "(", atoms, ")"
                | "project", atom, key
                | "primitive", primitiveId, "(", atoms, ")"
                | "cell", atom
                | "load", reference, key
                | "bind", codeId, environment
                | invocation
                | "handle", block, errorBinder, block
                | "ensure", block, block
                | "makeTask", executorTarget
                | "await", promise
                | "settled", outcome, atom
                | "chain", promise, successTarget, failureTarget
                | "finally", promise, cleanupTarget ;
    invocation  = "invoke", callable, "(", atoms, ")"
                | "invokeAsync", callable, "(", atoms, ")" ;
    atom        = literal | name | codeId ;
    outcome     = "normal" | "rejected" ;
    environment = names ;
    arguments   = names ;
    names       = [ name, { ",", name } ] ;
    atoms       = [ atom, { ",", atom } ] ;
    ```

The typing environment classifies names as structural data, references, callables, or native promise handles. `name`, `literal`, and the various IDs are lexical categories. `key` is a typed literal or named admitted key. `reference`, `callable`, and `promise` are typed atoms, not expressions that may conceal evaluation. `successTarget`, `failureTarget`, `cleanupTarget`, and `executorTarget` are named callables; an absent continuation is an explicit intrinsic propagation target. `errorBinder` is a name receiving the caught value. Constructors have declared fields; primitive IDs refer to a finite admitted operation vocabulary. Unsupported primitive IDs are not accepted. Core `cell` gives a region to mutable source aggregates; it does not require a particular tuple layout or wrapper in the emitted TypeScript.

`handle` is a value-producing operation. Its protected block and handler have normal results of a common admitted type; the result is bound before subsequent statements run outside the handler's scope. This prevents accidentally catching an exception from a later continuation. Core `return` means a block result, not an arbitrary source function-return exit. A non-tail source protected/handler block has no function-return statement and yields unit on normal completion. A value-returning source handler is the tail result of a named stage; later work runs in its caller. Thus source returns remain function exits instead of becoming values followed by unintended work.

A catch binder ranges over the possible local thrown values; it is narrowed before use, not erased by an assertion. `ensure` is the synchronous finalization operation: run its finalizer once after either completion of its protected block; retain the original completion when finalization completes normally, and replace it if finalization raises. Finalization does not follow divergence and does not cancel previously pending work. The finalizer has unit normal result. The surface excludes a `return` from inside a finalizer, so it cannot silently replace an enclosing function's return. Promise `finally` is a distinct operation. Branch extraction does not lift an effectful operand out of its branch.

The initial scalar vocabulary is closed by operand representation, not by arbitrary callable signatures. Its concrete families are below. They operate on already evaluated atoms. Host resource exhaustion is outside this semantics, as it is for the ordinary allocation and function-call rules.

| Primitive family | Operand restriction | Result and local effect |
| --- | --- | --- |
| Boolean negation and comparison | Actual Boolean values | Boolean; empty local effect |
| Number unary minus and arithmetic `+`, `-`, `*`, `/`, `%` | Actual JavaScript Number values | Number under JavaScript floating-point semantics, including exceptional numeric values; empty local effect |
| Number ordered/strict comparison | Actual Number values | Boolean under JavaScript comparison semantics; empty local effect |
| String concatenation and strict equality | Actual string values | String or Boolean; empty local effect |
| Literal-tag comparison | Admitted scalar discriminants | Boolean; empty local effect |
| Reference/function identity comparison | References or callables whose provenance is retained | Boolean; identity-observation footprint, with no store mutation |
| Dense-array append and removal at the end | Locally proven plain extensible native arrays with invariant element schema | Read/write receiver region; append returns length and may raise at the native length limit unless a bound excludes it; removal returns element or `undefined`; stored origins propagate |

Number arithmetic does not promise mathematical integer laws, finiteness, or a narrowed literal result. Those require a separate refinement. Boolean short-circuit syntax with computation on its right elaborates to `choose`; it is never implemented by eagerly evaluating both branches. Property/index access uses `project` or `load`, not a hidden scalar primitive. A statically valid finite-product key has its declared fibre; an unproved sequence index has a possibly absent result and cannot be typed as certainly present.

Dense-array mutation uses a variable-length sequence schema, never a fixed tuple or finite record with mandatory fields. Removal transfers all possible reference/callable/task origins of the removed element and includes the empty case. Indexed replacement requires an existing element; extending storage uses the admitted append operation so that an unchecked index cannot create holes. Mutation requires no proxy, accessor elements, inherited indexed setters, sealed/frozen storage, or modified intrinsic method. Its source method call is recognized by provenance, not by the word `push` or `pop`. This is an explicit admitted native operation; other collection methods are not automatically covered. Any operation that can coerce an object, invoke user code, or escape this vocabulary needs another transfer rule or remains outside the grammar. Spelling something as an operator is not a purity certificate.

An abrupt primitive exit can follow partial writes. The abstract post-heap and invalidated refinements retain those possible writes on both normal and exceptional paths. In particular, catching an append failure is not a rollback. Representation preservation must hold on both paths; an operation with an unmodeled destructive exceptional path is rejected until its inputs are restricted or its transfer rule covers that path.

Every stage has an ordinary input/result type and analysis metadata: its possible reference origins, possible callable targets, captured environments, immediate effects, pending work, and result provenance. `bind` constructs a function value with its own identity and environment. It does not invoke its code. There is no implicit rule converting `bind` into `invoke` when a result is unused.

</core-grammar>
<judgments id="effect-judgments">

## 6. Judgments and composition

An expression judgment has the form $\Gamma\vdash e:B\;!\;(N,P,Q,I)$. Here $N$ bounds effects before evaluation returns, $P$ bounds effects of work already made pending, $Q$ describes the returned value's references and latent callables or task handle, and $I$ records identity/allocation provenance. A function stage has the analogous judgment for invocation. These are checker metadata; they need not be handwritten TypeScript phantom fields.

The local effect alphabet consists of `read(region)`, `write(region)`, `raise`, `reject`, `schedule`, and `suspend`, together with an explicit `boundary` marker. Allocations and closure identities are retained in $I$ and the graph, rather than being confused with writes to existing state. A conservative `raise` event includes a raised exception even if a local handler catches it. `reject` records a native task's rejection, independently of a synchronous throw. Normal versus escaping exceptional completion is tracked separately. This avoids unsoundly subtracting every exception merely because a catch exists.

| Construct | Immediate information | Information retained for later |
| --- | --- | --- |
| Literal or immutable name | No local read/write effect | The value's existing origins |
| Plain data construction | Operand effects have already occurred; new allocation identity | Origins and callables of every component |
| Mutable load | Read every possible receiver region | Union of the field's possible value origins |
| Store | Write every possible receiver region | Add the stored value's origins/targets to the abstract heap |
| Named local call | Instantiate and include the callee's immediate effects | Callee pending work and result provenance |
| Closure construction | Construct the closure; do not execute its body | Code target, environment, body effects and new identity |
| Call through a parameter | Union summaries for all possible local targets | Targets' pending work and results |
| Choice | Union both possible branches; preserve alternatives in the graph | Union result provenance and pending work |
| Sequence | Union summaries; retain source ordering and abrupt exits | Earlier pending work persists into the continuation |
| Raise | `raise`; no normal continuation on that path | Existing pending work is not cancelled |
| Handler | Analyze the protected and handling blocks | Retain raise events and distinguish handler completion |
| Synchronous finalizer | Analyze finalization on both protected outcomes | Retain original completion unless finalization raises |
| Native task construction | Allocate handle and resolver identities; invoke executor immediately | Captured resolver capabilities, settlement alternatives and any work the executor starts |
| Native resolver invocation | Update task state; possible rejection or registration of adoption | Registered continuations become scheduled when settlement permits |
| Async call | Execute its synchronous prefix and register reachable continuations | Pending work, rejection paths and task handle |
| Await | Suspension and possible rejection propagation | Continuation runs after settlement; underlying work was already started |

Effect sets are upper bounds. A conditional write contributes a possible write, even if a particular input avoids it. The source graph retains the condition. A callback union describes possible callees; it does not mean that all of them execute. Future precision may refine those bounds without changing the language's meaning.

Ordinary sequential calls compose by union after region/callback substitution. This describes containment, not equality of traces. A `read` followed by a `write` has the same set as the opposite order but can produce a different result. Duplicated writes can have the same set as a single write. These differences remain explicit graph edges.

An effect ceiling, if a later interface chooses to declare one, admits an implementation only when the inferred bound is contained in the declared bound. Function arguments and results still obey their usual variance obligations; the ceiling is an additional constraint. This proposal does not infer exact effect equality or unique inhabitants from matching ceilings.

Effect polymorphism is internal to the checker. For a locally defined traversal, its summary can depend on the effect variable of its callback. Actual local targets instantiate that variable. An open callback parameter retains a symbolic invocation-effect variable; it is not assumed pure. An unresolved owned call target is a rejected extraction, not an empty effect set. A target known to lie outside the owned unit retains the boundary marker. There is no need to encode a general higher-kinded `Monad<M>` in TypeScript. An imported traversal's callback behaviour remains outside this local analysis.

</judgments>
<origins id="effect-origins">

## 7. Aliases, stored functions, and escaping state

The finite abstraction uses parameter origins, module allocation sites, and local allocation sites. Each reference carries a set of possible regions. Each callable carries a finite set of code targets and captured origin sets. Projected/stored reference-bearing components retain this information, including task handles and their pending graphs. A field-insensitive heap per region is a sufficient conservative baseline: it sacrifices precision rather than inventing field disjointness.

Alias bindings copy origin sets. Storing a reference or callback unions its origins into the receiver region. Loading from that region unions all potentially stored values. Calls substitute actual origins for symbolic parameter origins. Callback arguments are treated similarly. Mutable stores use weak updates, so a later assignment cannot erase an earlier possible target merely because the analyzer saw it later in source order.

Distinct formal parameter names do not establish distinct regions. At a known call site, the same actual origin can populate several parameters and captured roots. At an open entry point, the analysis conservatively allows aliasing among all compatible reference inputs and reachable module/captured storage. Separation requires evidence; it is not the default. Origin sets, callable targets with environment substitutions, task handles, and effects are solved together by monotone joins, not inferred once in an order that can miss targets discovered later.

Writable references have an invariant stored-value schema in the core. A TypeScript assignment that widens a mutable tuple or array's element type is not automatically an admitted reference conversion. Otherwise one alias could insert an object into storage another alias treats as a primitive, invalidating the primitive/coercion rules. Each write is checked against every possible underlying allocation schema. Read-only views can permit a restricted read interface without proving immutability or changing that schema. A compiler pass is therefore necessary evidence for source types, but it is not the whole reference-typing judgment.

Flow refinements of mutable locations also have lifetimes. A possible write to an overlapping region invalidates earlier location-based narrowing, including a write reached through a callback. Suspension invalidates facts that pending work can change; a conservative implementation may invalidate them when that work is registered. A scalar copied into an immutable binding keeps its value refinement, but any assertion that it still equals the current heap value is invalidated. Copying a reference does not freeze its contents. Subsequent access is rechecked against the allocation schema or a freshly established refinement, rather than trusting TypeScript to invalidate every narrowing across calls.

An allocation site is not a unique runtime object. Repeated calls and recursion can allocate many objects at the same site. Joining them can cause false positives, but does not authorize treating a previously escaped object as fresh. Unbounded access paths and unrestricted context specialization are deliberately avoided, keeping the abstraction finite.

The baseline records all mutable reads and writes, including writes to fresh local storage. It does not discharge them from the summary. An ownership/non-escape proof could later hide private state at a carefully defined observation boundary. That is a separate extension, not an inference from `const`, `readonly`, a local variable name, or a fresh allocation site.

SWR's [availabilitySummaryFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:320) aliases an input as `entry`, mutates it, and stores it in a registry. Its [createCollector](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:537) creates state and eventually returns operations that capture it. These need, respectively, alias propagation and persistent captured-state provenance. Neither is fixed by adding the original input to the returned tuple.

Module initialization is its own evaluation root. Construction of a module cell records its origin; effects performed during initialization belong to that root. Later functions receive the cell through their explicit domains. Locally imported functions retain their defining code identity and summary. The first source grammar excludes effectful cyclic initialization, reads before initialization, and top-level await. Admitted initialization roots follow the module evaluation order. Function-call recursion is a separate, admitted case.

</origins>
<asynchronous-work id="effect-async">

## 8. Async, callbacks, and failure

There are three distinct events: construct a callable, invoke a callable, and schedule an invocation. They remain distinct even when every callable has the same TypeScript alias.

The admitted async fragment uses intrinsic native promises whose provenance is tracked from local construction and known native combinators. It excludes arbitrary thenables, promise subclasses, altered promise methods, custom species, and replacement of the relevant intrinsics. Otherwise property access or assimilation could execute additional code outside these rules.

An async invocation executes the prefix before its first suspension immediately. Reachable suffixes are pending work. If a branch can execute a step either before or after suspension, conservative analysis can include it in both phase bounds. Returning or ignoring the promise handle does not cancel that pending work. `await` waits for the existing computation; it does not start it again. Awaiting an admitted non-thenable value first lifts it to a fulfilled native handle and still suspends. A task's fulfillment type describes its final non-thenable value; nested native task results are normalized through adoption rather than treated as fulfilled promise-valued data.

Native `then` registers separate fulfillment and rejection continuations and returns a child handle. Their local invocation effects enter pending work, not the current synchronous prefix. If a continuation returns another admitted native promise, settlement follows that handle; its already-started effects remain recorded. Missing continuations propagate the corresponding completion. Native `finally` registers cleanup on either outcome; it preserves the earlier outcome when cleanup succeeds and replaces it when cleanup throws or rejects. If cleanup returns an admitted promise, settlement waits for it. This is scheduling semantics, not a proof that cleanup reverses another effect. [Native finally contract](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/finally).

Under the native-provenance restriction, `Promise.resolve` of a non-thenable value produces a fulfilled handle for that value. Resolving an already native promise preserves its handle and settlement state, including when it is pending; it does not produce a fulfilled handle containing the promise as a value. `Promise.reject` produces a rejected handle whose reason is the supplied value, without assimilating that value.

Native `new Promise(executor)` elaborates to `makeTask`. It creates a handle and resolver/rejector callables, then invokes the named executor synchronously. These callables retain the task origin through the same environment/heap flow rules as other callbacks. The selected executor form is synchronous with unit result, matching the fact that its return is ignored; asynchronous work can be explicitly started inside it and remains in the pending summary. An async executor returning an ignored promise is excluded as an ambiguous alternative spelling.

The first resolver invocation locks the outcome or adoption; subsequent invocations of that resolver pair have no effect. Resolution with a value fulfills; resolution with an admitted native task adopts its eventual outcome through queued native work. Direct self-resolution rejects. Indirect adoption cycles can remain pending forever and are not treated as automatically rejected. A thrown executor exception invokes the rejection path, subject to the same lock. Invoking a resolver updates task state and schedules eligible continuations; it does not synchronously invoke those continuations.

The original resolver pair's spent state is distinct from the promise's settlement state: adoption can finish a promise after the original pair has become spent. A pending handle with no active producer does not itself imply scheduled work. Abstract task states are sets with weak updates, so an allocation-site collision neither proves runtime self-identity nor spends all resolver instances represented by that site. Source closure/heap analysis preserves resolver targets and their task environments; no new general monad encoding is needed.

The local rejection event remains visible even if no handle is returned or awaited. Host reporting of an unhandled rejection is represented as a possible boundary event, not silently declared absent. Platform operations that manufacture promises remain boundary leaves. The [native constructor contract](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/Promise) documents the executor/settlement distinction.

Synchronous `throw` and promise rejection are different exits. A surrounding `try` catches a synchronous throw. It does not catch a future rejection merely because the promise was created inside it. In particular, a throw inside an async function's initial prefix occurs during that prefix but produces a rejected result promise instead of throwing synchronously to its caller. A handler around `await` can catch rejection propagated at that await. Failures represented as an ordinary tagged sum remain values and do not acquire an exception event just because their tag says `error`.

The ECMAScript algorithms for [async function start and await](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-async-functions-abstract-operations) are the host reference for this staging. This proposal describes which local code can run in each phase, not a deterministic total order across independent tasks, fairness, cancellation, or resource lifetime correctness.

</asynchronous-work>
<relevance id="effect-relevance">

## 9. Type relevance and the carrier problem

An input can matter by determining a returned value, choosing control, selecting a state region, becoming a stored value, supplying an invoked operation, or being captured for a later computation. The semantic interface therefore includes the graph of those uses. Result-type occurrence is only one possible witness.

The setter example consumes its type parameter through the relationship between the cell content and the stored argument. It has a precise unit result. In contrast, accepting an arbitrary generic parameter merely because a function performs some unrelated effect would still admit decorative types. The actual effect operands and their checked relationships must be traced. A copied but unused dependency tuple is not extra evidence.

This is a structural relevance criterion, not a proof of semantic sensitivity: an operand may cancel algebraically or be used on an unreachable path. Such stronger questions belong to a selected normalization or refinement theory. The grammar nevertheless avoids demanding a fabricated result as the price of expressing an honest command.

For a genuinely pure stage, the existing domain/result correlation work can continue. For an effectful stage, the specification may constrain a state transition or effect trace as well as a return. An effect bound alone is not that specification: two different writes to the same region can have identical effect bounds. Making an effectful implementation inevitable requires refining the permitted transition, not merely enumerating its effect labels.

The intended separation is therefore input/result types, structural use and capture provenance, conservative effect bounds, and optional stronger behavioural refinements. Each has a distinct claim. None substitutes for another merely because it appears in the same type file.

</relevance>
<fixed-point id="effect-fixed-point">

## 10. Finite inference and preserved order

There are finitely many code stages, source allocation sites, parameter positions, callable targets, and admitted effect labels in the owned unit. Points-to and target sets grow by union. Invocation edges instantiate finite origin sets. Each stage has immediate and pending effect sets. A deferred target is retained in result provenance without becoming an execution edge.

For the already constructed finite stage graph, initialize the effect sets from direct operations and repeatedly apply the monotone transfer rules. An invocation contributes the target's immediate effects to immediate effects and its pending effects to pending effects. A scheduling edge contributes the target's reachable effects to pending effects. Iteration stops when no set grows. With $V$ stages and $L$ concrete labels, the two phase tables admit at most $2|V||L|$ distinct label insertions. This bound concerns the effect tables; combined points-to/target inference has its own additional finite cells.

Recursion creates graph cycles, not an infinite expansion of the analysis. A cycle with no direct effects can have empty effect sets while diverging forever. Consequently, empty effect sets do not establish totality or authorize deleting an unused call. A termination rule remains necessary for such a rewrite.

The graph also retains ordered operations, branches, calls, allocations, and continuation edges. Sharing a code definition preserves distinct closure instances and invocations. Sharing a closure instance may change identity. Sharing an invocation result may remove effects or divergence. These are three different transformations, and only the first is even a candidate based on a matching code template alone.

</fixed-point>
<rule-delta id="effect-rule-delta">

## 11. Changes required in the current linter

The new grammar does not follow from relaxing the existing pair exception. Several interacting checks need coordinated changes.

| Current source | Required candidate change |
| --- | --- |
| [binding-form](../src/lints/rules/binding-form/binding-form.ts:73) allows only const declarations | Retain binding discipline; add read/write/origin analysis of referents. Const is not a purity proof. |
| [term-anf](../src/lints/rules/term-anf/term-anf.ts:73) exposes small operations and final returns | Preserve evaluation order; add explicit exceptional terminals and handler elaboration. |
| [staged-arrow](../src/lints/rules/staged-arrow/staged-arrow.ts:125), [valid-tuple](../src/lints/rules/valid-tuple/valid-tuple.ts:20), [valid-fn-type](../src/lints/rules/valid-fn-type/valid-fn-type.ts:100) reject empty domains/unit forms | Add designated unit domain/result productions, not repeated `Parameters<VoidFunction>` encodings. |
| [no-identity-alias](../src/lints/rules/no-identity-alias/no-identity-alias.ts:44) rejects keyword aliases; [unused-variable lint](../src/engine/cli/cli.ts:493) also checks rest binders | Recognize the designated unit alias and empty-domain binder precisely; retain ordinary alias and unused-binding checks. |
| [parametric-flow](../src/lints/rules/parametric-flow/parametric-flow.ts:226) and [relevant-type-params](../src/lints/rules/relevant-type-params/relevant-type-params.ts:155) demand output-side correlation | Check relevance against the local effect/capture graph as well as the result. Do not exempt unrelated generic parameters. |
| [no-banned-terms](../src/lints/rules/no-banned-terms/no-banned-terms.ts:57) bans throw/try and [async/await forms](../src/lints/rules/no-banned-terms/no-banned-terms.ts:212) | Admit only the specified exception and async grammar with completion/phase tracking; retain exclusions with no transfer rule. |
| [effect-backdoor](../src/lints/exceptions/effect-backdoor/effect-backdoor.ts:428) recognizes tuple/function shapes | Replace shape-based semantic permission with ordinary source rules and inferred judgments. A tuple is data, not a purity certificate. |
| [Native CLI filtering](../src/engine/cli/cli.ts:355) suppresses findings at recognized nodes; [style filtering](../src/engine/cli/cli.ts:533) also suppresses return-type findings by file/start line | Remove both shape-based suppression paths and the action-specific nested-call P4 privilege. Apply ordinary ANF and explicit typing, with targeted unit/exception/async productions rather than broad suppression at an effect-shaped node. |

The current exception is additive and node-specific, not a whole-body waiver. The proposed change does not assume that arbitrary syntax already passes inside an effect pair. The isolated experiments below measure the composed checker.

</rule-delta>
<evidence id="effect-evidence">

## 12. Executable evidence

The new fixtures are local-only programs: their source imports resolve to other fixture files or their own types. They use in-memory cells and native language behaviour, with no filesystem, network, or imported-library effect in the tested functions.

The [local experiment report](experiments/effects-local-experiment-report.json) retains check, lint, build, and runtime outcomes. Cases `31` through `36` pass the current compiler and full linter. They distinguish pure identity, module-cell mutation, aliased argument mutation, deferred captured mutation, immediate mutation in a factory, and invocation through a callback parameter. In particular, returning the same input and obeying the named curried style do not establish purity or the stage at which a write happens.

Case `37` typechecks and builds but the linter rejects its local caught exception. Cases `38` and `39` typecheck and build but the linter rejects their native async/await syntax. Their safe runtime witnesses distinguish a write before await from a write after await. Rejected fixtures are coverage probes for the proposed grammar, not compliant examples.

The [finite equation solver](experiments/effect-equations.mjs) is an executable abstract model, with [recorded results](experiments/effect-equations-results.json). It checks immediate versus scheduled propagation, deferred targets, explicit region/callback specialization, captured state, recursive cycles, conservative exception-event retention, and order/multiplicity counterexamples. It receives its graph and origin facts explicitly. It is not a TypeScript parser and does not validate alias or target extraction from source.

The [Lean companion](proofs/EffectGrammar.lean) gives a separate small operational calculus with read, write, raise, sequencing, branch, defer, and run. Its main soundness theorem proves that every event in a terminating execution belongs to the inferred immediate bound, together with a latent-safety invariant for returned suspensions. That second invariant is used when proving invocation soundness. Ordered execution short-circuits on raise. The notebook also proves sequence associativity and counterexamples to using an effect set or input echo as a behaviour certificate. [Compiler and axiom output](proofs/effect-verification.txt) records the check.

The Lean calculus does not model JavaScript stores, aliases, recursion, native scheduling, or translation from TypeScript. The equation solver does not prove its supplied graph is a sound extraction. The full grammar is a specified proposal supported by those narrower results and source experiments; it is not a proved implementation of a TypeScript effect checker.

The [evidence audit](EFFECT-AUDIT.json), produced by [audit-effects.mjs](experiments/audit-effects.mjs), compares fixture source hashes and reported results with their raw records, checks the current linter against the retained source snapshot, verifies proof/model source identities, and checks document links and structure. It establishes evidence integrity, not semantic soundness of the full grammar.

- Reproduction uses the existing directory-scoped Nix environments:

    ```sh
    cd /Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/linter-docs/experiments
    nix develop path:. --command node effect-equations.mjs
    cd ../proofs
    nix develop path:. --command lean EffectGrammar.lean
    ```

</evidence>
<kleisli-and-related-work id="effect-related-work">

## 13. The original pair and related work

The [original design note](../high-priority-fixes.md:10) defines the graph of a computation builder: $a\mapsto(k(a),a)$, where $k:A\to T(1)$. This is a useful descriptor when the caller needs the action and the input separately. Turning it into an action that runs $k(a)$ and then returns $a$ gives a Kleisli endomorphism $A\to T(A)$. Ordinary effectful computation needs the more general $A\to T(B)$; requiring the result to echo $A$ would remove useful composition patterns.

There is also a possible Writer interpretation of the pair if suspended unit actions are explicitly given a monoid under sequencing. It is not forced by the tuple type, and it cannot make later returned data depend on the results of actions that have not run. Selecting a monad and its laws is a semantic decision. [Kleisli composition](https://blog.ploeh.dk/2022/04/04/kleisli-composition/) concerns composition through that selected structure.

Effect inference is an established alternative to asking programmers to write monadic wrappers around every operation. [Leijen's Koka paper](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/paper-20.pdf) develops inferred effect types and polymorphic effects with semantic guarantees. This proposal uses a simpler finite conservative analysis over an existing restricted source graph; it does not inherit Koka's inference or soundness theorems.

[Nicolay and colleagues](https://soft.vub.ac.be/Publications/2015/vub-soft-tr-15-09.pdf) show why caller-visible writes and freshness need analysis rather than syntactic classification. The initial grammar here deliberately retains fresh-state effects until an ownership argument exists. That sacrifices some purity classifications while keeping the claim explicit.

</kleisli-and-related-work>
<completion-contract id="effect-completion-contract">

## 14. What has been derived, and what implementation would add

The deliverable is a candidate local grammar with explicit source restrictions, normalized operations, stage and phase judgments, alias/escape treatment, conservative composition, exception and async rules, and a coordinated delta from the actual linter. It is ready to critique or implement without treating an effect tuple as an unexplained permission mechanism.

Implementation would add a binding-aware TypeScript elaborator, conservative origin/target inference, native-promise provenance checking, and integration of the judgments into the existing lint pipeline. Proving that elaboration preserves the proposed semantics is further work. Imported implementations remain outside that programme unless the scope is deliberately expanded.

The useful next validation is against this exact contract: an implementation must recover the distinctions exposed by the local fixtures, preserve the real state/callback pairs identified in SWR, and remove only decorative carriers. Passing the old grammar alone would not demonstrate any of those properties.

</completion-contract>
</local-effect-grammar>
