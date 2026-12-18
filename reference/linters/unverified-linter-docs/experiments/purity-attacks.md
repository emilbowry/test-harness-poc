<purity-attacks>

# Attacking a pure-data Program representation

A `Program` return type does not make its constructor pure. A tuple containing a function is not inert syntax merely because its outer tag says `"pure-map"`. New cases 40 and 44 demonstrate both failures under the current full TypeScript linter, not just under an abstract model. They are the first rejection obligations for the proposed source checker.

This document evaluates the proposed change from directly executing internal effectful TypeScript functions to constructing a data representation that a small interpreter executes. The earlier [local effect grammar](../EFFECT-GRAMMAR.md) permits direct execution and infers its effects. These are different acceptance policies. The new policy can enforce a purer construction language, but only if its grammar governs actual TypeScript implementations, data provenance, and the interpreter boundary. A proof about a separate data model does not establish those obligations.

<evidence>

## Executed TypeScript evidence

Cases 40 through 45 ran `check`, whole-project `lint`, `build`, and an isolated Node witness using the existing Nix environment. Every case passed typechecking, building and runtime execution. Cases 40 and 44 also passed lint. The other four are deliberately retained as type-correct TypeScript counterexamples that the current linter rejects; they are not reported as current-linter loopholes.

All operations are confined to fresh in-memory state. Fixture imports resolve only to owned source files. Exact commands, source hashes, stdout and stderr are retained in each corresponding `results` directory. The linter binary was `/nix/store/z4cd75y89rd872c9ar9jh9j3xyz6pqbd-linter-ts-1.0.0/bin/linter-ts`, the same package used by the earlier notebook.

| Case | Actual TypeScript behavior | Current lint | Consequence for the proposed checker |
| --- | --- | --- | --- |
| [40](cases/40-program-builder-write/src/probe/probe.ts) | Builder writes module cell, then returns the same `"pure"` tuple as the pure control | Accepted | Inspect construction effects; the returned shape is insufficient |
| [41](cases/41-program-readonly-alias/src/probe/probe.ts) | A readonly Program view changes through a mutable alias | Rejected: readonly vocabulary | Establish immutable provenance, not merely a readonly annotation |
| [42](cases/42-program-accessor-payload/src/probe/probe.ts) | Reading a structurally matching Program field invokes a getter and writes state | Rejected: object/class productions | Admit plain constructors, not every structurally compatible object |
| [43](cases/43-program-eager-promise/src/probe/probe.ts) | Promise executor writes before the builder returns its `"await"` tuple | Rejected: Promise placement and callback grammar | An already started Promise is not a suspended request |
| [44](cases/44-program-executable-callback/src/probe/probe.ts) | Construction stores an effectful host callback; later application writes state | Accepted | Recursively exclude host executable values from pure Program data |
| [45](cases/45-program-asserted-purity/src/probe/probe.ts) | A cast claims a purity brand without changing the function or adding the runtime brand | Rejected: assertion and object-type productions | Purity permission cannot be self-certified by a source type |

Cases 41, 42, 43, and 45 are negative controls that the current linter already rejects. In particular, case 42 is not lint-compliant: its [retained output](results/42-program-accessor-payload/lint.stdout.txt) includes `class mints nominal identity by declaration`. The rule rejects both class declarations and class expressions. This example tests the limitations of a structural TypeScript annotation, not a missing class ban; it is not evidence for adding a redundant rule.

The [runner](cases/40-program-builder-write/run-purity.mjs) writes only these case results. It does not alter baseline expectations or aggregate results.

- Reproduce these six cases from the case 40 directory:

    ```bash
    nix develop path:/Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/linter-docs/experiments --command node run-purity.mjs
    ```

</evidence>
<constructor-attack>

## A pure result does not prove a pure constructor

Case 40 assigns both implementations to the same generic builder type. The returned Program contains only a tag and string, so recursively screening the result for functions would not detect this attack.

- The tested result schema and implementations, with the state declaration omitted here:

    ```ts
    type TInput<V extends string> = [V];
    type TProgram<V extends string> = ["pure", V];
    type TBuild = <V extends string>(...input: TInput<V>) => TProgram<V>;

    const pure: TBuild = (...args) => ["pure", args[0]];

    const build: TBuild = (...args) => {
        STATE[0] = 1;
        return ["pure", args[0]];
    };
    ```

The [runtime witness](results/40-program-builder-write/runtime.stdout.txt) records identical returned structures while the cell remains `0` after `pure` and becomes `1` after `build`. The actual source checker therefore needs a construction judgment over the function body and all called local functions. It cannot certify purity by matching the codomain to `TProgram`.

The minimal positive candidate is the isolated `pure` implementation with inert input data. The minimal negative candidate adds the single assignment. A second negative candidate would move the assignment into a helper and call that helper while constructing the tuple: constructor purity is transitive through the local call graph, including module initialization. This helper variant is an acceptance obligation, not an additional executed case.

</constructor-attack>
<callback-attack>

## Inert outer syntax can contain executable code

Case 44 has pure construction: it does not write while assembling the tuple. Its payload contains an ordinary JavaScript function, however, and that function changes module state when invoked.

- The tested callable-bearing Program and builder:

    ```ts
    type TInput<V extends string> = [V];
    type TStep = <V extends string>(...input: TInput<V>) => V;
    type TProgram<V extends string> = ["pure-map", TStep, V];
    type TBuild = <V extends string>(...input: TInput<V>) => TProgram<V>;

    const effect: TStep = (...args) => {
        STATE[0] = 1;
        return args[0];
    };

    const build: TBuild = (...args) => ["pure-map", effect, args[0]];
    ```

The [runtime witness](results/44-program-executable-callback/runtime.stdout.txt) records cell `0` after construction and cell `1` after applying the stored function. The generic identity type of the callback does not make the callback pure. A checker that rejects direct assignment in builders but accepts arbitrary host function fields would miss this case.

A first-order representation can replace the callback with a compiler-recognized code label plus an explicit inert environment. A label is useful only if the checker resolves it to a checked implementation and the interpreter cannot dispatch it to arbitrary unverified code. A user-defined string alias called `TPureCodeId` does not establish that relationship. An alternative is a closed callable fragment whose bodies are checked and whose captured environments are proven inert; this is a larger implementation obligation than admitting functions because their TypeScript signature looks parametric.

The minimal positive candidate is a continuation label linked to a checked projection expression, with a scalar environment. Negative candidates are an ordinary function in any nested field, an effectful function behind the same arrow alias, an unresolved code label, and a label whose registration can be mutated after checking.

</callback-attack>
<remaining-attacks>

## Additional escape routes and their precise status

The following routes separate observed evidence from prospective obligations. They do not imply that every listed production passes the current linter.

| Route | Smallest relevant distinction | Evidence status | Candidate acceptance boundary |
| --- | --- | --- | --- |
| Promise eagerness | Data describing a future request versus a Promise whose executor has already run | Case 43 executes the write before the Program is returned; current lint rejects it | Request node contains operation data and result binder, never an arbitrary native Promise or thenable |
| Accessors | A plain own data field versus a structurally compatible getter | Case 42 typechecks and writes on projection; current lint rejects it | Structural assignability alone is insufficient; track admitted construction and field provenance |
| Proxies | Ordinary record access versus an intercepted `get`, `ownKeys`, or conversion operation | Not newly executed here | Reject proxy construction and values with unproved plain-object provenance inside pure data |
| Coercion | Arithmetic on actual scalar values versus an object conversion hook | Not newly executed here; language semantics invoke user code for object conversion | Primitive rules constrain operand representation, not just operator spelling |
| Alias mutation | An immutable structural value versus a readonly view over mutable storage | Case 41 typechecks and changes the readonly view; current lint rejects it | Prove no writable aliases, or copy/transfer into a controlled immutable representation |
| Class-private state | A pure-looking public method versus a method updating private fields or a closure-held cell | Not newly executed here | Excluding public setters is insufficient; classes and arbitrary host instances remain outside pure data |
| Object identity | Equal constructor contents versus equal JavaScript references | Case 40 records structural equality with distinct references | Select structural observations or preserve allocation identity; do not silently mix them |
| Type assertions and branding | Checker-derived authority versus a claimed branded type | Case 45 typechecks, runs the effect, and has no actual runtime brand; current lint rejects it | Assertions and source-authored brand claims do not confer trusted status |
| Local imports | A checked implementation in another owned file versus treating any import as opaque | Existing owned-file graph and cases 40/44 use local imports | Follow local symbol provenance and module initialization; a filename cannot turn owned code into a trusted external leaf |
| Closure capture | Scalar environment versus a captured mutable region or executable object | Cases 34/35 already prove latent versus immediate captured writes under identical signatures | Environments are explicit inert data or symbolic interpreter references, not arbitrary host references |
| Self-declared permission | An operation requested by data versus authority to interpret arbitrary host code | Brand attack is measured; manifest/annotation variants are prospective | Checker configuration and the audited interpreter define trust; a local declaration cannot exempt itself |

The TypeScript handbook explicitly documents readonly aliasing; `readonly` is a view restriction, not a proof of stable underlying storage. [TypeScript object types](https://www.typescriptlang.org/docs/handbook/2/objects.html#readonly-properties). Case 41 makes that distinction executable in this environment.

Likewise, TypeScript assertions do not add runtime validation or change the asserted function. [TypeScript type assertions](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#type-assertions). Case 45 shows the practical failure of using an assertion as a purity certificate.

Object coercion is a language-level invocation path: the ECMAScript `ToPrimitive` algorithm may call `Symbol.toPrimitive`, then ordinary conversion methods. A proposed primitive rule for addition or string conversion must therefore exclude object operands or explicitly account for those calls. [ECMAScript ToPrimitive](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-toprimitive). This paragraph is a source-based design obligation, not a new current-linter admission result.

A shallow runtime freeze would not settle every row. A getter can still execute during a read, executable fields still contain code, and nested aliases or private mutable state require their own accounting. The simplest initial accepted representation is consequently built from known scalar values and checker-recognized constructors, without arbitrary class instances, accessors, proxies, callables, tasks, or host resource objects.

</remaining-attacks>
<representation>

## What a robust representation actually needs

A small first-order Program language can be useful without a general higher-kinded monad encoding. It needs to make the split concrete in TypeScript: pure construction builds a closed instruction value; the interpreter alone performs admitted state changes, exceptions, scheduling and external requests. Constructor code remains subject to the source grammar even when it returns a perfectly valid instruction value.

The distinction between an effect instruction and a host effect is essential. A data node representing “write reference R with value V” does not perform the write. It contains a symbolic interpreter reference and inert value. If it instead contains a mutable JavaScript array that builder code can also mutate, the interpreter is no longer the sole owner of state changes. Similarly, a suspended instruction contains a checked continuation description, not a Promise, callback or arbitrary object implementing a method.

A dependent operation row can ensure that an operation's operand and result types line up. That solves a different obligation from purity. A correctly typed `"write"` request still needs controlled reference provenance; a correctly typed `"pure-map"` request still needs checked code provenance. A broad union of operation tags and a separately broad union of arguments would lose even the first relationship. The proposed source checker and actual TypeScript encoding must enforce both, with malformed pairs rejected by concrete negative fixtures.

Representation closure is recursive. A trusted outer tuple does not certify its payload, nested arrays, records, environment, operation handle, or result returned by a foreign boundary. Returning an unchecked payload from an otherwise pure constructor simply moves the escape route. When host data crosses the interpreter boundary, either the boundary produces admitted inert data under an explicit contract, or the value remains opaque to pure operations. Calling a user-defined conversion or probing arbitrary foreign properties is itself boundary behavior; it cannot be smuggled into a supposedly pure decoder.

The new representation should also state which observations count. If structural equality is the intended notion, pure code cannot distinguish equal Programs through reference equality or use their identities as WeakMap keys. If reference identity remains observable, canonical sharing and constructor deduplication need to preserve those identities. Case 40 demonstrates why this choice matters even when neither construction mutates existing state.

</representation>
<requirements id="purity-checker-obligations">

## Candidate checks against actual TypeScript

These are proposed checks, not descriptions of a completed checker or established soundness theorem.

- 1. The source checker shall inspect the implementations of owned builders and every locally reachable helper rather than deriving purity from a return annotation.
- 2. When an owned builder contains an assignment, mutation primitive, throw, scheduling operation or unclassified call, the source checker shall reject it from the initial pure-construction grammar.
- 3. When a local helper or module initializer performs an operation forbidden during construction, the source checker shall reject construction paths that execute that operation.
- 4. The Program representation shall exclude executable host functions, native Promises, arbitrary thenables and arbitrary host objects from every recursively contained data position.
- 5. When a Program contains a continuation identifier, the checker shall resolve it to an admitted code definition and validate its environment, argument and result relationship.
- 6. The checker shall establish plain-data and immutable provenance through constructors, parameters, projections, bindings and returns; a TypeScript `readonly` view or structural interface match shall not establish that provenance by itself.
- 7. When a constructor contains a reference to interpreter-managed state, the checker shall admit only the interpreter's symbolic reference representation and shall reject direct host access to the represented storage.
- 8. The checker shall constrain each pure primitive by admitted operand representation and operation semantics, including any possible coercion or callback invocation.
- 9. The checker shall apply the selected identity-observation policy consistently to object comparison, callable comparison, canonical sharing and identity-keyed collections.
- 10. When owned source asserts a type, adds a brand, chooses a filename or writes an annotation claiming purity or interpreter permission, the checker shall retain the same implementation obligations as before that claim.
- 11. The checker shall reject every encountered owned production without a defined admission rule rather than treating the unknown production as pure.
- 12. The executable acceptance suite shall include the pure constructor control, rejection of case 40's writing constructor, and rejection of case 44's executable payload against the actual TypeScript source checker.
- 13. The evidence report shall distinguish TypeScript acceptance, current linter acceptance, proposed checker acceptance, runtime observations and any mathematical model separately.

</requirements>
<evidence-limit>

## Evidence needed before calling this robust

The proposed checks still need an implementation that consumes the actual TypeScript program, resolves symbols and imports, and rejects these sources. Parsing a separate handcrafted JSON plan would validate a different object. A source-to-core translation additionally needs to preserve the source's evaluation order, execution phase, capture and reference behavior. The accepted subset can be small enough to make that work practical; omitted source forms should fail closed.

The minimum convincing next result is an executable TypeScript Program implementation plus source checker, with a positive pure construction, a typed operation-row mismatch rejected by the compiler, and cases 40/44 rejected by the checker for the actual reasons above. Existing current-linter rejections of readonly, assertions, classes and eager Promises are useful constraints to preserve, not fresh evidence that the new checker already covers those routes.

No general claim about all TypeScript purity follows from this notebook. What it establishes is narrower and actionable: the present linter admits two concrete ways for a Program-shaped API to carry unaccounted effects; ordinary TypeScript typing admits four additional adversarial representations; and each route has a distinct admission obligation that can be tested against the eventual implementation.

</evidence-limit>
</purity-attacks>
