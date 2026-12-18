<reconciliation id="reconciliation">

# What a surviving mistake tells us

[Experiment](README.md) · [Requirements](requirements.md) · [Variable definitions](variables.md) · [Tests](tests.md) · [Derivation and reconciliation](../../extension-of-requirement-test-framework/05-derivation-and-reconciliation.md)

Suppose the receiver always gets `"other"`. Every pair of equivalent drafts produces equal received text. Has the test succeeded?

The answer depends on **which proposition we asked it to establish**. Equality holds. Faithful transmission has yet to be established. Following the counterexample backwards tells us what we left out. Following the corrected definition forwards gives us a different family of tests.

<derivation-or-decision id="derivation-or-decision">

## When can we derive the answer?

Take one reachable history. Submit a valid draft, receive a retryable failure, then edit the draft to a different valid spelling. At the next presentation, [the availability laws](requirements.md#controls) settle two questions. Submit must be available and Retry must be unavailable. The new revision is eligible, the previous attempt has finished and its failure belonged to a different revision. We can generate those checks without asking the author to add another sentence.

Now vary just the visibility of the previous error. Both presentations satisfy the written obligations. The same history gives us **a derived obligation for one part of the view and a choice for another**. The test can check the controls now. It needs a decision about the error only if that distinction matters.

Let $R$ be the accepted laws, $c$ a fixed scenario including the environmental choices being held constant, and $O_R(c)$ the observations admitted by conforming models in that scenario. For a proposed check $P$, split the possibilities into two sets.

$$
\begin{equation}
Y=\{o\in O_R(c)\mid P(o)\},\qquad N=\{o\in O_R(c)\mid \neg P(o)\}.
\end{equation}
$$

| Evidence for $Y$ | Evidence for $N$ | Consequence for the generator |
| --- | --- | --- |
| Inhabited | Empty | Derive $P$ and retain the laws used to establish it. |
| Empty | Inhabited | Derive $\neg P$. An expectation of $P$ conflicts with the laws. |
| Inhabited | Inhabited | Present the two witnesses. Preserve the choice unless an independent obligation requires an answer. |
| Empty | Empty | Check whether the scenario is excluded, unreachable or inconsistent with a promised capability. |

**An unanswered proof obligation is a separate state of knowledge.** A failed proof of $P$ supplies neither a counterexample nor evidence that both choices are permitted. Finding two locally plausible views is a starting point. A formal demonstration of freedom must show that both extend to behaviours allowed by the full contract.

<proof-questions id="proof-questions">

### What to ask F* to prove

Consistency asks whether a model can satisfy the laws. For a required scenario, also establish reachability. To ask whether the laws determine a particular observation, choose a projection $\pi$ and prove

$$
\begin{equation}
\forall o_1,o_2\in O_R(c).\quad \pi(o_1)=\pi(o_2).
\end{equation}
$$

For the two controls, the projection is their availability. For the error it is one visibility bit. A pair of admitted observations differing on that bit refutes determinacy while witnessing consistency. Writing a total function that always clears the error merely chooses one answer. It cannot establish that every conforming implementation must do so.

The payload example adds a further distinction. Even a uniquely determined value can be wrong. A specification that always requires `"other"` determines its output perfectly. Comparing it with the independent transmission law exposes the conflict. The [first pass](#missing-law) traces where that law comes from.

</proof-questions>
</derivation-or-decision>
<missing-law id="missing-law">

## First pass — recover the missing requirement

Begin with the [small specification](../submission.md). It defines a clean value, a decision, pending behaviour, draft retention and a standalone transformation. It says nothing about what value a first request must carry. A client that returns the correct standalone result and transmits a constant can satisfy that specification.

Suppose we add only the relation suggested by R1. For successful receptions of valid submitted drafts, write $w(x)$ for the decoded field and $S(x)$ for the required trimmed spelling.

$$
\begin{equation}
S(x)=S(y)\ \Longrightarrow\ w(x)=w(y).
\end{equation}
$$

For a deterministic $w$ under fixed conditions, this permits any function $w(x)=g(S(x))$ on the range of $S$. A constant $g$ is one example. Reversing the characters is another. A type requiring clean text of the right length still admits `"other"`.

**The missing distinction is which clean value this particular request must contain.** In the independent [E4 benchmark](../04-test-case-matrix.md#effects) the receiver must get the sanitised payload. That supplies the justification for proposing [requirement 10.1](requirements.md#payload). The counterexample alone would also be compatible with a product intentionally sending a digest or category. A reviewer has to settle that question before the new law becomes authoritative.

</missing-law>
<missing-binding id="missing-binding">

## Second pass — recover the missing dependency in the type

Use the same attempted reception at every stage. The worker submits `" hello"` and the independent receiver decodes `"other"`.

| Proposed type of permitted field | Reading recovered from the type | Does the counterexample inhabit it? |
| --- | --- | --- |
| `DraftText` | The receiver gets some text. | Yes |
| `ValidCleanText` | The receiver gets some clean text of admissible length. | Yes |
| A value equal to $S(x(e))$ for **some** valid edit $e$ | There exists a draft that would justify the field. | Yes, choose `"other"` as the draft. |
| `Payload(e)` for the **bound submitted revision** | The field is the clean spelling of this revision. | No |

The final type is a family. The caller supplies $e$ from the activation. The judge has no freedom to select $e$ from the output.

$$
\begin{equation}
\operatorname{Payload}(e)=
\{y:\operatorname{DraftText}\mid y=S(x(e))\}.
\end{equation}
$$

The [trial definition](variables.md#payload-type) gives the request law this family. A transport decoder still returns an unrestricted observation. If the receiver sees malformed bytes or another spelling, the judge must be able to represent that failure.

There is an additional trap. Requiring every received field to have type `Payload(e)` admits zero deliveries and two identical deliveries. The [dispatch law](requirements.md#dispatch) supplies multiplicity. [Origin](requirements.md#origin) rules out an unsolicited request for which no press exists. Each failed attempt to recover the intended statement exposed a different omission.

</missing-binding>
<generation id="generation">

## Third pass — derive a stronger set of witnesses

A useful operation on a proposed interpretation $m$ is to ask for a history permitted by $m$ and forbidden by the intended law $L$, or vice versa. If $L$ is still undecided, present the history and the two possible judgements for review. A generator cannot choose the customer's intent by itself.

For an exact transformation this reduces to finding $x$ with $m(x)\ne S(x)$. The expression exposes several different ways to vary $x$.

| Candidate mistake | Constraint to solve | Small witness | Further check |
| --- | --- | --- | --- |
| Transmit the raw draft | $x\ne S(x)$ and the result is eligible | `" a"` | Expect `"a"` at the receiver. |
| Ignore the input and return a known constant $c$ | $S(x)\ne c$ | If $c=$ `"hello"`, try `"a"` | Compare the actual field with $S(x)$. |
| Ignore the input and return an unknown constant | $S(x)\ne S(y)$ with both eligible | `"a"` and `"b"` | The two required outputs differ. At least one of the exact checks must fail for any constant. |
| Transform every clean value by reversal | $S(x)$ differs from its reversal | `"ab"` | Distinctness alone permits reversal. Require `"ab"`. |
| Read the current editor instead of the snapshot | Edit from $e$ to $e'$ after activation, with $S(x(e))\ne S(x(e'))$ | Submit `"a"`, then edit to `"b"` before serialisation if that order is controllable | The request still concerns $e$. C4 tests the analogous distinction at completion. |

All of these witnesses concern the same payload clause. We can derive more experiments than there are requirements. Conversely a single R1 execution can challenge payload, eligibility, draft retention and failure handling together.

<contrast id="contrast">

### Try the generator against itself

The [initial R1 comparison](README.md#paired) varied padding around `"hello"`. That holds one quantity fixed while changing another. A constant `"hello"` survives **every exact check in that particular family**. The law is adequate for this fault. The selected witnesses are insufficient.

Repeat the construction for `"world"`. Independently choose zero, one or two spaces at either end of each word. Within one class take all ordered pairs of distinct spellings. Across classes take one spelling of each word. The table counts the pairs passing each check, holding draft restoration correct.

| Field produced | Equal within hello, out of $72$ | Both exact within hello, out of $72$ | Different across classes, out of $81$ | Both exact within world, out of $72$ |
| --- | --- | --- | --- | --- |
| Trim correctly | $72$ | $72$ | $81$ | $72$ |
| Constant `"other"` | $72$ | $0$ | $0$ | $0$ |
| Constant `"hello"` | $72$ | $72$ | $0$ | $0$ |
| Reverse the trimmed value | $72$ | $0$ | $81$ | $0$ |
| Send the raw spelling | $0$ | $0$ | $81$ | $0$ |

This suggests a general generation rule for a requirement that specifies an exact output $f(x)$. Seek two inputs in the same output class, seek two in different classes and retain an independent check of the actual value. First establish that the requested classes exist. A constant function has no distinct output classes. An injective function has no distinct inputs in the same class. Neither case implies a defect.

</contrast>
</generation>
<diagnosis id="diagnosis">

## Locate the first loss of information

Keep the witness fixed when walking back through the cycle. For each step ask whether the two behaviours still receive different judgements. Then change the earliest deficient definition, derive its consequences again and replay the original witness.

| What we find | What to revisit | Example in this experiment |
| --- | --- | --- |
| The source permits both behaviours, but a stakeholder needs them distinguished. | Propose the missing requirement and obtain a decision. | R1 by itself allows a constant payload. E4 supplies the intended value. |
| The sentence distinguishes them but the permitted type admits both. | Restore the missing parameter or invariant. | `ValidCleanText` loses the submitted revision. |
| The type distinguishes them but no generated input exercises that difference. | Derive a new witness or revise the search policy. | Every input trims to `"hello"`. |
| The input was selected but the distinguishing schedule never occurred. | Establish the environmental control or report an unreached case. | C1's second activation actually happened after the first render. |
| The events occurred but the evidence collapses them. | Change the observation or record the limit. | C3 retains only the submission key shared by two attempts. |
| The evidence distinguishes the behaviours but the verdict accepts both. | Recover the missing law in the judge. | A judge checks R1 equality and forgets to check each decoded value. |
| The reviewed law, witness, binding and judgement agree on a violation. | Report the observed nonconformance against that law. | The independently decoded field is `"other"` for a submission of `" hello"`. |

The inverse check matters too. A judge that compares entire HTTP messages can reject a correct R1 pair because the submissions have different keys. Recovering the requirement from that judge would expose an unjustified equality.

</diagnosis>
<discoveries id="discoveries">

## Further questions generated by the trial

These probes are separate from the $67$ benchmark rows. They show what the cycle adds after the initial mapping.

| Perturbation | What the present laws settle | Result of reconciliation |
| --- | --- | --- |
| Submit the same clean spelling twice as two fresh submissions, then compare with a retry. | [Correlation](requirements.md#correlate) requires distinct keys for fresh submissions and reuse for a retry. | Add this witness to distinguish a key computed solely from text. H5 changes the text and would miss that error. |
| Deliver success exactly at the deadline. | [Expiry](requirements.md#expire) wins under the trial definition. The original F9 and F10 give no answer at equality. | A policy decision and a new boundary witness are both necessary. |
| Fail, then clear and retype the same spelling. | [Retry availability](requirements.md#enable-retry) depends on the revision, so the old Retry must no longer be offered. | A type carrying only the spelling cannot decide this case. Retain revision identity. |
| Fail, then edit to a different valid draft. Inspect the old error before another submission. | The new draft can be submitted and the old Retry is unavailable. The trial leaves the previous error's visibility after that edit open. | The error could clear or remain associated with the previous submission. Record the two permissible views. A requirement is needed only if the product must distinguish them. |

The last row is deliberately unresolved. It was discovered by varying a history that already had a test. It gives the author a concrete decision to make without silently acquiring a new rule from the client, the generator or the example.

</discoveries>
</reconciliation>
