<limits-of-defect-detection id="limits-of-defect-detection">

# 4. Which defects can escape?

[Previous — When are four tests enough?](03-complete-test-classes.md) · [Overview](README.md)

A client sends the correct payload twice and displays one confirmation. A second client sends it once and displays the same confirmation. Both have the required type. Each helper passes its unit tests. The user sees exactly what the UI tests expect.

The missing evidence is a receiver's record of the requests. No amount of repetition at the same observation boundary can recover a distinction that the boundary discards.

<escape-routes id="escape-routes">

## Start with a possible product failure

The following examples use the [submission benchmark](../../../../../test-cases.md). Several deliberately extend the trial to show which extra assumptions a claim would need.

| Possible failure | Why it survives | What would change the evidence? |
| --- | --- | --- |
| The correct payload goes to the specified endpoint. An unrelated copy goes elsewhere. | A positive obligation to send says nothing about other transmissions. | Decide which effects are permitted. Observe all relevant destinations or restrict the capabilities available to the client. |
| An implementation rejects `"abcd😀"`. | A representative ASCII draft concealed a difference in the counting unit. | Challenge the [partition into test classes](03-complete-test-classes.md#survivor) or verify the operation used. |
| One confirmation hides two requests (E3). | The UI loses the multiplicity. | Count correlated arrivals at an independent receiver within a defined attempt. For C5, inspect logical contributions separately from HTTP attempts. |
| A second activation before rendering sends twice (C1). | Waiting for the pending screen exercises a different interleaving (C2). | Control activation and rendering, or prove the exclusion invariant around the effect. |
| A late failure replaces a successful retry (C3). | The harness cannot deliver the two replies out of order or associate them with attempts. | Retain attempt identities and control delivery. The observation must distinguish the obsolete result from the current one. |
| Only the millionth submission duplicates a request. | The history bound ends too early. | Produce the longer witness, prove a state invariant or justify a finite model preserving the relevant history. |
| Pending never clears (T5). | Any finite wait may still be followed by progress. | Prove progress under explicit assumptions, or test a deadline if the product requires one. |
| Completion exceeds a performance budget (T6). | The measurement includes process startup or omits the relevant load. | Specify start and end events, clock, environment, load and the claim about repetitions. Measure those quantities. |

For an exact verdict $Q$ to be recoverable from observation $O$ over the histories under comparison, we need

$$
\begin{equation}
O(h_1)=O(h_2)\ \Rightarrow\ Q(h_1)=Q(h_2).
\end{equation}
$$

This is the same [factorisation argument](../../extension-of-requirement-test-framework/05-derivation-and-reconciliation.md#what-a-later-operation-requires-an-earlier-one-to-remember) that identified the need to retain raw drafts. It explains which information must survive. We still need a way to realise the histories and compute the verdict. Where evidence is incomplete a judge can leave the claim unresolved.

</escape-routes>
<judge id="judge">

## A defect in the judge can run in either direction

The [payload experiment](../experiment/reconciliation.md#missing-law) admitted a client sending a constant value. Two inputs with equal clean spellings produced equal requests, as required by the comparison. The missing relationship connected **each** request to **its own** submitted draft. Once that law is explicit, a second distinct clean value defeats the constant.

In the other direction, consider the [decision the trial intentionally left open](../experiment/reconciliation.md#derivation-or-decision). Submit `"a"`, receive a retryable failure, then append `"b"`. The valid new draft must offer Submit and retire Retry. The trial permits both clearing and retaining the previous error.

In the [historical replay at PoC revision `52e29a9`](../../../../../test-harness-poc-review-response.md#a-live-check-that-exceeds-the-written-requirement), the live judge required clearing. All three clients cleared the error. Their agreement concealed the additional constraint. Changing only the observation at the edit in copies of the saved evidence exposed it.

| Evidence after editing | Written trial | Replay at that revision |
| --- | --- | --- |
| Original captures | Permitted | All 12 groups passed |
| Keep the old error visible on all four routes | Permitted | All four history groups failed |
| Keep Retry available on the React pointer route | Forbidden | That history group failed |

The distinction is now represented explicitly in the [later F* mutation examples](../../../../../test-harness-poc/checks/Mutations.fst) with cleared, retained and stale-Retry traces. The replay table describes the earlier judge.

We can test this part of the system before a client exists. Construct observations from the written law, including alternatives the current implementations never exhibit. For a fixed applicable scenario with complete evidence let $A$ and $A'$ denote the observations permitted by the original and mutated laws.

| Change to a requirement | Relationship to establish | Evidence of a difference |
| --- | --- | --- |
| Equivalent reformulation | $A'=A$ | Any disagreement refutes equivalence. |
| Add mandatory clearing | $A'\subsetneq A$ | Retaining the old error was permitted and now fails. |
| Remove mandatory clearing | $A\subsetneq A'$ | Retaining the old error becomes permitted. |
| Raise the maximum in an exact eligibility decision | Neither set contains the other across the shared cases | For `"abcdef"`, `false` ceases to pass and `true` starts to pass. |

The last example enlarges the set of eligible drafts. It changes the required Boolean in **both** verdict directions. In contrast, clearing the error narrows a set of permitted observations. An equivalent mutation might expose a redundant clause. The anticipated relationship should come from the law independently of the generated judges.

For strict inclusion, show the universal implication and provide a witness of strictness. Also exhibit a reachable passing case for the stronger law and retain a violation that both reject. Separate changes of applicability from changes in verdict. A [finite pool of observations](../../../../../test-harness-poc/engine/judge/Comparison.fst) may refute a universal implication. Agreement on that pool alone cannot establish it for an unbounded domain.

An absent binding required by a known law can be recovered from its dependencies. A choice the law genuinely permits needs independent authority before the framework can reject it. Consistency of the two alternatives is evidence of freedom, and supplies no reason to prefer one.

</judge>
<detection id="detection">

## Detecting a failure and knowing when to stop

Assume each invocation terminates, the target is deterministic, admissible inputs are effectively enumerable, and the oracle can decide a violation on the recorded evidence. Enumerate the inputs fairly and stop at the first violation. If a bad input exists the search eventually finds one. On a correct implementation it may run forever. This is semidecidability.

The same reasoning works for finite histories when we can generate, reproduce and judge the relevant choices. Pure repetition of an uncontrolled race gives no such guarantee.

| Claim | What would establish it? |
| --- | --- |
| Every faulty member of a class has a failing example. | For each faulty implementation, exhibit or establish the existence of some finite distinguishing experiment. |
| We can decide conformance for a supplied member. | Give a procedure that terminates with the right answer on both faulty and conforming members. It may inspect the program. |
| One fixed finite suite suffices for the whole class. | Exhibit a finite set of cases covering every faulty member, under checked premises and a faithful judge. |

The order of the quantifiers matters. A different witness for every faulty implementation does not give a finite collection covering them all.

For a progress obligation, even the first claim can fail. If an open system promises eventual confirmation, any finite silence could be followed by confirmation. If the promise includes a five-second deadline, a properly observed missed deadline has a finite witness. This is the [safety and liveness distinction](https://lamport.org/pubs/lamport-verification.pdf#page=10). A watchdog protects the harness. Its setting acquires product meaning only through an independent requirement.

</detection>
<termination id="termination">

## Terminating operations can still hide a product defect

Turing completeness gives a familiar limit. For an unrestricted programming system capable of representing the partial computable functions, [Rice's theorem](https://www.cis.upenn.edu/~cis2620/notes/tcbook-u-comp.pdf#page=74) rules out a general decision procedure for any nontrivial property determined solely by the partial function computed. Comparing declaration text and measuring the cost of execution are different questions. We can see the limit relevant to this product even in a language where every invocation terminates.

Give the form an unbounded stored state. On each successful submission perform one step of a chosen machine $M$. Send a duplicate request on the first submission at which the simulation has halted. Every step of the form terminates. Each input can come from a finite alphabet. We can even repeat the same valid draft.

A general procedure deciding whether the client ever sends a duplicate would decide whether $M$ halts. When a duplicate occurs there is a finite trace. The obstacle is establishing that no such trace exists for an arbitrary client of this form.

The same issue arises without persistent state. On a raw draft containing $n$ spaces followed by `"a"`, simulate $M$ for at most $n$ steps and duplicate the request if it halted. Every invocation remains bounded by its input. A real enforced bound on raw length changes this example. A bound on **clean** length leaves $n$ unrestricted.

Conversely, with a known finite-state model we can explore reachable states. Two given deterministic finite automata can be [compared for equivalence](https://www.cs.miami.edu/home/ogihara/csc527/new04-1.pdf#page=7) by exploring pairs of states for a disagreement. A single fixed finite suite for automata of arbitrary size cannot do this. Given a longest test of length $k$, one machine could accept only a particular word of length $k+1$ while the other rejects everything. A justified state bound restores a finite strategy.

The application can remain Turing complete while a linter establishes stronger properties locally. For an integer affine function $f(x)=ax+b$ with exact arithmetic, $f(0)$ determines $b$ and $f(1)-f(0)$ determines $a$. Those two evaluations settle the function only after membership in the affine class is established.

Keep the three languages separate. Runtime operations, compile-time type expressions and predicates in the specification can each perform different computations. A restriction on one offers no automatic guarantee about the others. The [TypeScript compiler's recursion heuristics](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-5.html#tail-recursion-elimination-on-conditional-types) can stop type expansion. A diagnostic at that boundary leaves the semantic claim unsettled.

</termination>
<composition id="composition">

## Even complete test classes can lose a guarantee under composition

Consider a restricted language in which an input has seven possible symbols. A table replaces each symbol by a fixed finite word and concatenates the results. For a fixed table, an implementation appending into a buffer runs in linear time. It satisfies $F(xy)=F(x)F(y)$.

Seven one-symbol tests completely determine the transformation on all finite words. Two tables agree everywhere exactly when their seven entries agree. Now consider a guard.

```text
matches(x) = nonempty(x) and F(x) == G(x)
```

Suppose $F$ maps `1` to `a` and `2` to `ba`, while $G$ maps `1` to `ab` and `2` to `a`. They disagree on each of those symbols and agree on `12`, which both map to `aba`.

For arbitrary tables of seven pairs of words and no bound on the input length, deciding whether **any nonempty agreement exists** is the [Post correspondence problem with seven pairs](https://lics.siglog.org/archive/1996/MatiyasevichSenizer-DecisionProblemsfor.html). It is undecidable. We can still evaluate the guard on every supplied input.

The same question appears in several guises. Does the refined type of matching inputs have an inhabitant? Can the guarded requirement activate? Can a test expose replacing the guard with `false`? Could a second transmission inside that branch ever occur? These are the same existence problem when all words are reachable and the effect is observable.

A performance obligation can inherit the difficulty. Let the operation do $n^2$ additional observable steps on a match of length $n$. If a word $w$ matches, so does every positive repetition of $w$. Quadratic work therefore occurs at arbitrarily large sizes. With no match, work remains linear. Under this cost model, deciding a universal linear bound for the extended operation would decide the same problem. Measuring a particular run against an agreed budget remains straightforward.

</composition>
<conclusion id="conclusion">

## What to record for each test class

For every proposed class, record the product obligation, the permitted implementation fragment, how membership is checked, what the harness can control and observe, and the exact conclusion available after a pass. Keep a counterexample that would escape if a key premise were removed.

The most useful next question for a surviving fault is **what is the smallest additional fact that would exclude it?** Sometimes a single witness suffices. Sometimes the receiver needs to count attempts. Sometimes the implementation must establish an invariant over every reachable state. Sometimes the behaviour is still permitted and the requirement author has a choice to make.

</conclusion>
</limits-of-defect-detection>
