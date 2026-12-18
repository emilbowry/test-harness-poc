<information-and-recovery id="information-and-recovery">

# 3. Recovering the relevant information

[Previous — Checking a decomposition](02-checking-a-plan.md) · [Overview](README.md) · [Next — The cost of reaching a product state](04-cost-of-change.md)

A planner returns about one page for tasks of very different ambitions. That observation suggests a capacity limit. A second concern survives even if the planner writes as many pages as necessary and preserves every obligation perfectly. **How much of the resulting material must somebody process to recover the answer to one question?**

<capacity id="capacity">

## When a page is too small

Let $Q$ be the distinctions a particular recipient must recover, $K$ the knowledge already available to that recipient and $P$ the handoff. Think of a population of tasks with different correct answers. If the handoff has at most $2^b$ possible messages, it can supply at most $b$ bits. The chain rule gives

$$
\begin{equation}
H(Q\mid K,P)=H(Q\mid K)-I(Q;P\mid K)
\ge H(Q\mid K)-b.
\end{equation}
$$

There is a counting argument for the same limit. Hold $K$ fixed. If there are more than $2^b$ cases requiring mutually incompatible decisions, at least two share a message. No recipient using only that message and $K$ can always choose correctly.

Page length alone gives us no measured bit budget. A large feature might follow from a short rule. Conversely, a single omitted exception can change a decision. The argument needs a bound on distinguishable messages and a set of decisions that really differ. It makes no prediction of loss for one particular page.

A worker who can open the original requirements, inspect code, retrieve a definition or ask a question has additional channels. Count the work of using them. A short reference can be effective because a persistent body of knowledge exists behind it.

Consider 100 fields. If their retention policies are independent fair binary choices, the table contains 100 bits of uncertainty before those choices are known. A single common rule can be much cheaper to describe. Even in the independent case, a worker implementing `recover(policy, original, current)` may need only the meaning of the policy argument. The table still needs to exist, be reviewed and be bound to the correct fields. Its individual decisions can reach the running product without being rehearsed in every agent's context.

</capacity>
<absence id="absence">

## When the whole answer is present

Take the stronger assumption that a plan $P$ and a structured requirements document $G$ both determine $Q$ exactly, with effective decoders available.

$$
\begin{equation}
H(Q\mid P,K)=H(Q\mid G,K)=0.
\end{equation}
$$

Here is a small model in which the cost of the same query can differ sharply between representations. Ask whether any clause imposes mandatory clearing of an earlier error. Use the following deliberately simple distribution.

- Half the plans leave that choice open.
- Half contain exactly one explicit clearing clause, equally likely to be in any of $n$ sections.
- Reading one section costs one unit. Without reading it there is no clue about its contents. There is no index, no other way to imply clearing and no conflicting rule.

A reader looking for the clause can stop on finding it. A reader certifying its absence must check all $n$ sections. Every skipped section could contain the one clause that changes the answer. On a document leaving the choice open, all the expenditure goes into establishing that the other material is irrelevant to the question.

With a budget of $k$ distinct inspections, where $0\le k\le n$, the best strategy declares clearing mandatory on finding the clause and otherwise reports the more probable answer, open. The only errors are the positive cases whose clause lies outside the inspected set. Their probability is

$$
\begin{equation}
\epsilon(k)=\frac{1}{2}\left(1-\frac{k}{n}\right).
\end{equation}
$$

Adaptive ordering cannot improve this result in the toy model. Until the first hit, every inspected section conveys the same negative answer and all remaining positions are symmetric.

| Sections inspected out of 100 | Best forced-answer accuracy | Can absence be certified on a miss? |
| ---: | ---: | --- |
| 10 | 55% | No |
| 50 | 75% | No |
| 90 | 95% | No |
| 100 | 100% | Yes |

This calculation concerns a reader forced to choose. A conformance system can return unresolved. Then measure abstentions as well as errors. These numbers describe the model and make no claim about measured agent performance.

A complete, maintained index of the permitted sources of a clearing obligation changes the query. The work of finding the relevant passages can be paid once and reused. A prose plan could have that index too. A grammar helps when it exposes every place a constraint could arise and the engine follows those dependencies. A search for the word `clear` is insufficient if a broader rule resets every status.

</absence>
<trial id="trial">

## How much does an ID tell us in the actual trial?

We counted the opening tags in the [submission requirements](../experiment/requirements.md) and tried a deliberately simple estimate of dependence. Connect two clauses if their opening tags share any variable ID. Treat each pair as unordered and count it once.

| Observation | Count |
| --- | ---: |
| Distinct requirement IDs | 35 |
| Clauses with two slots / three slots | 10 / 25 |
| Variable references / distinct referenced IDs | 95 / 63 |
| Clauses naming `form` | 26 |
| Pairs sharing a variable ID | 332 of 595 |
| Sizes of connected groups | 27, 4, 1, 1, 1, 1 |
| Sizes after also connecting each parent to its immediate children | 31, 1, 1, 1, 1 |

To reproduce the count, scan the opening tags for `variable_1` through `variable_3`, group the containing requirements by each value, form all pairs in each group and take their union. A stack of open requirement tags supplies the 18 immediate parent-child edges for the final row. No interpretation of the English or of the variable definitions enters those counts.

The simple graph manages to connect too much for one purpose and too little for another.

- `form` alone connects 325 pairs. Changing the editor's reported availability need not change how a timeout is calculated. Sharing a subject gives no reason to rerun every calculation about that subject.
- `clean` and `standalone` name `strip`. The `payload` clause names `received`, `message` and `send-clean`. The first graph puts `payload` and `clean` in different groups even though the [definition of `send-clean`](../experiment/variables.md#dependencies) requires the same trimming operation.
- `gate` occurs in just one opening tag, `classify`. The [Submit rule](../experiment/requirements.md#enable-submit) consumes the resulting eligibility decision. An edit to the upper bound changes what can subsequently be activated and sent.

Adding hierarchy links joins the two groups but leaves a component of 31 clauses. The group still cannot tell us which direction a value flows, which revision supplies it, or which old proof remains valid. These are measurements of a proposed shortcut. They establish neither the true number of dependencies nor a measured saving in review work.

</trial>
<sufficiency id="sufficiency">

## What would justify leaving material out?

For a particular question $Q$ about a complete specification $R$, let $\pi(R)$ be what we present to the worker. A sufficient projection must satisfy

$$
\begin{equation}
\pi(R_1)=\pi(R_2)\ \Longrightarrow\ Q(R_1)=Q(R_2).
\end{equation}
$$

If a hidden edit can change the correct answer while preserving the projection, we have a counterexample to that handoff. This is the same [factorisation test used for observations](../test-classes-and-defect-detection/04-limits-of-defect-detection.md#escape-routes). It establishes what information must survive. An efficient way to compute the projection and recover the answer is a further obligation.

For example, the transport worker can rely on a contract for the captured revision's clean value. Checking the actual composition requires the source of that revision as well. A reviewer changing the definition of `strip` needs the downstream uses, including `send-clean`. These are three different projections of the same requirements.

A fixed sentence form bounds the immediate grammatical positions. It leaves the depth of the referenced construction, the cost of its predicates and the number of consequences open. A sound incremental analysis has to include defaults, shared constraints, changes to applicability, and newly added rules that can affect earlier claims. A dependency record limited to the facts used in yesterday's successful proof may miss a newly introduced exception. Where completeness is unknown, widen the analysis.

</sufficiency>
<budget id="budget">

## Availability, correct interpretation and cost

The [original definitions](../../../../../archive/metaplanning.md#L39) distinguish information available in state from information carried by a realised output. There is another distinction worth retaining. A classifier that systematically interchanges two Boolean labels can preserve every bit of the right answer while being wrong on every input. Measure decisions against independent obligations as well as considering information retention.

For a fixed distribution of tasks and a specified family of decoders $\mathcal D_b$ operating within budget $b$, write

$$
\begin{equation}
\epsilon_X(b)=\inf_{d\in\mathcal D_b}
\Pr[d(X,K)\ne Q],\qquad
B_X(\delta)=\inf\{b:\epsilon_X(b)\le\delta\}.
\end{equation}
$$

The same two questions apply to humans, agents and a combination of tools. At a fixed budget, how accurately do they recover the answer? At a fixed tolerable error, how much work do they need? An experiment with particular readers estimates their performance. It cannot establish the optimum over all possible decoders. Include the cost of preparation, lookup and maintaining the index when comparing whole systems.

These questions remain meaningful if the source never loses a bit across revisions. A fall in measured accuracy at fixed cost could reflect growing extraction work. That observation alone cannot identify a strong data-processing coefficient or establish [A2](../../../../../archive/metaplanning.md#L50). The original [remark 2](../../../../../archive/metaplanning.md#L133) also allows a self-generated summary to improve a bounded reader's performance without adding source information. The predicted absence of such an improvement in the original experiment is a hypothesis to test.

</budget>
<common-principle id="common-principle">

## The same reason to restrict a grammar

| Construction | Question made more accessible | Work that remains |
| --- | --- | --- |
| [Production linter](../postscript.md#deduplication) | Which definitions depend on the same projection? | Verify the projection and the legality of sharing it. |
| [Reusable test class](../test-classes-and-defect-detection/03-complete-test-classes.md#completeness) | Which witnesses decide the obligation for this class? | Establish class membership and the actual binding. |
| [Requirement grammar](../01-grammar.md#variable-definition) | Which type, guard, law or observation follows from this construction? | Resolve references, preserve scope and justify the interpretation. |
| Development plan | What must this worker know and what can be verified elsewhere? | Preserve the relationships between tasks and check their composition. |

The local complexity restrictions in [appendix A](../../../../../archive/metaplanning.md#L313) move some work into composition. The table identifies where to look for that displaced work. A small local description can still have an expensive global interpretation.

Consider a planner assigning the same trimming operation to three clients. The [idempotence construction](../test-classes-and-defect-detection/01-reusable-unit-tests.md#description) can specify once that the second call receives the first result. Each implementation still needs a binding. Changes to internal helper names can retire those mappings while leaving the property and its witnesses available. The saving comes from avoiding repeated decisions about how to construct the test. Count the remaining work of checking each binding before claiming a saving overall.

Generating types, deriving tests, composing obligations and verifying consequences are all instances of recovering information or computing its consequences. There is one underlying design question. **Which restrictions preserve the distinctions we need while making those operations possible and affordable?** Decidability and cost are separate properties of the same operation. Extra detail is worth keeping when a repeated constraint, a worked example or a useful index lowers the total cost of obtaining a reliable answer.

</common-principle>
</information-and-recovery>
