<linter-proof-companion>

# Checked mathematical companion

Historical mathematical notes. These proofs do not validate the TypeScript implementation and are not counted as evidence for the current effect representation. The active work in [PURE-EFFECTS.md](PURE-EFFECTS.md) checks concrete source, compiler behaviour, extraction, and runtime correspondence. Further proof work needs an explicit connection to that implementation and must resolve a measured robustness obligation.

The [Lean notebook](proofs/LinterProofs.lean) proves a small mathematical foundation for the linter programme. The checked objects are total Lean functions, finite indices, and natural numbers. The file does **not** prove that TypeScript, the current linter, its accepted programs, or the wallpaper prototype implement this model correctly. Its purpose is to make the thesis's claims precise enough to refine without silently changing their meaning.

The notebook was checked on `2026-10-23` with `Lean 4.30.0`, using only the bundled `Std` library. It contains no unfinished proofs, custom axioms, or native decision procedures. The exact compiler output, source hash, and command are in [verification.txt](proofs/verification.txt).

<reproduction id="proof-reproduction">

## Reproduce the check

The proof folder has its own [flake.nix](proofs/flake.nix), [flake.lock](proofs/flake.lock), and [.envrc](proofs/.envrc). The lock reuses the current `org-platform` nixpkgs revision, `8c3cede7ddc26bd659d2d383b5610efbd2c7a16e`. Lean is supplied through Nix; no global package, Elan toolchain download, or Mathlib installation is needed. `PROJECT_LOCAL_HOME` and `ELAN_HOME` are scoped to this proof folder when the shell is entered there.

- Run from the proof folder:

    ```sh
    cd /Users/emilbowry/visaris-worktrees/org-platform/linters/linter-ts/linter-docs/proofs
    nix develop path:. --command lean --version
    nix develop path:. --command lean LinterProofs.lean
    ```

The `path:.` spelling includes this new directory before it is tracked by Git. A successful process exit and the final axiom reports are the check result. The ordinary TypeScript `check`, `build`, and `lint` entry points do not validate Lean.

</reproduction>
<theorem-map id="proof-theorem-map">

## What is proved

All names below are in namespace `LinterThesis` in [LinterProofs.lean](proofs/LinterProofs.lean).

| Claim | Checked declarations | Meaning for the linter |
| --- | --- | --- |
| Dependent-function equality is pointwise equality | `dependent_extensionality` | A semantic equality criterion for records and total functions; it is not automatically an algorithm for deciding equality. |
| Singleton fibres give at most one dependent function | `singleton_fibres_unique` | If each input permits at most one output, two implementations cannot disagree extensionally. |
| Exactly one also needs existence | `singleton_fibres_exactly_one` | A supplied total witness turns at-most-one into exactly-one. |
| The converse holds with a supplied inhabitant and decidable key equality | `replaceAt_self`, `unique_product_singleton_fibres`, `inhabited_product_unique_iff` | If a fibre allowed two outputs, replacing that coordinate would construct two distinct total functions. |
| A dependent product over Boolean keys decomposes into its two fibres | `bool_product_join_split`, `bool_product_split_join` | The mapped-record interpretation is an ordinary dependent product, including when its family is constant. |
| Pure total functions with the same finite type need not be equal | `same_type_distinct_inhabitants`, `identity_involution`, `negation_involution` | Identity and negation inhabit the same Boolean arrow; both are invertible. Domain/codomain cardinality and invertibility do not force uniqueness. |
| There are exactly four Boolean functions | `all_bool_functions`, `bool_function_decode_encode`, `bool_function_encode_decode` | An explicit bijection with `Fin 4` establishes this finite cardinality, rather than merely listing examples. |
| A graph-refined function type has at most one inhabitant | `graph_refinement_unique` | Encoding the required output at each input really can make the implementation inevitable, once the graph is known. |
| Equal normal forms imply equal meanings under semantic preservation | `canonical_equality_sound` | A normalizer can justify reuse only with this explicit correctness premise. |
| The converse needs completeness | `complete_normalizer_iff`, `preservation_does_not_imply_completeness` | A sound checker can miss equivalent programs; the notebook supplies a concrete counterexample. |
| Decimal long division uses bounded exact intermediate values | `carry_digit_bound`, `digit_division_reconstructs` | A carry in `Fin 3` and digit in `Fin 10` determine a valid quotient digit and next carry. |
| Recursive long division is correct for every finite digit list | `long_division_correct` | Structural recursion and induction give a terminating, universally verified computation without banning recursion. |
| The wallpaper layout conserves its input | `layout_preserves_input`, `wall_layout_conserves` | The active prototype's quotient/remainder equations are consistent with a total natural-number model. |

The file currently proves a two-key dependent-product decomposition and an exact four-element function-space cardinality. It does not include a general finite-product cardinality library or a proof for arbitrary finite alphabets.

</theorem-map>
<uniqueness id="proof-uniqueness">

## The precise unique-inhabitant claim

For a key type $K$ and family $V$, the mathematical record/function space is $\prod_{k:K} V(k)$. The finite/infinite distinction concerns the key domain. A function is not necessarily an infinite dependent product: a Boolean function is a finite one. The uniqueness proofs work for either kind of domain.

With an actual total inhabitant and decidable equality on keys, the central result is:

$$
\begin{equation}
\operatorname{Subsingleton}\!\left(\prod_{k:K}V(k)\right)
\quad\Longleftrightarrow\quad
\forall k:K,\ \operatorname{Subsingleton}(V(k)).
\end{equation}
$$

`Subsingleton` means at most one inhabitant, allowing none. The total inhabitant assumption matters: if one fibre is empty, there are no total functions even when another fibre contains several values. Decidable key equality is the constructive premise needed by this proof's coordinate replacement operation. This is ordinary decidability of equality on keys, not decidability of arbitrary program equivalence.

A constant family is a legitimate dependent family. Requiring the mapped key to occur in the value expression is an additional grammar policy, not a consequence of the definition of dependent product. Conversely, an occurrence alone does not establish semantic dependence or singleton fibres. The current [`valid-mapped-pi` implementation](../src/lints/rules/valid-mapped-pi/valid-mapped-pi.ts) checks key occurrences and their resolved parameter status; these model the intended syntactic discipline, not the theorem's entire premise.

The counterexample $\mathrm{Bool}\to\mathrm{Bool}$ prevents a particularly tempting inference: equal endpoint cardinalities do not imply one implementation. The current [`valid-fn-type` finding vocabulary](../src/lints/rules/valid-fn-type/valid-fn-type.types.ts) includes a check against a finite codomain exceeding the domain cardinality. Even ideal exact endpoint counts would be insufficient to establish the unique-inhabitant claim; identity and negation are distinct bijections between those same endpoints.

The graph-refinement theorem shows the positive version. Given a total specification function $s:A\to B$, the function type $\prod_{a:A}\{b:B\mid b=s(a)\}$ is a subsingleton. This proves uniqueness relative to the specified graph. It does not synthesize the intended graph from prose or establish that the graph expresses the user's requirements. For mathematical total functions, extensional uniqueness also does not imply that there is only one source expression or the cheapest implementation.

Reifying a Swift function as one nominal declaration with `callAsFunction`, as discussed in the [Swift manifesto](../../../../SWIFT-LINT.prototype.md), chooses an owner for an implementation. It does not prove that its behavioral specification has only one inhabitant: stored dependencies can vary, another body could inhabit the same behavioral contract, and multiple source expressions may compute the same function. Declaration ownership and semantic uniqueness are distinct claims.

</uniqueness>
<canonicalisation id="proof-canonicalisation">

## Canonicalisation has two separate proof obligations

`canonical_equality_sound` assumes a program meaning function, a normal-form meaning function, and a proof that normalization preserves meaning. From equality of normal forms it derives equality of program meanings. If observable effects matter, the meaning type needs to include those effects; output equality alone cannot justify an effectful rewrite.

`complete_normalizer_iff` adds a separate premise that any two programs with the same meaning normalize identically. Only then does normal-form comparison decide the chosen semantic equivalence, assuming equality of normal forms is decidable. The counterexample uses identity normalization on Boolean syntax with constant semantics: every program has the same meaning, normalization preserves it, but distinct syntax remains distinct.

Neither lemma proves the real linter's normalizer is semantics preserving or complete. They identify the obligations a future implementation proof would need. They also do not establish globally minimal complexity. A selected normal form can be deterministic without being shortest or cheapest; minimum cost needs a defined cost model, a candidate language, and its own proof.

</canonicalisation>
<numeric-model id="proof-numeric-model">

## Numeric precision and permitted recursion

The active [wallpaper prototype](../../../../typed-wallpaper-group.ts) uses decimal digits and a bounded carry to avoid tuple expansion proportional to the numerical value. The Lean model makes the local bound explicit: if $c<3$ and $d<10$, then $10c+d<30$. Division by three yields a quotient below ten and a remainder below three, with exact reconstruction of the input.

The recursive `divideDigitsByThree` consumes one list element per call. Lean accepts it through structural termination checking. The inductive theorem states that, for every finite digit list and valid initial carry, the quotient and remainder reconstruct the decimal value. This is a precise example of decidable termination checking for a useful admitted recursive form. It does not make equivalence of all total recursive functions decidable, nor claim that every terminating program can be admitted by that check.

The layout model reproduces the active prototype's separate zero-quotient case and three remainder cases. `wall_layout_conserves` proves that the three nonnegative row sizes sum to the input for every natural number. This is one invariant of those equations, not a proof that those equations express the intended visual layout or achieve an optimization objective.

The proof uses unbounded mathematical natural numbers and a validated finite digit alphabet. The TypeScript decimal-string interface accepts the wider type `string`; any agreement claim first needs a precise accepted-string grammar and proof of complete consumption. The number-literal interface additionally needs a representation contract for JavaScript numbers, including safe integers, widening, and conversion back from decimal text. The current proof supplies neither that translation nor runtime conformance. In particular, the names `WallLayoutDecimal` and `TWallLayout` do not connect the existing TypeScript definitions to Lean merely by referring to the same arithmetic idea.

</numeric-model>
<local-effects id="proof-local-effects">

## A checked local effect calculus

The separate [EffectGrammar.lean](proofs/EffectGrammar.lean) supports the candidate [local effect grammar](EFFECT-GRAMMAR.md). Its namespace is `LocalEffects`. It checks sixteen theorems under the same scoped Lean environment; [effect-verification.txt](proofs/effect-verification.txt) records the source hash, compiler version, command, and every axiom report.

The calculus has scalar computations and suspended scalar computations, with read/write/raise events, ordered sequencing, Boolean branches, defer, and run. `effect_soundness` proves immediate trace coverage and safety of the latent bound of a returned suspension together, by induction on an independent execution derivation. The latent invariant is needed to prove that running the actual returned suspension respects the summary. `empty_effects_empty_trace` excludes events given both an execution and an empty bound; it does not prove that execution terminates.

`sequence_associativity` preserves exact traces and normal or abrupt outcomes. `reordered_terms_same_effects` and `reordered_terms_distinct_traces` show why set equality is insufficient for reordering. `echo_does_not_erase_write`, `run_deferred_write`, and `raise_short_circuits` establish small positive and negative controls for the intended grammar. The remaining declarations support these proofs and the creation/execution distinction.

Read/write primitives emit events and carry their scalar results in the syntax. They do not implement a mutable store. The proof excludes resource identity, aliasing, captured environments, handlers, recursion, native scheduling, and TypeScript elaboration. It therefore proves the stated finite core's judgment, not the full proposed grammar. Its axiom reports contain only Lean's standard `propext` and `Quot.sound`, with no unfinished proofs, custom axioms, or native decision procedure.

- Run the additional notebook from the proof folder:

    ```sh
    nix develop path:. --command lean EffectGrammar.lean
    ```

</local-effects>
<trust-boundary id="proof-trust-boundary">

## Trust boundary and remaining work

Every theorem has an explicit `#print axioms` report. The checked proof terms use at most Lean's standard `Quot.sound`, `propext`, and `Classical.choice`; the exact dependencies vary by theorem and are retained in [verification.txt](proofs/verification.txt). No application-specific axioms are introduced. The two explicit Boolean encoding bijection proofs currently include `Classical.choice` through their generated proof dependencies; this is visible rather than presented as an axiom-free constructive development. `canonical_equality_sound` and several elementary counterexamples have no axiom dependencies. Lean's kernel, the imported standard library, and the Nix-supplied compiler remain trusted infrastructure.

The principal missing bridge is an interpretation of the accepted TypeScript fragment into this model, followed by a proof or independently checked translation that acceptance and rewrites preserve that interpretation. That bridge needs explicit decisions about property access, runtime values, mutation, exceptions, divergence, imported code, and effect traces. It also needs correspondence between the real AST/type-checker queries and the mathematical judgments. No such bridge is claimed here.

The notebook therefore supports refinement of the linter's intended mathematics today. It provides checked positive results, exact counterexamples to stronger claims, and explicit assumptions. A future change can strengthen a premise or a theorem without treating comments, rule names, or a clean lint run as an implicit proof of the whole programme.

</trust-boundary>
</linter-proof-companion>
