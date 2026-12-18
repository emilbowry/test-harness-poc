<postscript id="postscript">

# Postscript — What should the grammar constrain?

[Overview](README.md) · [Generating tests](03-generation.md) · [Submission experiment](experiment/README.md)

In an earlier TypeScript experiment, swapping queue append for prepend passed both the type checker and the full linter. The requests still had the right identities and the program still moved through the permitted phases. The observed order changed from `q0, q1, q2` to `q0, q2, q1`.

The [queue experiment](../../../../../visaris-worktrees/org-platform/linters/linter-ts/linter-docs/PURE-EFFECTS.md#pure-generators) exposed a missing relationship. Enqueuing an item must preserve the existing queue in order and place the new item last. Once that relationship was stated independently, a specialised checker could prove it for three implementations, refute six others and leave one unresolved. Its proof concerned insertion. The behaviour of the whole scheduler remained a separate question.

The [original linter proposal](../../../../../visaris-worktrees/linter-reasoning.md#1-the-core-philosophy-language-independent) sought to restrict the language of implementations until a type left little choice about how to write a program. The requirements experiment asks a related question.

**How far can we restrict the language of specifications so that we can derive correct tests from their construction?**

<observations id="observations">

## Which distinctions matter?

An intensional rule can require that a function use a particular recursive form. An extensional rule can require that the resulting queue contain the old sequence followed by the new item. A linked list and a circular buffer can satisfy the same ordering law.

Even when the law determines a unique answer, it can leave many implementations available. It can also determine only part of the answer. In the [submission experiment](experiment/variables.md#payload-type), the submitted revision determines the decoded text. Two requests carrying identical text may legitimately have different replay keys.

| Mechanism | Example of a question it can answer |
| --- | --- |
| Linter | Does this declaration follow the project's structural conventions? |
| Implementation type | Can an idle queue carry a value reserved for an active request? |
| Unit test | Does this buffer preserve its contents when its write position wraps? |
| Requirement type | Which sequence must result from inserting this request? |
| Conformance test | In what order did the client actually receive the results? |
| Formal proof | Does the insertion operation preserve the ordering law for every queue in its domain? |

The boundary depends on the claim. A unit test can exercise an external contract. A required ordering can also be established by a proof over an implementation. A useful question when writing a common requirement is whether replacing the implementation while preserving every promised observation should change the verdict.

</observations>
<construction id="construction">

## A construction that supplies its own test cases

- Consider a type of strings with two fixed delimiters.

    ```typescript
    type Tagged<T extends string> = `<tag>${T}</tag>`
    ```

Let $C(x)$ wrap any string $x$ with `<tag>` and `</tag>`. Let $D(y)$ check those exact outer delimiters and return the intervening string when they are present. The interior may be empty or contain further delimiters. This example specifies only the outer shape.

$$
\begin{equation}
\begin{aligned}
D(C(x)) &= \operatorname{Some}(x) \\
D(y)=\operatorname{Some}(x) &\implies C(x)=y
\end{aligned}
\end{equation}
$$

The first law says that recognition recovers the input to the constructor. The second says that every recognised value can be reconstructed. Both follow by removing and restoring the fixed prefix and suffix. They give us a constructor, a membership check and a way to generate valid inputs from arbitrary strings.

That still leaves a choice of test domain. An operation accepting only tagged values can be challenged with $C(x)$. A validator required to reject malformed values needs raw strings too. Starting with the valid generator would erase every rejection case. Removing a closing delimiter from `<tag>a</tag>` gives a concrete witness.

</construction>
<decidability id="decidability">

## Where decidability enters

Let $R(i,o)$ be the law for input $i$ and complete observation $o$. For a decidable law, the proposed proof obligation for a generated judge $J$ is

$$
\begin{equation}
\forall i,o.\quad J(i,o)=\operatorname{Pass}\iff R(i,o).
\end{equation}
$$

Once proved, this result applies whenever a target supplies an observation in the stated domain. Establishing that a particular implementation $I$ always conforms requires a further argument that $R(i,I(i))$ holds for every admissible $i$, assuming a total deterministic operation. For an interactive system we must also consider the permitted histories and environmental choices.

Even the simple tagged-string example separates these questions. Imagine a validator that accepts every tagged string. On any other string of length $n$, it accepts exactly when a chosen machine halts within $n$ steps. Every individual check terminates. Since malformed strings can be arbitrarily long, deciding whether this validator accepts only tagged strings would decide whether that machine ever halts. The [linter thesis](../../../../../visaris-worktrees/org-platform/linters/linter-ts/linter-docs/THESIS.md) uses the same argument for equality of total functions.

**A proof of the judge can be reused across implementations.** Each execution supplies evidence about the particular behaviour observed. Missing observations remain [unresolved](03-generation.md#parent-evidence).

</decidability>
<deduplication id="deduplication">

## Can the same reasoning find duplicated implementations?

The linter had a second ambition. Wherever the grammar gives an operation a computable canonical form, we can detect duplication by comparing those forms. Every unnecessary name removed is one fewer distinction a reader has to investigate.

Consider what this achieved for type declarations. In the TypeScript linter itself, commit `3c91d5e` removed 65 separate function type aliases for constructing findings. Two shared families, [one over nodes](../../../../../visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/dedupe/dedupe.types.ts) and [one over facts](../../../../../visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/valid-mapped-pi/valid-mapped-pi.types.ts), carried the differences in the diagnostic and suggested rewrite as type parameters.

The [unique-inhabitant proposal](../../../../../visaris-worktrees/org-platform/linters/linter-ts/TODO) asks how to stop several definitions implementing one function type. Reading the linter's own code suggests an inverse question.

**How many different function types have we given the same implementation?**

In [one rule](../../../../../visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/valid-mapped-pi/valid-mapped-pi.ts), a domain fact has two components and a mapped fact has six. Both carry a source location in the second position. The rule defines a separate predicate for each.

```typescript
const atDomainPath: TDomainPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const atMappedPath: TMappedPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];
```

There were twelve copies across nine files. Even a rule allowing only one definition per declared type would admit all twelve. Each type describes the entire fact. The predicate reads only its path.

The prototype's [`unify-natural-transformations` rule](../../../../../Projects/Dev/OTHER/Linter/lints/type-based/cardinality-iso-type-families.ts) compared conditional type aliases. The later [merge and split notes](../../../../../visaris-worktrees/org-platform/linters/linter-ts/docs/MERGE-SPLIT-THEORY.md#5-why-the-term-level-unification-is-omitted-forced-not-provisional) considered comparing function bodies too. They distinguish moving differing constants into parameters from introducing branches to handle differing control flow. Here even the constants agree.

<predicate-experiment id="predicate-experiment">

### Does currying explain the missed duplicates?

We ran the full linter on temporary copies of its own source, first unchanged, then with deliberate duplicates. The checkout was based on `097870a`. The baseline had one unrelated finding in `style.interfaces.ts`.

| Duplication introduced | Single-stage function | Function returning a predicate |
| --- | --- | --- |
| Copy the implementation under a fresh name, reusing its type | No new finding | No new finding |
| Copy the function type alias under a fresh name | Both declarations flagged | Both declarations flagged |

Currying made no difference. The [current rules](../../../../../visaris-worktrees/org-platform/linters/linter-ts/linter-docs/RULE-CATALOGUE.md#reuse-equivalence-and-totality-approximations) compare type declarations. They never compare these function bodies.

In a separate copy, we replaced all twelve definitions with one curried predicate. Giving it `Pick<TAliasFact, 1>` as the fact type exposed just the source location. All 23 call sites across 17 files typechecked and the linter returned the baseline finding alone. Trying to read component zero of the fact then failed typechecking.

The experiment establishes that one body can serve all these callers. The reason it works is visible in the expression. For each fact type $k$, let $\pi_k(x)$ extract the path from its source location. Every predicate factors through the *same* comparison.

$$
\begin{equation}
f_k(p)(x)=g(p)(\pi_k(x)),\qquad g(p)(s)=(s=p).
\end{equation}
$$

This suggests a limited structural check. Find identical bodies after consistently renaming bound parameters and checking the identities of any free references. For a body that only reads fixed fields, collect the paths it reads. Try typing the body against those fields alone, then recheck every caller. A successful check gives a concrete shared definition to review. The search can miss equivalent programs written differently.

The [factorisation question](../extension-of-requirement-test-framework/05-derivation-and-reconciliation.md#what-a-later-operation-requires-an-earlier-one-to-remember) works in both directions. What must an earlier representation retain for its consumers? How little of that representation does each consumer need? In the grammar, [stable IDs](01-grammar.md#bindings) let us trace each use back to its requirement. Two different IDs alone give us no reason to generate the same operation twice.

</predicate-experiment>
</deduplication>
<behavioural-search id="behavioural-search">

## Looking for the same operation across languages

We can also start with the requirement. Take each independently callable function whose inputs and observations the harness can bind, and run the same generated experiments against it. Functions written in TypeScript, Kotlin and Swift can all become candidates for the same operation without sharing a source representation.

For each candidate, record which required cases the binding could supply, what the harness observed and which laws held. Then **try to separate the candidates**.

| What agreement might conceal | Distinguishing experiment |
| --- | --- |
| One function accepts a narrower domain. | Both recognise `<tag>a</tag>`. Try `<tag></tag>`, whose empty interior the construction permits. A binding that cannot supply it leaves the case open. |
| The judge omits a required relationship. | A constant payload and faithful transmission both pass the [paired equality check](experiment/reconciliation.md#missing-law). Submit a second clean value and check each reception against its own draft. |
| The contract permits several answers. | Two clients can retain or clear the old error after an edit while satisfying the [same availability laws](experiment/reconciliation.md#derivation-or-decision). Observe the error separately if a caller depends on it. |

Passing the same tests gives us candidates for reuse. Even if we prove that two functions satisfy $R$, we can infer equality of a chosen observation from that fact alone only where $R$ determines it. Replacing one function with another also requires the replacement to handle every input and history promised to the callers, including any required rejection cases.

This gives the generator a further source of witnesses. Hold the proposed common input projection fixed and vary what it discards. In [R1](03-generation.md#paired-drafts), moving a space from one end of a draft to the other must leave the received text unchanged and alter the spelling restored after failure. **The transmission law lets us share the clean value. The pair of drafts proves that the clean value alone cannot restore the original.**

</behavioural-search>
<discovery id="discovery">

## What carries over from the linter

For each [variable construction](01-grammar.md#variable-definition), ask how to recognise its values, how to construct witnesses, and which laws justify both operations. Where those constructions compose, we can try to prove the corresponding generation rules once by induction on the specification. A predicate may be easy to check on a given value while giving us little help finding one.

A surviving fault feeds the [same discovery cycle](experiment/reconciliation.md#diagnosis). If the law admits the wrong queue order, inspect the requirement. If the law fixes the order but every generated queue is empty, improve the witnesses. Appending and prepending to an empty queue give the same result. **One queued request and a second, distinguishable request are enough to expose the difference.**

</discovery>
</postscript>
