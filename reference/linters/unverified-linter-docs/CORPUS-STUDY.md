<corpus-study>

# What the existing code demonstrates

<status id="corpus-status">

## Scope and evidence

This study reads the current SWR application at `/Users/emilbowry/SWR-worktrees/dev/app/src` and the numeric prototype at `/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts`. It explains representative constructions and the distance between their type signatures and the stronger mathematical claims they suggest. It is a source study, not a certificate that either corpus passes the current linter.

The snapshot was inspected on 23 October 2026. SWR's checked-out commit was `fb86fa9cc9f535e240f5b34663ea389b1865eef3`, with existing modified and untracked application files. The linter repository's checked-out commit was `097870a73eece6c5af69e06ba4cdff115f6119e1`. References below identify the working files actually read, so the commit alone does not reproduce the complete snapshot. No application files were changed and no application build, typecheck, or lint was run for this study. The separate [experiment notebook](EXPERIMENTS.md) tests minimized constructions under both the compiler and full linter; the [proof companion](PROOFS.md) checks the abstract mathematical model. Neither certifies the complete SWR application.

The ordinary `rg --files` inventory returned `76` source files: `19` `.types.ts` files, `15` `.interfaces.ts` files, `12` `.consts.ts` files, `5` `.styles.ts` files, `7` `.tsx` files, and `18` remaining files. These are file-role counts, not AST measurements or compliance scores. A source search located two mapped-type declarations, in the shared API and renderer property families. It found no mapped key-remapping example in this corpus.

There is a material distinction between the remaining type vocabulary and the current application implementation. The renderer's [app.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.types.ts:319) contains elaborate dependent property and formatting families. The current [app.tsx](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.tsx:12) instead defines a short component with ordinary inferred bindings, nested handlers, mutable lifecycle state, and direct React calls; it does not import that type file. Accordingly, the older vocabulary remains evidence of an encoding technique, but cannot establish what the current renderer enforces. The shared result constructors and availability functions below are stronger examples because the implementations explicitly consume the corresponding aliases.

</status>
<finite-product id="corpus-finite-product">

## A finite product with a genuinely varying value family

The shared transfer API is the clearest record example. [api.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/api/api.types.ts:59) first describes each API member as a tuple containing its key and its function type. The union of those tuples is the relation from keys to permitted values. The key union is projected from that relation; the value family is selected by `Extract`.

- The final lookup and product, copied from the source:

    ```ts
    type TTransferApiKey = TTransferApiEntry[0];

    type TTransferApiLookup<K extends TTransferApiKey> = [
        K,
        TTransferApiEntry[1],
    ];

    type TTransferApiValue<K extends TTransferApiKey> = Extract<
        TTransferApiEntry,
        TTransferApiLookup<K>
    >[1];

    type TTransferApi = {
        [K in TTransferApiKey]: TTransferApiValue<K>;
    };
    ```

The domain is the five-key set `"configured" | "availability" | "start" | "login" | "progress"`. At key `"login"`, the lookup retains `TLoginApiEntry` and therefore returns `TLoginRequest`. At `"progress"`, it returns the subscription boundary interface. Each required property is assigned the family member for that property. In a finite mathematical model this is the dependent product $\prod_{k\in K}V(k)$.

This construction is used by the live [transferApi binding](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/transport/transport.ts:82), whose object supplies all five members. The compiler can therefore check missing keys and disagreement between a member's declared function type and its position. That is a useful local consequence even though the functions' network behavior remains outside this record type.

The actual family varies because the entry union was defined with different key/value pairs. Merely spelling `V<K>` would not establish that variation: a family may ignore its parameter, or evaluate to the same value type at every key. The current [valid-mapped-pi implementation](/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/valid-mapped-pi/valid-mapped-pi.ts:154) collects occurrences of the key parameter and checks whether the referenced occurrence resolves to a type parameter. This supports a statement about key occurrence in the accepted syntax; it is not itself a proof that changing a key changes the denoted value type.

The renderer's [TAppProps family](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.types.ts:319) generalizes the same encoding over an entry union `E`. Its bound begins with `[string, IDependencies[number]]`; finiteness therefore comes from a particular finite instantiation, not from that broad bound alone. Its presence is a useful reminder that a mapped declaration's syntax and the size of its denoted key domain are separate questions.

The entry-union construction can also mechanically re-express an arbitrary finite record: make one `[key, value-type]` tuple per field, union those entries, and extract each value by key. Consequently, this spelling is a canonical representation technique, but by itself does not remove the freedom to choose unrelated field types. In particular, a family whose two entries both contain `string` can reduce to the ordinary constant-valued record while still mentioning `K` in the lookup. That exact two-entry instantiation was not found in the current source; it is an adversarial mutation of the observed `TAppProps` schema.

The actual renderer declarations reveal a different, narrower limitation. [TLoginErrorProps](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.types.ts:394), [TSummaryProps](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.types.ts:477), and [TTransferProgressProps](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.types.ts:501) instantiate the machinery with a single key. Variation between keys is vacuous in these cases; their useful guarantee is the required field and its value type. The current source references these property families only within `app.types.ts`; the other files that import that type file consume its style and constant aliases, such as [app.styles.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.styles.ts:16) and [app.consts.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/app/app.consts.ts:4). This establishes present-day unused property scaffolding, not who wrote it, why it was retained, or whether it was once necessary.

There is no observed key-remapping example here. For the proposed form `[K in T as R<K>]: V<K>`, a further question is whether different source keys can map to the same output key. A proof that the result retains one independently recoverable slot per source key needs injectivity of $R$, or an explicit collision semantics. Referencing `K` in `R<K>` does not establish injectivity. This is a mathematical distinction, not a claim that an untested example bypasses the current linter.

</finite-product>
<result-refinement id="corpus-result-refinement">

## A result constructor whose implementation is almost forced

The shared [result types](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.types.ts:15) encode success and failure as different total tuples. A success has the shape `[true, D, N, null]`; a failure has `[false, null, 0, M]`. Consequently, an inhabitant of this union cannot simultaneously say that it succeeded and carry a failure message in the last slot. The disjoint first slot records which dependent tuple arm is present.

- The declared success constructor and its implementation:

    ```ts
    type TDirectoryCount<D extends string, N extends number> = [D, N];

    type TSuccessOf = <D extends string, N extends number>(
        ...result: TDirectoryCount<D, N>
    ) => TSuccess<D, N>;

    const successOf: TSuccessOf = (...result) => [
        TRUE,
        result[0],
        result[1],
        null,
    ];
    ```

The declaration is at [contracts.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.types.ts:65), and the term is at [contracts.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.ts:7). At the literal instantiation `D = "downloads"` and `N = 7`, the output type describes exactly `[true, "downloads", 7, null]` in the ordinary immutable-data interpretation. The implementation then consists of introducing the known tag and projecting its two inputs. This closely matches the intended workflow: refine the specification until writing the constructor requires little further choice.

Three qualifications matter. First, `[string, number]` is a much weaker instantiation than the literal pair; information already widened at a caller cannot be recovered by naming a generic parameter. Second, mutable JavaScript arrays, exceptions, effects, and unsafe boundary values are not excluded merely by this constructor signature. Third, the tag expresses the declared outcome, not an external theorem that a transfer really completed. The constructor cannot prove that the caller obtained its directory and count honestly.

The benefit is still concrete. Success and failure share a single explicit encoding, `successOf` and `failureOf` introduce it, and callers can consume a discriminated result instead of independently reconstructing unrelated booleans, optional messages, and optional directories. The strong claim is representational exclusion within the typed model. It should not be silently enlarged into correctness of the external operation.

</result-refinement>
<availability-flow id="corpus-availability-flow">

## Preserving correlations across function stages

The availability path gives a more substantial example of narrowing without inventing nominal brands. [TSummaryOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.types.ts:30) takes a named tuple `[D, N, A]` and returns `[N, D["title"], D["connection"]["protocol"], A]`. The [summaryOf implementation](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.ts:25) is precisely those projections. A literal device index or availability state is preserved by the corresponding generic parameter rather than widened to `number` or the whole status union.

The next stage captures a device configuration and index. [TConnectedDeviceArm](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.types.ts:77) then quantifies over a session `S` for that device and returns the tuple `[available-summary, S, null]`. The disconnected arm instead returns `[unavailable-summary, null, R]`, retaining the supplied reason type. These alternatives form [TDeviceConnectionState](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.types.ts:52).

This is a dependency graph written in types: the device configuration determines the summary's title and protocol; the same index is retained; the available arm contains a session; the unavailable arm contains a reason. The [implementations](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.ts:32) produce exactly those arms. They are easier to assess than an unconstrained object whose independent fields can drift apart.

The distinction between correlation and a full dependent-function specification remains visible. `D["title"]` means the title belongs to the title type of `D`; it does not always encode equality to a particular runtime title value. If that property has already widened to `string`, another string fits. Literal preservation can make such a relation exact for some instantiations, but the generic spelling alone cannot guarantee that all runtime inputs receive singleton refinements.

These examples also distinguish input/output occurrence from variance. Returning `N` preserves an axis through the function signature. Contravariance of function inputs, covariance of outputs, and the treatment of mutable containers govern substitutability of whole types. They are related subjects, but counting an axis on both sides is not a variance proof or a uniqueness theorem.

</availability-flow>
<effect-boundary id="corpus-effect-boundary">

## Effects are carried visibly, but the carrier is not a purity proof

The shared vocabulary defines [TEffectWire](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.types.ts:101) as `[VoidFunction, D]`. [deviceAccessConnectionOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/availability/availability.ts:46) constructs such a pair: its function starts the connection, routes the promise through the available and unavailable constructors, and attaches the resulting state; the second slot returns the dependencies used to create it. A reader can inspect the captured dependencies beside the action.

There is a second carrier, [TEffectSink](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.types.ts:107), that consumes and returns `[D, I]`. In the concrete [progressSend](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:381), the function calls the supplied listener and then returns the input state. The tuple records the dependencies and input involved in the action. It does not mean that returning the same tuple made the action pure: the listener was invoked between entry and return.

The distinction is observable directly in the source. [transferPendingClearWireOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:389) returns a function that mutates a dependency array. [manifestPreparedFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:718) mutates progress counters and reads `performance.now()`. The latter is a particularly useful audit site because the clock read is visible in an otherwise heavily typed stage. These observations do not establish whether the current linter accepts those sites; they establish that a signature returning its dependencies is not sufficient evidence of referential transparency.

The boundary declarations make the intended quarantine equally concrete. [contracts.interfaces.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.interfaces.ts:3) wraps `Array<unknown>`, `Promise<T>`, the platform path API, and the process type. The [progress listener boundary](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/api/api.interfaces.ts:1) accepts and returns `unknown`. That is an explicit escape from the narrow core. A proof about the core must either specify the admitted behavior of these interfaces or leave their calls as abstract effects. Merely naming an external interface cannot establish its runtime contract.

An effect audit also needs a declared observation model. Mutating a fresh local arithmetic tuple, as `speedOf` does, need not change any heap object observable by its caller. Mutating a supplied dependency does. Reading the clock introduces a different issue: the result depends on ambient state even if the function writes no caller-visible memory. Thus a check for externally visible writes and a check for referential transparency answer different questions. The declaration `(): number` cannot distinguish a constant function from a clock read; an imported declaration alone underdetermines the behavior, so the external implementation or an explicit effect contract remains part of the trusted model.

</effect-boundary>
<numeric-gap id="corpus-numeric-gap">

## Where correlation still leaves many inhabitants

The live download implementation contains a small, decisive example. [TIncrement](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:663) is `(...count: TCell<number>) => number`. Its [implementation](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:699) adds `COUNT_INCREMENT`. The signature alone would also permit doubling the input, returning the input, or returning a fixed number. It does not specify the relation between input and output.

The same gap appears in [TSpeedOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:533), whose result is the numeric speed slot of `TTransferProgress`. The [implementation](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:527) sums bytes, calculates elapsed milliseconds, converts the rate, and handles a nonpositive interval. The type does not describe that equation, the units, or a nonnegative finite result. A numeric type family could encode more of these relationships, but a family name or a carried input alone would not do so.

There is a useful string example too. [TLocalPathOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.types.ts:170) preserves root `R` and path `P` in its result, but its other slots remain `TTruth` and `string`. The [implementation](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:249) resolves a candidate path and performs real filesystem checks before returning `[safe, candidate, input[0], input[1]]`. The type faithfully remembers the inputs, yet does not determine either `safe` or `candidate`. Multiple different algorithms can preserve those final slots.

This is the exact boundary between useful relevance and the proposed unique-inhabitant property. An output can carry every input axis while leaving its central answer unconstrained. A uniqueness argument needs the answer family to determine that answer, plus restrictions on the effects and observations under which two programs are compared.

The linter itself acknowledges an unresolved numeric floor. [parametric-flow.ts](/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/parametric-flow/parametric-flow.ts:67) recognizes `number` and `boolean` as floor atoms; [foldFlowFact](/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/parametric-flow/parametric-flow.ts:226) excludes a peeled floor codomain from the governed generic-flow test. This is a source-level explanation of the rule's scope, not an execution result for `TIncrement` or `TSpeedOf`.

</numeric-gap>
<wallpaper id="corpus-wallpaper">

## The wallpaper prototype supplies a more exact numeric specification

The active numeric prototype begins at [typed-wallpaper-group.ts:725](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:725), following several commented-out implementations. Its active approach represents large natural numbers as decimal strings. Instead of constructing a unary tuple with one slot per input unit, it performs decimal long division by three, using only small tuples for the work on an individual digit.

The finite alphabets `Digit` and `Remainder3` determine the local machine. At a digit step, the incoming carry $c$ satisfies $0\leq c\leq2$, and the digit $d$ satisfies $0\leq d\leq9$. Therefore $10c+d\leq29$. [DivideDigitBy3](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:816) forms exactly that small tuple; [SmallDivMod3](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:801) repeatedly removes three elements and accumulates the quotient digit. The local recursion terminates because tuple length decreases by three, and its quotient is at most nine. The next carry remains in the same three-element remainder domain.

The outer [DivMod3Digits](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:830) consumes a decimal digit per recursive step. For a finite valid digit string, its remaining-input length is a decreasing natural-number measure. This is a constructive termination argument: the recursion is admissible because of what decreases, not because recursion as a syntactic category is unrestricted. It still does not prove that the TypeScript compiler will evaluate every finite input within its implementation limits.

The arithmetic meaning of the local transition is also explicit. If a processed prefix has value $3q+c$, appending digit $d$ gives $10(3q+c)+d=3(10q)+(10c+d)$. Dividing the last parenthesis yields the next quotient digit and carry. This invariant explains why digit-by-digit processing preserves the quotient/remainder relation; it is stronger than checking a collection of sample outputs.

The final [LayoutFromDivMod3](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:950) has a small case space. Write $n=3q+r$ with $r\in\{0,1,2\}$:

| Condition | Layout | Sum |
| --- | --- | --- |
| $q=0$ | $[r,0,0]$ | $r=n$ |
| $q\geq1$, $r=0$ | $[q+1,q,q-1]$ | $3q=n$ |
| $q\geq1$, $r=1$ | $[q,q+1,q]$ | $3q+1=n$ |
| $q\geq1$, $r=2$ | $[q+1,q,q+1]$ | $3q+2=n$ |

Each component is a natural number; the only subtraction is $q-1$ under $q\geq1$. Each row conserves the original total. This table explains those properties of the mathematical case definition. They are now mechanized by `layout_preserves_input` and `wall_layout_conserves` in the [Lean companion](PROOFS.md), alongside structural long-division correctness. This remains separate from proving that the TypeScript aliases implement that definition. The runtime `WallLayout` shown at the end of the file is [commented source](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:1040); there is no checked runtime implementation linked to the type family in this file.

The precision gain is visible in the public aliases. [TWallLayout](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:1004) maps a nonnegative integer literal to a tuple of number literals. Its `number extends N` branch intentionally returns `[number, number, number]` for the wide domain. Literal knowledge is therefore essential. [WallLayoutDecimal](/Users/emilbowry/visaris-worktrees/typed-wallpaper-group.ts:980) preserves exact decimal output strings for larger values instead of requiring a conversion through JavaScript numbers.

The input domain is an outstanding proof boundary. `WallLayoutDecimal<N extends string>` accepts the whole string type, while the recursive digit parser returns its accumulator when a digit cannot be read. The stated termination and arithmetic arguments above apply to finite valid decimal strings. They do not prove that this public alias validates arbitrary text. Likewise, `ToNumber` and the number-literal entry point introduce TypeScript's numeric-literal representation and compiler evaluation limits. The decimal-string construction is a promising arithmetic model, not a blanket certificate for all TypeScript `number` values.

</wallpaper>
<deduplication id="corpus-deduplication">

## Which duplication is visible, and which equivalence would justify reuse

The source already uses shared `TCell`, success/failure constructors, result families, and common effect carriers. These are concrete reductions in duplicated representation. A caller can reuse a declared family instead of creating another local convention for success, absence, or dependencies.

There is also a small repeated implementation shape: [availabilityReplyFor and transferReplyFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:375) both capture a query and return a pair of the subsequently supplied value and that query. Their specialized type domains differ. Reading the bodies establishes the same pairing pattern; it does not establish that the complete functions have identical types or are interchangeable at every call site. A generic pairing combinator could potentially express the common construction, but that is a proposed abstraction, not a proved defect or an implemented change.

By contrast, the [SFTP and FTP transfer stages](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:653) share a return-shape discipline while invoking different protocol operations and progress mechanisms. Their similar result types do not make the effects equal. A deduplication relation that ignored those calls would erase meaningful behavior.

The corpus therefore supports several distinct notions that need separate names: equal type-family normal forms, the same pure term structure under renaming, equality of mathematical outputs for every input, and equivalence of observable effect traces. The first can justify reusing an alias. The second can identify an abstraction candidate. The third can justify substituting pure implementations. The fourth is needed before replacing externally observable operations. A single broad claim that two implementations are identical would conceal which of these obligations was actually discharged.

</deduplication>
<carrier-consumption id="corpus-carrier-consumption">

## What happens to the carried values at real call sites

The most useful distinction is between a returned component that participates in the program and one that only makes a generic parameter appear on the output side. Discarding a returned component is not automatically a bug: an interface can intentionally expose more information than one caller needs. Repeated construction followed by immediate projection nevertheless identifies where the representation is not establishing the advertised relation.

| Producer | Observed consumer | What the evidence supports |
| --- | --- | --- |
| [sftpTransferOptionsOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:616) returns `[{ step: step[0] }, step[0]]`. | The [transfer call](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:659) uses only `options[0]`. | [TSftpTransferOptionsWire<S>](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:572) is `[ISftpTransferOptions, S]`; the options slot is not indexed by `S`. The extra exact callback does not prove that the callback inside the options is that callback. This is a particularly direct candidate for a wrapper that satisfies relevance without specifying its main answer. |
| [localPathOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:249) returns `[safe, candidate, root, path]`. | The four handlers beginning at [statHandlerOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:305), [realpathHandlerOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:320), [openPathHandlerOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:366), and [openDirectoryHandlerOf](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:475) read only `local[0]` and `local[1]`. | The root/path copies are not consumed at these sites. They do not specify the truth of `safe` or the construction of `candidate`, which are the answers the callers actually use. |
| [maybeRegistryEntryOf, maybeStateOf, and maybeSessionOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:150) carry the registry and index alongside the selection. | The same chain selects `[0]` at each intermediate call; [accessStartFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:254) also consumes only the selected session. | Repeatedly returning the inputs does not make the selected value depend on that registry/index in the result type. For example, [TSessionSelectionWire<R, N>](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.types.ts:225) leaves its first slot at `TMaybeDeviceSession`. |
| [sessionArmFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:817) returns `[session, connected[0]]`. | Both protocol connect paths immediately call [selectSession](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:815) through `.then(selectSession)`, at [the SFTP path](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:857) and [the FTP path](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:871). | The returned connection result is immediately discarded. Successful promise completion still orders session construction, so discarding the value does not erase the sequencing requirement. The question is whether returning the opaque result adds any specification beyond that ordering. |
| [disconnectWireOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:793) returns a callback and its mutable health cell. | [sessionArmFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:825) passes `disconnect[0]` to the watcher and stores `disconnect[1]` in the session. [sessionAvailable](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:208) reads that cell. | Both components have observable roles: one changes the connection state and one exposes it. This is evidence of a meaningful wire, not gratuitous echoing. It is shared mutable state and therefore belongs in the effect model. |
| [progressSend](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:381) invokes its listener and returns its input state. | [progressReporterFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:577) invokes the sink at line `593` and ignores the returned state. | The callback is an intentional effect sink. The extra return has no observed runtime consumer at this call; that fact questions the return discipline's necessity, not the necessity of reporting progress. |
| [gateTransfer](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:623) retains the previous numeric count through a transfer Promise. | [transferCountSelect](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:696) retrieves that count, and the [fold](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:701) increments it for the next transfer. | The count has a genuine downstream role and its generic preservation is useful. `Promise.resolve(count)` is not a second domain operation, but the surrounding Promise reactions may affect observable scheduling. |
| [transferCompleteFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:645) returns `[deps, count]`. | The same count selector reads only `result[0][1][0]`. | The dependency echo is discarded in this connected pipeline. Returning it does not certify the preceding counter updates or progress notification. |
| [transferFoldFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:701) returns `[incremented, deps]`. | The next iteration reads only `step[0][0]`; [manifestPreparedFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:718) consumes only the final count Promise. | The fold already captures its dependencies. The extra returned dependency field has no dataflow role in these consumers. |
| [ftpProgressStopWireOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:636) returns `[function, client]`. | [ftpTransferFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:672) passes only `stopped[0]` to `.finally`. | The cleanup function captures the client; the second tuple slot is discarded here. The cleanup action itself remains meaningful. |

These last distinctions follow the connected FTP fold, not a general nonescape proof. Its [factory](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:672) creates a callback that the fold registers on the previous count Promise. Invoking that callback starts `downloadTo` before attaching cleanup and the count gate. The gate receives an already-started Promise, so replacing the source with a cold description also needs an explicit initiation boundary. The stop callback does not return the result of `trackProgress()`: a synchronous throw affects the cleanup chain, while a returned Promise would be discarded by this particular body.

Scheduling also connects to shared application state. [transferStartFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:398) sets the device's pending entry before starting the operation and installs a later cleanup that clears it. [startHandlerFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:476) reads the same array when deciding whether another transfer may start. This establishes a source-level observation path for intermediate state; it is not a claim that a particular timing failure was observed in the running application.

The [subsequent scheduling experiment](experiments/promise-scheduling-report.json) executes extracted transfer stages against controlled native Promises and an immutable transition model. Its two gate-removal controls preserve the observed value or rejection but change ordering relative to supplied microtask pulses. The count is consumed, the dependency echoes have the narrower consumer observations above, and the Promise gate has separately observable scheduling. These three facts should not be collapsed into one verdict about the tuple shape. The experiment does not cover the whole collector, delivered progress callbacks, or arbitrary external thenables. It executes the original numeric handler on fixed inputs but does not establish a pure replacement for that handler.

The later [progress-state experiment](experiments/progress-state-report.json) supplies that selected pure replacement and includes the owned `progressSend` body in its source comparison. It preserves shared progress locations, file-size reads at invocation, writes preceding clock/listener failures, and current-state resumption after synchronous reentry. It also retains the scheduling gate while following the consumed Number count through the closed pipeline. Its result projection discards the dependency carriers only under the consumer observations identified here; it does not prove those carriers unobservable to arbitrary callers. Downstream web and collection listener implementations remain separate owned mechanisms, not trusted external operations.

There is an even smaller counterexample to inferring purity from a type relation. [TPrepareFile](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:568) has the identity-shaped relation `<F extends TManifestFile>(...file: TCell<F>) => F`. The [prepareFile body](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:608) creates a directory with `mkdirSync` before returning `file[0]`. It is used by [manifestPreparedFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:725) through `.map(prepareFile)`. Returning exactly the input and being a pure identity are different claims, even when every type parameter is relevant. The filesystem call is directly visible; no hypothesis about undocumented library behavior is needed to recognize the intended write effect.

A smaller source observation concerns literal tags. [TProgressMeasures and TProgressTiming](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:537) prepend `"speed"` and `"timing"` to tuples of numbers. The [arithmetic bodies](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:527) never inspect those first slots; the ETA scratch tuple also uses `"speed"`. These tags currently distinguish representations without participating in the displayed calculation. They are candidates for checking whether a nominal-looking label has been added to satisfy the grammar, but the source alone does not establish that motive or the current linter's verdict.

</carrier-consumption>
<side-channel-candidates id="corpus-side-channel-candidates">

## Source-derived candidates for adversarial experiments

Here, a side channel means a construction that could preserve the grammar's outward form while allowing information, effects, or implementation choices that its intended semantic model excludes. The presence of a staged function or a dependency tuple is not sufficient evidence of one. The candidates below identify both a real call path and the particular intended property left unestablished. Source inspection alone cannot establish their acceptance by the current linter. The table records the hypotheses and suggested comparisons that informed the [completed experiments](EXPERIMENTS.md); some hypotheses now have accepted minimized witnesses, while the exact original SWR sites remain untested for lint compliance.

| Candidate | Existing source and use | Small comparison to run | Semantic distinction |
| --- | --- | --- | --- |
| Broad numeric terminal | `TIncrement` in [download.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:663), invoked through `.then(increment)` in [download.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:708). | Give the same named unary tuple/function type to addition and multiplication implementations in separate fixtures. | Distinct numeric answers may inhabit the same accepted function type. The current numeric-floor exemption makes this an especially direct probe. |
| Computation accompanied by an input receipt | `TLocalPathOf` in [server.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.types.ts:170), used by [server.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/local-test/server/server.ts:306) and other filesystem handlers. | Keep the returned `R` and `P` unchanged while replacing only the broad `TTruth` and `string` outputs in a minimal model. | Every generic axis can remain relevant without specifying the actual answer. This does not allege that the real filesystem checks are unnecessary or incorrect. |
| A partly precise tuple hides broad answer slots | `TProgressOfResult<D>` in [download.types.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts:516), constructed by [progressOf](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:542) and called by the progress reporter. | Preserve the indexed device, phase, and filename slots while choosing two different arithmetic expressions for a numeric slot. | Retaining selected input projections does not make the remaining tuple a singleton family. |
| Locally invented callable boundary | [IProgressEventListener](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/api/api.interfaces.ts:1), called by [progressSend](/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts:381), and subscribed in [transport.ts](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/transport/transport.ts:72). | Compare an interface extending `Function` with a newly authored call signature against an equally new named property on the same base. | Extending a broad ambient type might admit an interior callable shape that has not actually been inherited from a specific external API. |
| Ambient clock presented as an ordinary capability | [IClock](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.interfaces.ts:28), assigned from `performance.now.bind(performance)` and called inside [connectedRunFor](/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts:752). | Compare the direct ambient read, a bound reader, and an explicit passed reading, keeping the enclosing stage shape fixed. | The observable input to elapsed-time computation includes the environment. An explicit capability can be intentional effect modeling; the question is whether the checker distinguishes that from a purported pure stage. |
| A caller chooses the type of unvalidated JSON | [TRequest and TReadResponse](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/transport/transport.types.ts:3), implemented by [readResponse](/Users/emilbowry/SWR-worktrees/dev/app/src/renderer/transport/transport.ts:9) and consumed by the request functions. | Keep an original-source fixture as a rejection control, then separately test a bounded, named-domain version with the same caller-chosen result and external JSON return. | A result quantifier appearing only in the output is not evidence that the parsed value satisfies that result type. The original also has conspicuous grammar violations, so its mere presence in SWR would not establish a subtle escape. |
| A boundary's widest element becomes an interior bound | [IDependencies](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.interfaces.ts:3) and the widely used [TCell](/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.types.ts:61). | Compare direct `unknown` against `IDependencies[number]` and an additional alias, then test what operations remain possible on the resulting value. | A spelling restriction on `unknown` differs from semantic containment of an unknown value. The indexed bound may be intentional; the experiment must identify an operation that violates the intended quarantine before calling it a defect. |

The callable-boundary candidate has a specific source-level mechanism isolated by completed experiments 08 and 09. [isMemberSignature](/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/boundary-wraps-external/boundary-wraps-external.ts:78) selects property signatures and method signatures, but not call signatures. The same rule's [hasHeritage predicate](/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/boundary-wraps-external/boundary-wraps-external.ts:82) recognizes a heritage clause. A local `extends Function` interface with an authored call signature is therefore a materially different case from an empty wrapper around a specific imported function type. The full-pipeline experiment accepts the nullary `IClock extends Function` call signature and rejects the invented-property control. This establishes acceptance of that minimal callable declaration; it does not establish that every callable wrapper or its complete original SWR file passes.

- The actual callable declarations supplying that experiment, abbreviated only by omitting exports:

    ```ts
    interface IProgressEventListener extends Function {
        (progress: unknown): unknown;
    }

    interface IClock extends Function {
        (): number;
    }
    ```

The input-receipt candidate is different: its gap exists even if every syntactic check is behaving as written. `TLocalPath<R, P>` has result slots `[TTruth, string, R, P]`. Preserving the last two components does not determine the first two. Completed experiment 10 accepts and executes the analogous `[number, V]` family with two different first components. It demonstrates an insufficiency of the proposed uniqueness criterion, rather than automatically a bug in the occurrence checker; it does not test this exact local-path implementation. The real implementation may still be the correct one; its correctness is simply supplied by code that is not characterized by this type.

The JSON candidate also separates two questions that are easy to conflate. `readResponse` checks HTTP success, then returns the value obtained by `Response.json()`. The source does not validate that value against the caller's `R`. An HTTP-status check and a result-shape check prove different facts. No service was contacted and no malformed response was injected for this study, so this is a statement about the visible admission mechanism rather than a report of an observed user-facing failure.

The [completed notebook](EXPERIMENTS.md) also confirms different numeric inhabitants in case 02 and imported effects under generic identity types in cases 17 and 18. All results retain the exact fixture, compiler output, linter output, and comparison input where executed. The clock-binding, unvalidated-JSON, and indexed-unknown candidates have not received equivalent controlled tests. An accepted term alone does not establish a harmful distinction; the two terms must differ under the chosen observation. Conversely, unrelated formatting findings do not settle whether a semantic pattern is admissible. A useful minimized probe removes incidental syntax violations while retaining the disputed mechanism and records that transformation explicitly.

</side-channel-candidates>
<research-implications id="corpus-research-implications">

## Concrete questions for refinement

The useful next questions arise from specific declarations, rather than from asking every function to become maximally generic.

| Existing evidence | Question exposed by the example |
| --- | --- |
| `TSuccessOf` fixes a literal output tuple from literal input axes. | Which immutable, total core admits a proof that this result is the only observable value? |
| `TTransferApi` derives a finite key family from tagged entries. | Which normalization proves the key domain finite and the family inhabited at every key? |
| `TAppProps<E>` has a broadly bounded entry domain. | Is finiteness certified at declaration, at instantiation, or both? |
| `TLocalPathOf` carries its inputs beside unconstrained answers. | What distinguishes a preserved input witness from a specification of the computed answer? |
| `TIncrement` and `TSpeedOf` return broad numbers. | Which arithmetic relations, units, and numeric domains can be made decidable without abandoning useful calculations? |
| `WallLayoutDecimal` computes exact results by decreasing recursion. | What is the checked input language, termination measure, and correspondence to the runtime implementation? |
| `progressSend` returns its input after invoking a callback. | Which effect model prevents a return-shape discipline from being mistaken for purity? |
| The pairing stages have matching bodies but specialized bounds. | Which equivalence licenses a common abstraction, and which distinctions must remain visible? |

The strongest existing examples already show the intended direction: a family carries a correlation, the constructor becomes a short projection or introduction, and reuse centralizes the representation. The remaining work is to turn each stronger claim into an explicit decidable judgment or a clearly bounded theorem, rather than treating the visual appearance of the grammar as the theorem itself.

</research-implications>
</corpus-study>
