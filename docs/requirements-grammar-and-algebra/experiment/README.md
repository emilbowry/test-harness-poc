<trial id="trial">

# Can the five forms express the submission benchmark?

[Draft](../README.md) · [Tagged requirements](requirements.md) · [Variable definitions](variables.md) · [Hand-derived tests](tests.md) · [Independent benchmark](../../../../../test-cases.md)

**The five sentence forms were sufficient to write a candidate definition for each of the $67$ cases.** The difficult part was specifying which occurrence a phrase refers to. In a retry, “the same submission” and “the same attempt” give different verdicts on the same history. Both fit in the same sentence.

This experiment takes the [original eight clauses](../submission.md) as a starting point. The [trial document](requirements.md) is a separate, complete specification with $35$ clauses and $63$ named variables. Load either document on its own. Shared IDs show what changed between versions. The [original assessment](../04-test-case-matrix.md) still describes the smaller example.

The work here is a hand derivation. It tests whether an author can state the laws and construct useful challenges using them. It does not establish that a compiler could discover every challenge, that an observer exists on a particular platform or that a client passes.

Read [the reverse derivation](reconciliation.md) to see the cycle in action. A constant payload exposes a missing requirement in the small example. Adding the dependent payload type leads to new witnesses. A constant chosen to match one family of witnesses then exposes a weakness in how the inputs were selected.

<guide id="guide">

## Follow a requirement into a test

| Start with this requirement | Follow the binding | Resulting experiments |
| --- | --- | --- |
| [Clean a spelling](requirements.md#clean) | `strip` takes the current scalar sequence. Apply the same relation at the standalone boundary. | [D1–D14](tests.md#transformation) |
| [Determine eligibility](requirements.md#decide) | `gate` consumes `clean(e)` for this edit. | [V1–V9](tests.md#validation) |
| [Advertise available actions](requirements.md#controls) and [act on them](requirements.md#activate) | The same intended availability constrains the cue, accessible state and effective route. | [U1–U6](tests.md#ui) |
| [Capture a new submission](requirements.md#start-new) or [retry one](requirements.md#start-retry) | Carry the form, revision and submission across attempts. | [H1–H5](tests.md#histories) |
| [Account for receptions](requirements.md#origin) and [deliver a request](requirements.md#dispatch) | Follow each side of the press-to-reception relationship. | [E1–E8](tests.md#effects) |
| [Occupy the form](requirements.md#pending), [ignore obsolete outcomes](requirements.md#obsolete) and [deduplicate](requirements.md#deduplicate) | Order competing occurrences. Keep attempt, submission and contribution distinct. | [C1–C5](tests.md#concurrency) |
| [Publish an outcome](requirements.md#settle) | Partition environmental results, including the absence of a timely result. | [F1–F10](tests.md#failures) |
| [Transmit](requirements.md#payload), [retain](requirements.md#recover), [isolate](requirements.md#isolate) and [compare](requirements.md#portable) | Bind two or more histories and choose the observations required to agree. | [R1–R4](tests.md#relationships) |
| [Justify confirmation](requirements.md#authorise), [release](requirements.md#release) and [meet the budget](requirements.md#performance) | Separate strict precedence, logical deadlines, progress and physical time. | [T1–T6](tests.md#time-tests) |

The [test definitions](tests.md#notation) give the reverse mapping for each individual case, with a stimulus, its distinguishing judgement and an example violation. The $36$ cases in the proposed PoC are marked in bold.

<policies id="policies">

### Which distinctions were supplied by the author?

The [initial table](../04-test-case-matrix.md#status) identified $17$ cases needing decisions. The trial gives these cases provisional answers so that a reviewer can reject an actual interpretation. For instance, changing who owns a late response changes C3 and F10 without changing the grammar.

| Previously undecided cases | Choice made for this experiment |
| --- | --- |
| E6, E7 | [Wire contract](variables.md#choices), one exchange per permitted action under reliable delivery, no implicit retries. |
| C3, C4, C5 | Earlier results cannot overwrite newer work. Editing remains available. Retry preserves the logical key and the receiver deduplicates accepted keys. |
| F2–F7, F9, F10 | [Outcome partition](variables.md#outcomes) distinguishing rejection, recovery and late delivery. |
| R2, R4 | Compare the named request fields and common semantic projections, allowing fresh identities. |
| T4, T6 | Expiry wins a tie at ten logical ticks. The physical budget is a separate illustrative limit of $250$ ms. |

Other modelling choices affect the strength of the checks. The [presentation convention](variables.md#occupation) gives T5 a finite deadline that the original eventuality lacks. A device and real measurements are still needed for T6. Changing the environment can also remove the means to deliver C3 or observe C5.

</policies>
</guide>
<derive id="derive">

## Derive the obligation before choosing an example

For each occurrence selected by a modifier, instantiate the [tree rule](../02-composition.md#tree-rule). Retain its bound values until every consumer has been checked. Then choose an experiment that could distinguish a weaker law from the required one.

| Step | Result in the running example |
| --- | --- |
| Resolve | The [payload clause](requirements.md#payload) is under dispatch. It names `send-clean`, which reads the submitted revision through `clean`. |
| Bind | A permitted press $p$ captures revision $e$. Its attempt $a$ is associated with a set of actual receptions $R(a)$. |
| Constrain | On a reliable exchange require exactly one reception. Require every received text field for $a$ to equal $S(x(e))$. |
| Challenge | Against raw transmission seek an eligible $x$ with $S(x)\ne x$. Against a duplicate, keep the field correct and vary the count. |
| Observe | Obtain the exchange attribution, decoded field and complete receiver record. |
| Judge | A raw field refutes E4. Two correct fields for one activation refute E3. With no reception the payload clause has no match, but dispatch fails on a complete reliable exchange. |

Three different laws are doing work here. An unprompted request can violate [origin](requirements.md#origin) even when no activation occurred. A missing request can violate [dispatch](requirements.md#dispatch) even when no receiver event occurred. A wrong field can violate [payload](requirements.md#payload) when count and attribution are correct. Conflating these into one `When a request arrives` clause would admit silence.

The test author supplied the rival interpretations and finite examples. The source law fixes which outcomes they must accept. For example, the scalar bound supplies the four boundary counts in V1–V4. The decision to try UTF-16 units as a rival measure is independent knowledge about likely mistakes.

</derive>
<intervals id="intervals">

## The interval for C1 and C2

The initial example said “while a submission is awaiting a reply”. A second activation can precede any reception, so that phrase alone leaves the start of the interval open. In the trial, [a permitted press](requirements.md#activate) occupies the form immediately. [Publication](variables.md#occupation) ends that occupation. The permission test reads the prefix before the press, otherwise the new occupation could disqualify its own cause.

I enumerated a small family of histories to see what the choice excludes. Fix a permitted first Submit, no edits and a successful exchange. Permute the following five later events, preserving $R\prec Z\prec Q$ and $P\prec Q$. A presentation opportunity may be scheduled in any of the gaps.

| Symbol | Event |
| --- | --- |
| $P$ | First pending presentation |
| $R$ | First reception at the receiver |
| $Z$ | Delivery of its success to the client |
| $Q$ | Publication of the terminal status |
| $B$ | Second Submit press |

There are three possible orders of $P,R,Z,Q$. Inserting $B$ into each of their five gaps gives $15$ orders. The trial blocks $B$ in $12$ and permits a fresh submission in the three where $B$ follows $Q$.

| Change to the rule | Orders disagreeing with the trial | Witness after the first Submit |
| --- | --- | --- |
| Begin blocking only at the first render | $6$ | $R,B,P,Z,Q$ |
| Begin blocking only at reception | $4$ | $P,B,R,Z,Q$ |
| Stop blocking immediately on successful delivery | $4$ | $P,R,Z,B,Q$ |

C1 can choose $B,P,R,Z,Q$. C2 can choose $P,R,B,Z,Q$. The third row exposes a further product choice about the gap between delivery and publication. The counts concern this bounded family only. Reordering the source clauses cannot distinguish any of these histories.

</intervals>
<ownership id="ownership">

## The identity needed by C3

Bind the original attempt $a$ and a retry $b$ by their initiating presses. Both concern the same submission $s$. Suppose the current status is confirmed for $b$ when a failure for $a$ arrives.

| Interpretation of “current” | What the match sees | Predicted result |
| --- | --- | --- |
| Match on submission key alone | Both attempts have key $s$ | An implementation can accept the old failure and show an error. |
| Require the delivery to belong to the current unresolved attempt | $a$ already timed out and $b$ has completed | [Obsolete delivery](requirements.md#obsolete) preserves the confirmation. |

A fixture that supplies only a logical replay key loses the distinction before judging the result. The test needs the independent exchange identity as well. This is also why [C5](tests.md#concurrency) may require the **same** replay key across attempts while C3 needs **different** exchange identities.

C3 supplies a history that reaches the match. The law also applies to a duplicate success after expiry. Its variable definition contains no script for performing a retry.

</ownership>
<paired id="paired">

## Constructing R1 without another product requirement

Let $w(x)$ be the text received for a valid submission and $d(x)$ the editor after a retryable failure without intervening edits. [Payload](requirements.md#payload) and [retention](requirements.md#recover) give $w(x)=S(x)$ and $d(x)=x$. To distinguish the two projections, find

$$
\begin{equation}
x\ne y\ \land\ S(x)=S(y)\ \land\ 1\leq\operatorname{scalarLength}(S(x))\leq5.
\end{equation}
$$

One construction takes a clean representative and independently varies the lengths of its two edge runs. Run both submissions with the same kind of failure. Substitution yields equal transmitted fields and different retained drafts. Each editor must still equal its own input.

I used `"hello"` with zero, one or two spaces on each side. This gives nine spellings and $9\times8=72$ ordered pairs with distinct inputs. The following counts come from evaluating the indicated functions on those pairs.

| Candidate behaviour | Pairs passing wire equality and both draft checks | Pairs also passing each payload law |
| --- | --- | --- |
| Transmit $S(x)$ and restore $x$ | $72$ | $72$ |
| Transmit $x$ and restore $x$ | $0$ | $0$ |
| Transmit $S(x)$ and restore $S(x)$ | $0$ | $0$ |
| Always transmit `"other"` and restore $x$ | $72$ | $0$ |

A pair can agree on the wrong value. The same issue arises when comparing the three clients in R4. R3 introduces a fresh claim about the effect of another participant. [Isolation](requirements.md#isolate) makes the comparison with and without A's interaction explicit.

The choice of `"other"` matters. [Repeating the experiment](reconciliation.md#contrast) with a constant matching the sampled class uncovers an additional obligation for the generator.

</paired>
<challenges id="challenges">

## Other challenges to the interpretation

| Change | Distinguishing evidence |
| --- | --- |
| Count the original spelling instead of the trimmed value | Evaluating V1–V9 changes V5 and V6. They exercise opposite errors. |
| Count UTF-16 units | V7 changes. Its supplementary scalar occupies two units. |
| Treat the combining mark as part of the preceding letter for the supplied inputs | V8 changes. V9 keeps the precomposed comparison. |
| Accept a reply at the deadline as timely | F9 and F10 still agree under either rule. The additional exact-tie probe distinguishes them. |
| Release after the first required completion presentation | The bounded trial can fail while the eventual release of T5 remains possible. |

These are finite comparisons of proposed interpretations. The histories, input sets and rival rules above specify how to repeat them. No native clients or timing measurements were involved.

</challenges>
<conclusions id="conclusions">

## What I would carry into the grammar

Keep the five forms, the nested scope and the opening tag. Revise what counts as an adequate **variable definition**. A useful definition must disclose its arguments, where they come from, which occurrences it selects and which observable relationship it imposes. For a value family, give the construction of the value. For a history, give the identities, interval and relevant projections.

Three checks make this concrete.

1. Can the trigger be established if the promised behaviour never occurs? The press must still generate the obligation when a button discards it.
2. Can the author identify a particular occurrence without choosing a sibling by position? The payload consumes the captured edit. A late result names one attempt, even when two attempts share a key.
3. Can the author supply two observations on opposite sides of the law? A predicate called `passes-retry-scenario` would obscure the relation the generator has to use.

This suggests a small next formalisation. Give the same typed definitions two readings, one that checks a supplied history and one that constructs a distinguishing witness against a rival law. The C1 interval and the two R1 projections are small enough to test whether those readings agree. A universal claim about automatic generation would still require a defined language of constructive variable expressions and a proof about that language.

</conclusions>
</trial>
