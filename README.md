# Requirements as types, types as requirements

One submission form, three versions of its requirements. The first two are the [short Markdown example](../forge/docs/analysis/requirements-grammar-and-algebra/submission.md) and the [trial](../forge/docs/analysis/requirements-grammar-and-algebra/experiment/requirements.md) from the [grammar and algebra draft](../forge/docs/analysis/requirements-grammar-and-algebra/README.md). The earlier [XML experiment](#xml-experiment) remains runnable as a comparison.

## Run the three applications

[React](targets/react/main.tsx), [Android Compose](targets/android/src/main/java/pocket/MainActivity.kt) and [SwiftUI](targets/swift/Pocket/PocketApp.swift) each implement the form, text rules, interaction state and HTTP client independently. They send requests to a loopback service. The [native run](engine/native/README.md) uses the tagged trial.

```sh
nix run . -- test       # Build all three apps, run on four routes and check the observations in F*
nix run . -- demo       # Launch both mobile clients and serve the React app on http://127.0.0.1:18761
nix run . -- build      # Compile the clients and the three direct invocation bridges
nix run . -- replay     # Check the saved observations again without launching clients
```

The [F* executable](engine/app/Pocket.fst) reads the source requirements, derives a typed plan, runs the clients and judges observations. [Receipts](engine/app/Receipts.fst) uses the existing [test-engine verdict logic](../side-projects/test-engine/src/core/Verdict.fst). The native-language bindings live under [targets](targets).

The full run targets this Apple Silicon workstation. It uses the [project Nix shell](flake.nix), an existing Nix Android SDK and offline Maven repository, Xcode with iOS 26.4, and Chrome. See [environment and overrides](engine/native/README.md#environment). The [recorded results](evidence/README.md) include the input cases, HTTP receptions, sampled presentations and F* verification output.

## Tagged Markdown

Run both model experiments or just the Markdown checks. These commands do not start applications.

```sh
nix run . -- check
nix run . -- check-tagged
```

To inspect the paths through either document, use the resolver directly. These commands read the draft in place. Each run selects one set of declarations.

```sh
draft=../forge/docs/analysis/requirements-grammar-and-algebra
nix run . -- tagged "$draft/submission.md"
nix run . -- trial "$draft/experiment/requirements.md"
```

### What changes between readings?

| | Small example | Trial |
| --- | --- | --- |
| Clauses and distinct variable names resolved | 8 and 15 | 35 and 63 |
| Clauses with a model interpretation | 8 | 10 |
| Interval determining a repeated press | Awaiting the reply | From the permitted press to publication |
| Required content of the first request | Open | The trimmed spelling of the captured revision |
| Delivery count | Open | One on reliable delivery, zero on refusal |

The base elaborator preserves the other 25 trial clauses as **deferred**. The [live profile](engine/native/LivePlan.fst) binds 14 of those names to additional checks written specifically for this trial. The recorded verdict covers the sampled histories. The experiment exercises a subset of the [hand-derived cases](../forge/docs/analysis/requirements-grammar-and-algebra/experiment/tests.md). Resolving the document alone establishes no coverage of those cases.

### What a reference buys us

In `classify`, the first variable names the form and the second names `gate`. The value counted by `gate` comes from the sibling `clean`. Both use the edit introduced by `decide`. Following a different edge, the edit's admissible text comes from the later top-level requirement `draft-text`. This keeps the empty draft in the domain.

```text
decide   → edit → draft-text → alphabet
    ├── classify → gate → clean → strip(raw of this edit)
    └── clean → strip(raw of this edit)

standalone → sanitiser → draft-text → alphabet
           → strip(argument of this call)

dispatch → payload → send-clean → clean → strip(revision captured by dispatch)
```

The last path exists only in the trial. Reusing `strip` brings the transformation into scope. Each use still needs its own argument. The spelling currently visible in an editor cannot establish the spelling captured by an earlier submission.

A requirement has its stable ID. A variable has a separate stable name. The reader identifies the occurrence by the requirement and numbered slot for diagnostics, and carries the role, enclosing IDs and argument sources into F*. Printed indices are checked then discarded. Runtime observations still need actual instance and event identities.

### Where the work happens

| Module | Responsibility |
| --- | --- |
| [Grammar](engine/grammar-checker/Ears.fst) | Read standalone structural tags and numbered sentences in Markdown, check nesting, the five forms and the slot count. |
| [Vocabulary](engine/variables/Vocabulary.fst) | Give the two documents controlled phrases, roles, required arguments, bindings and exported dependencies. |
| [Resolution](engine/resolver/TaggedReader.fst) | Index names first, then check roles, complete readings, unambiguous bindings and reference paths. Serialise only data to temporary F* modules. |
| [Typed terms](engine/domain/Tagged.fst) and [interpretation](engine/requirement-to-type/Elaborate.fst) | Keep the resolved context with each law. Separate defining a clean value from observing a standalone return. |
| [Reverse reading](engine/type-to-requirement/Readback.fst) | Reconstruct supported semantic clauses and retain the original scope. An unsupported interpretation has no reverse justification. |
| [Evidence](engine/variables/Submission.fst) | Judge evidence for matched edits, invocations, intervals, presses, revisions and receptions. Unknown evidence remains unresolved. |
| [Witnesses](engine/test-generation/Contrast.fst) | Derive eligibility from connected clauses, construct pairs within and across output classes, and enumerate a bounded family of activation orders. |

The reader supports one numbered sentence per requirement, on one line. It recognises the reviewed phrases in the vocabulary. An alternative wording needs review. The vocabulary was transcribed by hand. The reader and resolver are F* modules. The supplied histories assume independently established triggers, attribution and observation boundaries. The timing and paired-input searches are specific to this experiment.

### What the checks distinguish

- [Reader](checks/Regression.fst). All 240 sibling permutations of the short document, with renumbering and reordered tag attributes, produce identical F* input. Moving `repeat` outside its interval fails resolution.
- [Decisions](checks/TaggedChecks.fst). The two documents give the same seven eligibility results. Counting raw scalars changes the answers for spaces alone and for a padded five-letter spelling.
- [C1](../forge/docs/analysis/requirements-grammar-and-algebra/experiment/README.md#intervals). The trial generates 15 admissible schedules and blocks 12 second presses. The three alternative interval rules disagree in 6, 4 and 4 schedules. These are finite model comparisons.
- [R1](../forge/docs/analysis/requirements-grammar-and-algebra/experiment/reconciliation.md#contrast). The short document supplies no payload comparison. With the trial's additional laws, the generator varies padding and the clean value. F* proves that every constant field fails at least one exact check for two revisions with different required spellings.
- [Dispatch and payload](engine/variables/Submission.fst). No reliable reception fails the count and leaves no payload to inspect. Two correct receptions fail the count and pass both field checks. One malformed reception gives the opposite result. An unavailable receiver log leaves the count unresolved.

## XML experiment


Can a requirement about a form use a type declared in a different subtree, generate useful experiments and still tell us which declarations justify each check?

The [XML submission example](requirements/submission.xml) takes a draft such as `" a "`. A successful submission should put `"a"` on the wire. A retryable failure should leave `" a "` in the editor. A single spelling distinguishes two mistakes that a round trip on clean text would miss.

The XML example ends at a checked F* plan and judges for supplied observations. The [cross-platform experiment](POC.md) describes the design. The live clients use the tagged Markdown trial above.

### Run the XML example

From this directory, with Nix available, run

```sh
nix run . -- check-xml requirements/submission.xml
nix run . -- xml requirements/submission.xml
```

The first command validates the XML, resolves references, materialises the input data in a temporary F* module and verifies the XML modules. The default example also runs the XML regression checks. Pass another XML path to `check-xml` to check a document in the same vocabulary. The second command prints the typed F* data, including each resolved path. No test source is emitted for any client.

The first Nix build can take several minutes. The flake uses the same [compiler recipe](../side-projects/test-engine/proof-toolchain.nix) as the test engine, including its Apple Silicon fix for the integer proof.

### How the XML example resolves a type

Look at requirement 3 in the [XML](requirements/submission.xml).

```xml
<requirement id="recover" index="3.">
  <condition id="retryable" kind="RetryableFailure">submission fails with a retryable error</condition>
  <object id="failed-form" ref="form"/>
  <action id="retain-on-failure" ref="retain-draft"/>
</requirement>
```

The tree locates the clause and its enclosing scope. A separate walk follows the referenced definitions.

```text
recover       If submission fails with a retryable error
  failed-form ──ref──▶ form                 object declared in requirement 1
                         │ type
                         ▼
                      entry-format          requirement 5.1.1, length 1–5
                         │ input
                         ▼
                      clean-format          requirement 5.1, trim U+0020
                         │ input
                         ▼
                      raw-format            requirement 5, Unicode scalar sequence
```

The condition on `recover` remains its own. Referring to `form` does not import the edit event of requirement 1. Renumbering any of these requirements leaves the references intact. Moving a requirement under a different parent changes its scope, which still warrants review.

The [archived standard](../archive/requirement-standards.md) supplies the basic sentence, four modifiers, nesting and dotted indices. The following identity conventions are proposed additions for this experiment.

| XML field | Meaning |
| --- | --- |
| `id` | Stable identity of the root, each requirement and each object, action, event, state, condition and feature occurrence. Keep it through reordering. Give a new occurrence its own ID. |
| `index` | Unique printed position such as `5.1.1.`. Sibling numbers increase and a child's prefix agrees with its parent. |
| `ref` | Reuse a part of the same grammatical kind. Resolve through any intermediate uses and retain the entire chain. |
| `type` | An object's reference to the requirement defining its entry type. |
| `input` | A type construction's reference to the requirement that supplies its input. |
| `kind` | The operation or modifier in the controlled vocabulary. Several parts can have the same kind and different IDs. |

A single `<requirements>` root is the ID namespace in this version. References may point forwards, backwards or across branches. IDs use letters, digits, dots, hyphens and underscores with a letter or underscore first. Changes to IDs across revisions cannot be inferred from one snapshot. Cross-file imports and version resolution are outside this trial.

The basic form is `The <object> shall <action>`. An optional `event`, `state`, `condition` or `feature` supplies When, While, If or Where. Each of the three unconditional shape requirements has an object and action of its own. The executable subset recognises one chain of shape constructors and four behavioural laws. Labels render the prose. The structured fields determine the interpretation, so a human still needs to check that the two readings agree.

### XML modules

| Directory | Responsibility |
| --- | --- |
| [grammar-checker](engine/grammar-checker/grammar.rng) | Validate the structure, local vocabulary and required IDs with RELAX NG. |
| [resolver](engine/resolver/XmlReader.fst) | Index the document before resolving uses, check numbering and reference kinds, follow type dependencies and preserve the source paths. |
| [domain](engine/domain/Domain.fst) | Define scalar text, the entry type, source identities, typed clauses and the laws. |
| [requirement-to-type](engine/requirement-to-type/Interpret.fst) | Interpret a supported modifier and action in the resolved domain. Unsupported combinations yield a gap. |
| [type-to-requirement](engine/type-to-requirement/Recover.fst) | Recover the semantic clause demanded by a typed contract, including which type and source occurrences it concerns. |
| [test-generation](engine/test-generation/Generate.fst) | Derive boundary inputs and retain a proof of applicability for each generated experiment. |
| [runner](engine/runner/Plan.fst) | Group cases by contract and decline a plan with an unresolved clause or empty batch. This is the pure planning stage. |
| [judge](engine/judge/Judge.fst) | Select an observation type by law and compare actual evidence with the independent expectation. |

The F* XML reader calls `xmllint` for Relax NG validation and canonicalisation. Its data codec carries checked identifiers, finite vocabulary values and the numeric bound. Execution order, expected results and verdicts stay outside that codec.

### What the XML checks establish

[Checks.fst](checks/Checks.fst) proves that every successfully interpreted clause can be recovered and every contract in the small typed vocabulary can be reinterpreted after recovery. The inverse recovers semantic fields and provenance. It leaves English phrasing and printed numbering to the document. These proofs start at the typed input, so the XML reader and the choice of meaning still need independent scrutiny.

For every valid input changed by trimming, the two judges reject sending the raw draft and restoring the trimmed spelling respectively. The remaining checks use hypothetical observations. They include a missing observation, a duplicate request and two length boundaries that distinguish scalar counting from other units.

[Regression.fst](checks/Regression.fst) moves and renumbers the definition subtree, changes the maximum in one place and checks propagation to all five consumers. It also exercises chained references and rejects malformed examples. These checks address the reader separately from the proofs.

For the design background see [composing evidence](../forge/docs/analysis/extension-of-requirement-test-framework/03-interaction-graphs.md#composing-evidence) and [deriving requirements, specifications and tests](../forge/docs/analysis/extension-of-requirement-test-framework/05-derivation-and-reconciliation.md).
