<reading-coverage-backwards id="reading-coverage-backwards">

# 2. Reading coverage backwards

[Previous — Reusable unit tests](01-reusable-unit-tests.md) · [Overview](README.md) · [Next — When are four tests enough?](03-complete-test-classes.md)

Take two functions. Every line has a unit test. Every corresponding test reduces to the same construction after deduplication. Are the functions the same?

```text
F(x)                         G(x)
  a = increment(x)             a = increment(x)
  b = double(x)                b = double(x)
  return subtract(a, b)        return subtract(b, a)
```

All three primitives could be exhaustively tested. At $x=1$ both functions even supply the same arguments to subtraction and return zero. At $x=2$ one returns $-1$ and the other $1$.

**The missing information is the binding of each argument.** If the tests retained it, the final applications would already look different. The result is also a recipe for a distinguishing witness. Pick an input for which the two intermediate values differ.

For pure total operations we can make a stronger argument. Suppose the tests uniquely determine each primitive's relevant behaviour within its permitted class. If two compositions use the same inputs, constants, projections and ordered argument bindings, induction over their common expression tree gives equal results. With effects we must account for the order and identity of the interactions as well. A list of covered lines has forgotten most of that evidence.

<substitution id="substitution">

## What do we need to share an operation?

The [earlier linter investigation](../postscript.md#deduplication) found 65 function type aliases that collapsed into two parameterised families. It also found twelve copies of a path predicate across nine files. The declared types differed, but each predicate consulted the path in the same position. An isolated [replacement with a single curried predicate](../postscript.md#predicate-experiment) typechecked at all 23 call sites.

A rule allowing one implementation per declared type could still admit all twelve definitions. The operation itself suggests the common type. Given projections $p:A\to D$ and $q:B\to D$, look for one operation $h$ satisfying

$$
\begin{equation}
f=h\circ p,\qquad g=h\circ q.
\end{equation}
$$

Hold the proposed projection fixed and vary the discarded fields. A difference in a required result refutes the proposed factorisation. For [two drafts with the same cleaned spelling](../03-generation.md#paired-drafts), the receiver can share the clean value. The editor needs the original spelling to recover after failure.

Another route is to invoke every compatible operation against the same property collection. For each application record whether it was applicable, whether evidence was available and how the result compared. Two implementations with identical outcomes are candidates for a closer comparison. Searching for a disagreement between them requires no oracle. Deciding which one to correct requires an independent law.

Substitution is directional. For a total operation, let $D_c$ be the inputs promised to a caller and $O_c(x)$ its permitted observations. A replacement with verified contract $(D_g,O_g)$ is sufficient for that caller when

$$
\begin{equation}
D_c\subseteq D_g\quad\land\quad
\forall x\in D_c.\ \varnothing\ne O_g(x)\subseteq O_c(x).
\end{equation}
$$

A trimmer can replace identity at a call site where all inputs are clean and only the returned spelling matters. Identity cannot replace the trimmer for arbitrary raw drafts. Include promised rejection cases, effects and timing whenever callers depend on them. A name alone supplies no evidence for a distinction. A shared set of passing examples alone supplies no proof of substitutability.

</substitution>
<relations id="relations">

## Keep three relationships

For each concrete test application $t$, retain its source law, binding, witness, expected observation, environment and target revision. Derive three views.

| View | Question |
| --- | --- |
| $N(t)$ | Which reusable construction did this application instantiate? |
| $C(t,\ell)$ | Did the execution reach production location $\ell$? |
| $K(t,m)$ | Did a previously passing check detect the behavioural change caused by mutation $m$? |

For each location collect the constructions sensitive to at least one mutation there.

$$
\begin{equation}
S(\ell)=\{N(t)\mid\exists m.\ \mathrm{location}(m)=\ell\land K(t,m)\}.
\end{equation}
$$

Use the set to locate similarities. Return to the individual rows to check that witnesses, projections and mutation operators correspond. Normalising every check to `Equal` would manufacture a great many matches. An invalid build or a missing capture cannot establish sensitivity to a behavioural change.

Two locations with the same coverage may respond to different witnesses. A sequence of matching responses followed by a divergence suggests **where to split a computation**. An empty response could mean a weak assertion, an equivalent mutation or a missing case.

</relations>
<converse id="converse">

## An experiment on the linter itself

In [`unify.ts`](../../../../../../visaris-worktrees/org-platform/linters/linter-ts/src/lints/rules/unify/unify.ts#L399), two functions examine declarations of arrows between types. If one arrow goes from $A$ to $B$, a converse arrow goes from $B$ to $A$. Both functions first find relevant pairs.

```text
Construct a predicate for the current file
  → select facts from that file
  → select canonical facts
  → construct a converse lookup over all local facts
  → select canonical facts with a local converse
      ├─ A   mismatchedConverseArm     unequal finite cardinalities
      └─ B   undecidableConverseArm    non-enumerable endpoints
```

We selected the functions by reading the source. Using the compiled linter in the environment of checkout `097870a`, we supplied synthetic facts after type collection. We instrumented the file, pairing and final classification filters in each arm. Every example reached all six filter applications. Reaching a filter call says nothing about how many elements reached its callback.

We then omitted each instrumented filter individually in memory. Each cell records the arms whose reported findings changed. The canonical filter stayed in place.

| Synthetic input | Omit file filter | Omit pairing filter | Omit final classification |
| --- | :---: | :---: | :---: |
| Both pairs belong to another file | A and B | — | — |
| Two unrelated one-way arrows | — | A and B | — |
| Local converse pair of unequal finite sizes | — | — | B |
| Local converse pair with a non-enumerable endpoint | — | — | A |

The third row is easy to read backwards. A already reports the mismatch. Removing B's final filter causes B to report that same pair spuriously. The last row reverses the roles. Coverage alone never separated the two responsibilities.

For a second check we computed the common five steps once in memory and supplied the result to both arms. Five endpoint labels, with four finite sizes $(2,3,2,2)$ and one non-enumerable endpoint, gave $5\times5\times2=50$ choices of source, destination and file. We compared the complete returned findings before and after factoring for all $50^2=2{,}500$ ordered pairs of arrows and the four examples above. **Every comparison agreed.**

This establishes agreement on the supplied facts. The experiment started from a known similarity, used synthetic inputs and left the source unchanged. Discovering that similarity automatically and verifying the rewrite remain separate tasks.

</converse>
<rewrite id="rewrite">

## A reusable proof for the transformation

Let $P$ be the common computation. If $P$, $A$ and $B$ are pure and total and only their resulting values are observable, then

```text
(A(P(x)), B(P(x)))  ≡  let p = P(x) in (A(p), B(p))
```

Both occurrences evaluate to the same value, and each consumer receives that value. Sharing can change observable behaviour if either consumer mutates its argument, compares allocation identity, or observes the work performed. A linter applying this rule must establish the relevant preconditions at each site.

This is the division of work worth testing. Reuse the normalised tests to locate a candidate. Use a distinguishing input to challenge it. Where a verified rewrite applies, justify a whole class of simplifications once. A product conformance claim can succeed even if we never decide whether the remaining program is minimal.

</rewrite>
</reading-coverage-backwards>
