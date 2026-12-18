# Adding an operation or implementation

[Executable examples](../generated/README.md) · [Specification compiler](compiler/Conformance.fst) · [Binding and staging](engine/run.py) · [Independent verdicts](engine/verifier.py)

## A new specification

The discovery unit is a directory containing `suite.json` below `requirements/`. A suite groups related operations for compilation. Each target binds the operations it actually exposes. All declared operations need a target, and every selected leaf needs an operation clause. The [worker suite](../requirements/requirement-1/Suite.fst) uses the same registry and a [Swift adapter](../requirements/requirement-1/Bindings.swift) for its public operations.

1. Write or refine the requirement in the [numbered tree](../INDEX.md). The parser accepts nested bullets or subdirectories. Numbering, indentation and parent paths must agree. Include the trigger in each conditional leaf. Keep provenance and open decisions outside the block.
2. Select IDs or subtrees in [suite.json](../requirements/requirement-6/phase/suite.json). The compiler creates F* rule values for those leaves and their ancestors. Review the wording hash reported on drift against the laws before updating it. A wording hash links a review to its text. It cannot prove the translation is faithful.
3. Define independent domain and codomain types. Write the operation, clauses, controls, examples and permitted results. [Deliveries](../requirements/requirement-6/phase/Deliveries.fst) demonstrates a bounded domain, optional fields, explicit undefined, independent numerical checks and typed coverage predicates. An import can refer to an existing F* module inside the tree, as [access](../requirements/requirement-4/access/suite.json) does for phase and the configuration pin.
4. Declare the expected operation counts and modules in verification order, ending in `Suite`. Optional proof modules are also checked. The extracted driver evaluates the clauses on admitted outcomes and alternative probes. A probe that violates exactly one clause witnesses the effect of deleting it. Missing witnesses are reported as undecided and prevent platform generation. For `distinguish`, prove that all enabled clauses together imply the specification’s valid result for every input and observation. The compiler connects this proof to `accepts` for the actual operation. The positive witness and uniqueness proof then establish the exact projection.
5. Select the implementation using `CONFIG.pkl` and run `./generate`. Review the emitted [test catalogue](../generated/phase/catalogue.json), [native tests](../generated/phase/node/cases.test.mjs), [call adapter](../generated/phase/node/consumer.mjs) and [typed plan](../generated/phase/plan.json). Run `./generate --check` to verify reproducibility, then commit. Generation reads the approved specification and configuration without invoking the implementation.

The [distance](examples/distance/Suite.fst) and [presence](examples/presence/Suite.fst) examples live outside the product tree. Their local EARS documents are framework fixtures. New business specifications belong in the product tree.

### Choosing the verdict

| Projection | Meaning | Native execution |
| --- | --- | --- |
| `project` | The author enumerates the full permitted set for each stimulus. Positive and negative probes check consistency. Completeness requires independent justification. | Run against the committed set. Any member is valid. |
| `project_exact_with` | A decoder and proof of uniqueness establish a single result for a satisfying stimulus. Extraction checks the supplied result, including its encoding. | Run against the committed exact result without the prover. |
| `project_with` | A decoder evaluates an open predicate on arbitrary observations. Positive controls can be incomplete. | Available to the extracted verifier. Native generation rejects this mode until a closed projection or executable predicate backend is available. |

The corresponding `project_measured*` constructors attach named typed predicates over inputs and input/result pairs. Input groups may overlap. A transition is counted on a passing observation with that result. This measures a supplied call. A process restart, side effect or sequence needs an observation boundary that exposes the history.

## An additional implementation

Add a new named binding to the operation's [CONFIG.pkl](../requirements/requirement-6/phase/CONFIG.pkl). For an existing runtime, public API shape and supported value types, that is the only source change. Run `./generate` to materialise the additional tests. Changing just the implementation revision requires only execution. The [cross-language example](examples/distance/CONFIG.pkl) includes these options.

- **Built JavaScript.** Set `source` and `artifacts`, then bind a file and export path. A global identifies an IIFE. ESM, CommonJS, dynamic imports, named functions, methods and promises run in Node. A target can supply a digest of its staged files.
- **Package source.** Set the repository, full revision or `HEAD`, packages in build order and optional project dependencies. Bind the published module and export. The runner snapshots clean Git blobs, stages local module links and invokes the selected package compiler when needed. `--check-declarations` additionally compiles a TypeScript caller for typed packages. Production type definitions never determine the result.
- **Host engines.** Set `runtime` to `javascriptcore` or `quickjs-ng` on a JavaScript package. The same Node test runner sends stimuli to a neutral ES2022 bundle in the selected host. These bindings support synchronous named exports with ordinary unproxied data. The generated bundle is a consumer of the exported function. It does not exercise the app's bridge or its production bundle.
- **Swift.** Set `backend = "swift"`, a local SwiftPM package, module, export and argument order. The generic backend handles integers, strings, booleans, arrays and positional arguments drawn from required record fields. A different ABI or richer codec requires a reusable adapter. The two worker bindings still use a dedicated SwiftPM and TCA staging path.
- **Other languages.** A `process` binding can invoke a program that reads a JSON array of `{id,operation,input}` records and writes one `{id,actual}` for each. This permits a new implementation without a native test generator for that language.

An ordered `arguments` list must consume every required record field exactly once. Without it the JavaScript function receives the value directly. The `observe` path can project the public result. Constant `addFields` can extend a required child record with disjoint transport fields. Binding changes are reviewed independently of the law. The wire type reserves `$` for explicit tags such as `{"$":"undefined"}`. Omitted fields and null remain distinct. Integers must be in the safe JavaScript range.

## Verification and trust

The committed manifest fingerprints source inputs and the complete generated file set. Regeneration in scratch detects edited outputs even if someone updates their checksums. Local hashes do not confer write protection. Keep the reviewed specification checkout, test runner and reference receipt under independent control. Run arbitrary candidate code in an appropriately isolated environment. The local runner assumes trusted package execution.

Each receipt records implementation identities separately from the specification, binding and native test hashes. A frozen comparison requires the same verifier, wording, laws, stimuli and outcomes, preserves the reference targets, and reports new targets separately. An explicitly filtered target run is partial and cannot become a frozen reference for all targets. Specify a suite when comparing a subset of a broader receipt.

`--mutate` rechecks the baseline against F* and compares it with the committed plan first. The [F* parser](engine/spec_mutations.ml) and [JavaScript/TypeScript syntax walker](engine/mutations.cjs) discover eligible edits at selected definitions or exports. Each trial changes one site in scratch. Production trials reuse the fixed observer and independent verifier. An isolated replay also runs the clean target with the same process reset. Unbuildable edits, unexecuted sites, unresolved proofs, duplicates, survivors, proven equivalences and scoped [conditional reviews](../requirements/requirement-6/policy/reviews.json) remain distinct.

A failed proof earns no detection credit. An optional `probeModule` exposes the predicates before certification. Its clean projection must match all certified inputs, controls and decisions. When a mutant cannot prove uniqueness, this module can still exhibit a changed verdict for a fixed observation. It cannot supply a production oracle. The mutation frontends exercise F* vocabulary, laws and witnesses, TypeScript and JavaScript on the registered hosts, and [SwiftSyntax](engine/swift.py) edits in a disposable SwiftPM build. For an adapter, declare each production file and export alongside the list of bound `operations` it exercises. This records the scope separately from the result of each trial. Unmapped operations and absent layers remain gaps. Only new violations of previously passing cases earn production detection credit. A diagnostic journal in project scratch contains pre-review trial results while the campaign runs. Only the completed receipt includes the scope and final fingerprint checks.

An observed mismatch, empty discovery query or incomplete verification exits unsuccessfully. A failed adequacy check returns status 3. A completed run with behavioural mismatches can still produce a receipt. An incomplete run cannot. Filtered native runs never replace complete receipts.

## Framework checks

```sh
nix develop .#proof -c env PYTHONPATH=framework python3 -B -m unittest discover -s framework/tests
nix develop .#runtime -c env PYTHONPATH=framework python3 -B -m unittest discover -s scripts
./generate --check
./checkpoint --suite distance --suite presence
```
