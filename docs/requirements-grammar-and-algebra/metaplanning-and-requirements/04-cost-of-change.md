<cost-of-change id="cost-of-change">

# 4. The cost of reaching a product state

[Previous — Recovering the relevant information](03-information-and-recovery.md) · [Overview](README.md) · [Next — How to test the proposal](05-evaluation.md)

Suppose an ambitious feature was poorly specified at the outset. One development process repeatedly delivers builds for the author to exercise. Another lets the author amend requirements as questions surface, sometimes before a build exists. At the point where both products correctly recover a failed submission across three clients, how much work has each process consumed?

Counting completed plans favours whichever system divides the work more finely. Counting interventions penalises twenty cheap corrections even if they replace an afternoon of manual testing. Counting elapsed time alone can give the same value to an hour of unattended work and an hour during which the author is blocked.

<milestones id="milestones">

## Compare equivalent intermediate states

Let $S_t=(R_t,P_t,I_t,T_t,V_t)$ record the reviewed requirements, active plans, implementation, checks and available evidence after event $t$. A strategy $\Phi$ advances this state using any fresh author input $A_t$ and the observations available at that step. One transition can add a feature, repair a defect, revise a plan or record a successful verification.

Choose a capability $G$ independently of the strategy and include the level of assurance needed to claim it. For example, require successful retry on all supported routes with receiver evidence of the original submission and a check on the retained draft. Define the first point at which the claim is established.

$$
\begin{equation}
\tau_\Phi(G)=\inf\{t:S_t^\Phi\models G\}.
\end{equation}
$$

Charge work to the transitions leading to that point. With $h_t$ denoting human effort, $w_t$ computational work and $d_t$ material processed, the cumulative account is

$$
\begin{equation}
E_\Phi(G)=\sum_{0\le t<\tau_\Phi(G)}(h_t,w_t,d_t).
\end{equation}
$$

Here $t$ indexes events. Record wall-clock time separately. Include abandoned attempts, discarded branches and work already spent on concurrent tasks. Use an agreed attribution rule if other features are being developed at the same time.

A strategy that fails to reach $G$ within the study budget has an unreached milestone. Report the expenditure incurred and the failure to reach it. Excluding failed runs would favour a cheap strategy that rarely succeeds. If earlier guarantees must survive a later milestone, include them in that milestone. Record regressions after first attainment as well.

The comparison can be repeated for a succession of states without fixing a final product. When author intent changes, identify which revision each claim concerns. Comparing a stricter revised product with an earlier, easier target would confound the cost of change with the cost of the method.

</milestones>
<accounts id="accounts">

## What does energy mean here?

| Account | Observable quantities | What a single proxy misses |
| --- | --- | --- |
| Human effort | Active minutes, sessions resumed, decisions, manual setup, application interactions, corrections and reported mental effort | Reading a familiar sentence and reproducing a race on a device can occupy the same time at very different cost to the author. |
| Computation | Model calls, input and output tokens, cache use, tool time, proof work, test runs and repairs | The same token count can involve different models, contexts and amounts of external computation. |
| Representation | Bytes or tokens authored, retrieved, repeated, decoded and regenerated | Repetition can improve interpretation. A short reference can name a large dependency graph. |
| Waiting | Times a human or dependent process could not proceed, missed deadlines, elapsed time to each milestone | Earlier completion may have no value in an unattended interval. |

These are different units. Information in bits, textual volume, cognitive effort and physical energy are not interchangeable. Measure joules directly if physical energy matters. Otherwise keep separate accounts and state any exchange rates used for a decision. Charging token expenditure both as a cost of representation and again through the price of inference can count the same work twice.

With non-negative charges, cumulative expenditure on a single trajectory cannot decrease. A successful refactor can shrink the stored description and still consume resources. A loop can consume resources forever without improving the product. A finite budget guarantees a bound on the number of steps only with an appropriate charging rule, such as a strictly positive minimum debit per step.

</accounts>
<regeneration id="regeneration">

## When repeated writing becomes quadratic

Let $L_t$ be the description length in the [original A3 assumption](../../../../../archive/metaplanning.md#L53). Suppose that for a fixed horizon of $n$ passes we have

$$
\begin{equation}
\mathbb E[L_{t+1}\mid F_t]\ge L_t+\varepsilon,\qquad \varepsilon>0.
\end{equation}
$$

Suppose also that each pass processes at least the complete current description once. Taking expectations gives $\mathbb E[L_t]\ge \mathbb E[L_0]+t\varepsilon$. Summing those lengths gives

$$
\begin{equation}
\mathbb E[D_{\mathrm{full}}(n)]
\ge n\mathbb E[L_0]+\frac{\varepsilon n(n-1)}{2}.
\end{equation}
$$

This is a lower bound on material processed under two explicit assumptions. It holds even with perfect fidelity. A3 alone says nothing about how much of the description is reread. Its expectation also permits individual shrinking steps and revisits, as [remark 5](../../../../../archive/metaplanning.md#L169) observes. Neither the bound nor monotone spending establishes the stronger A3′ condition on description length.

The observation that an agent often writes one page across very different scopes suggests a different regime. A fixed upper bound on output length rules out sustained positive expected growth of that same length. At most $b$ output units on each of $n$ passes cost at most $nb$ output units. Input context, retrieval, reasoning and failures can still grow. A uniformly short handoff may omit distinctions, or a long, faithful one may be [costly to interpret](03-information-and-recovery.md#absence).

For a persistent representation let $D_0$ include its initial construction and indexing. Count a revision's changed material $\Delta_t$ and the additional material $K_t$ that must be reprocessed, including the work of finding affected dependencies expressed in the same units.

$$
\begin{equation}
D_{\mathrm{incremental}}(n)
=D_0+\sum_{t=1}^{n}(\Delta_t+K_t).
\end{equation}
$$

Bounded expected work in each summand gives linear expected growth after setup. A change to a shared definition, a global consistency check or an incomplete dependency analysis can invalidate that premise.

| Illustrative history | Full description written at each step | Only the new obligation written |
| --- | ---: | ---: |
| Add one unit at each of 10 steps | 55 units | 10 units |
| Add one unit at each of 100 steps | 5,050 units | 100 units |
| Add one unit at each of 1,000 steps | 500,500 units | 1,000 units |

The table isolates writing, assumes an empty initial description and charges nothing for dependency checks. It illustrates the sum on a common sequence of changes. Two real strategies may use different numbers of passes to reach the same milestone.

</regeneration>
<parallel id="parallel">

## What changes when twenty tasks start together?

A one-pass decomposition can be expensive even when no description is ever revised. Suppose each of $m$ self-contained plans repeats a common context of size $B$ and adds task-specific material $U_i$. The aggregate written volume is

$$
\begin{equation}
mB+\sum_i U_i.
\end{equation}
$$

Keeping one shared context and adding a reference of size $r_i$ to each local description costs $B+\sum_i(U_i+r_i)$ to store. If every worker then reads all of $B$, aggregate input processing still includes $mB$. Savings depend on which information each worker can safely omit, what the engine can derive once, and what the runtime can reuse.

Now consider one author reviewing the plans. Under simultaneous starts, unconstrained resources and no intervening dependencies, the last initial result arrives after $\max_i T_i$. Reading all the results serially costs $\sum_i H_i$ plus any work to reconcile them. Reviews may overlap machine work. These quantities describe different demands on the system.

There are two opportunities.

1. **Fewer necessary handoffs.** If a worker can operate on a smaller sufficient description, a larger scope may fit within its effective context. A forced split, two startups and a later integration can sometimes be avoided.
2. **Cheaper parallel work.** Hold the decomposition fixed. Derive local contracts once, give each worker only the relevant evidence, and keep the composition checks explicit. The same number of workers might now consume less aggregate computation.

The requirements can remain unchanged when the planner replaces two assignments with twenty. Human review can be largely independent of that choice **if** the new interfaces and integration obligations are mechanically justified. If each split creates an unresolved product decision, a manual merge or a proof the author must inspect, the saving disappears.

The [original granularity conjecture](../../../../../archive/metaplanning.md#L232) compares correctness pressure with waiting for the slowest branch. Add serial review, context limits and aggregate compute to that comparison. Less compulsory splitting can coexist with more opportunities for useful concurrency. Neither implies a universal optimum.

</parallel>
<waiting id="waiting">

## What is an hour saved worth?

For a single result ready at time $T$ and first needed at time $d$, the direct wait is

$$
\begin{equation}
W_{\mathrm{blocked}}=\max(0,T-d).
\end{equation}
$$

Suppose work begins at 6 pm and the author returns at 9 am. Finishing at 7 pm, midnight or 8 am produces zero direct waiting for that author. Finishing at 11 am costs two hours. If another worker needs the result at midnight, that worker has its own demand time. Lost opportunities to redirect a bad assumption can also matter before the author returns.

The same argument applies over a weekend. It changes the value of speculative execution and duplicate runs. Extra compute can be worthwhile when it protects a deadline or an expensive human session. Advancing a result inside an interval of no demand may save nothing.

Each author intervention also costs something. Separate the effort of resuming the context, discovering the discrepancy, making the decision, communicating it and verifying its effect. If an early review costs $h$ and triggers additional work $c$, compare $h+c$ with the expected future work it prevents, in common units and for the same goal. Batch low-value interruptions when context switching dominates. Invite earlier input where one decision prevents substantial rework. Introducing a new goal changes the comparison.

A process with more voluntary edits can consume less human effort overall. A claim that review is cheaper should survive measurement of those edits, the questions the system asked unnecessarily, and the manual checks still needed for appearance or usability.

</waiting>
<dominance id="dominance">

## When can one strategy be called more efficient?

At the same capability and assurance, a strategy dominates on the chosen accounts if it spends no more on any and strictly less on at least one, with comparable attainment and risk. A reduction in human effort bought with additional compute is a trade to evaluate using the author's priorities. A system unable to reach the target reliably is a poor comparison even if its successful runs are cheap.

For a simple break-even calculation let $F$ be additional setup cost and $s$ the net saving per comparable change after paying for lookup, proofs, revalidation and repair. With constant $s>0$, cumulative savings exceed setup once $n>F/s$. Establishing that $s$ stays positive is the empirical work.

The comparison is between policies. A metaplanner can adopt persistent requirements, selective retrieval and incremental proof reuse. If doing so closes the gap, the result identifies what improved the method. The available argument supports no blanket claim that all metaplanning is less efficient.

</dominance>
</cost-of-change>
