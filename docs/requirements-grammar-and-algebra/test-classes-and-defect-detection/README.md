<test-classes-and-defect-detection id="test-classes-and-defect-detection">

# Test classes and defect detection

**Working draft · 17 December 2026**

Four examples can settle whether a form classifies every possible draft correctly. They can also miss a form that rejects `"abc"`. The difference lies in what we have established about the implementation before we run them.

This investigation starts with a [proposal for finding duplicated code](../postscript.md#behavioural-search). Bind the same behavioural tests to every compatible function, even across languages. Keep the bindings when we deduplicate the tests. Can we read the pattern backwards to discover which parts of the program perform the same computation?

That led to a more useful question for product assurance.

**Given the requirements, the permitted program constructions, the declarations and the tests, which defective implementations can still pass?**

An answer can leave many implementations available. The author of a form might use a loop or a library function to trim a draft. A user has a stake in whether the text they entered survives a failed submission. The test framework needs to know which distinctions matter for that promise.

<reading-guide id="reading-guide">

## Reading the investigation

| Chapter | Question | Worked result |
| --- | --- | --- |
| [1. Reusable unit tests](01-reusable-unit-tests.md) | What does restricting the language of tests buy us? | A miswritten idempotence check passes on all 29 inputs even with a faulty sanitiser. The dependency error is visible before execution. |
| [2. Reading coverage backwards](02-reading-coverage-backwards.md) | If every line has the same corresponding test, are the functions the same? | An experiment on two linter rules separates five shared steps from two different decisions. Swapping two arguments demonstrates what line coverage loses. |
| [3. When are four tests enough?](03-complete-test-classes.md) | Which static guarantees let us generalise from a finite suite? | Four necessary and sufficient counts for one class of classifiers. Three recorded cases detect five modelled mistakes. The two results answer different questions. |
| [4. Which defects can escape?](04-limits-of-defect-detection.md) | Where can a guarantee break, and which failures can we remedy? | A judge rejects a permitted edit, a receiver sees an invisible duplicate, and a terminating program defeats any general search for a safe stopping point. |

For the central argument, start with [the four counts](03-complete-test-classes.md#four-counts) and then [the defects that survive](04-limits-of-defect-detection.md#escape-routes). The earlier chapters explain why the same idea might also reduce the work of maintaining tests.

</reading-guide>
<question id="question">

## What the combined checks establish

Fix a product version, its boundaries, the environments it supports and the histories that can occur. For the moment assume reproducible execution. Regard each check as selecting a subset of possible implementations.

| Set | Membership means |
| --- | --- |
| $L$ | The implementation uses the permitted language constructions. |
| $T$ | Its declarations and any required static relationships have been checked. |
| $U$ | The unit tests pass, including their concrete examples and intermediate observations. |
| $E$ | The executable requirements tests pass at the product boundary. |
| $R$ | The intended product obligations hold throughout the agreed scope. |

The implementations with a product defect that the combined checks can miss are

$$
\begin{equation}
B=(L\cap T\cap U\cap E)\setminus R.
\end{equation}
$$

For a particular promise, can we show $B$ is empty? Can we exhibit one member and explain why it escaped? A coverage gate or a verified lemma can supply another restriction. Its contribution is the set of previously possible faults it rules out. A gate that excludes every implementation also makes $B$ empty. We need a realisable contract, reachable tests, and an independent check that the judge accepts the variations the contract permits.

$R$ is an expression of intent. In practice we can reason mechanically about a written interpretation $R_w$. A proof against $R_w$ leaves the adequacy of that interpretation open to challenge. If the required observation was unavailable, the result is unresolved. For a nondeterministic target, passing records what occurred on the runs examined. A guarantee over all supported schedules needs an argument covering the other schedules too.

</question>
<cycle id="cycle">

## Run the argument backwards

1. Start with one independently justified promise. Derive the types, observations, applicable histories and test cases.
2. Look for a permitted program that passes those cases and breaks the promise. Also look for a permitted observation that the judge rejects.
3. Follow the counterexample to the first missing distinction. It might call for a witness, an observer, a proof about the production code or a decision from the requirement author.
4. Record the new guarantee and its assumptions. Try to break it again.

This extends the [reverse derivation of the payload law](../experiment/reconciliation.md#diagnosis). Discovery runs both ways. An observed implementation choice can prompt a question. Only the reviewed contract can turn it into a product obligation.

The experiments here use saved submission evidence and isolated linter computations. The common unit-test language, automatic mapping and completeness checks are proposals. The mathematical arguments state their assumptions explicitly. They have not been mechanised for the three clients.

</cycle>
</test-classes-and-defect-detection>
