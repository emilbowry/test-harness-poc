<checking-a-plan id="checking-a-plan">

# 2. Checking a decomposition

[Previous — What the author reviews](01-author-feedback.md) · [Overview](README.md) · [Next — Recovering the relevant information](03-information-and-recovery.md)

**Can every task satisfy its acceptance criteria while the product violates the parent requirement?**

Consider two assignments. One worker selects a valid task. Another displays the details of a valid task. A worker selecting B and seeing A satisfies both local descriptions. The [wizard example](../02-composition.md#shared-witness) exposes exactly what went missing when the work was divided. The choice, selection and details must refer to the same task in the same interaction.

The information lost in a handoff can be a relationship between two perfectly preserved pieces of information.

<decomposition id="decomposition">

## Apply the defect question to the plan

For a fixed revision let $R$ be one reviewed product obligation, $A$ the agreed environmental assumptions, $C_i$ the local promises made by the tasks, and $J$ the conditions connecting their results. Let $M$ range over candidate systems, including the histories they can produce. Ask whether

$$
\begin{equation}
\forall M.\quad
A(M)\land J(M)\land\bigwedge_i C_i(M)
\;\Longrightarrow\; R(M).
\end{equation}
$$

The planner can search in the opposite direction.

$$
\begin{equation}
\exists M.\quad
A(M)\land J(M)\land\bigwedge_i C_i(M)\land\neg R(M).
\end{equation}
$$

A witness identifies a gap in the proposed guarantees. It need never be implemented. If the only reason the implication holds is that the children cannot coexist, the plan is unusable. Check joint realisability, the reachability of promised scenarios and the discharge of each assumed input by a producer or the environment.

$J$ is a claim to establish during composition. Writing “both refer to the same task” into the plan merely locates the obligation. The integration check has to trace the chosen identity through to the details that actually appear.

This extends the [search for a defective implementation that passes its tests](../test-classes-and-defect-detection/03-complete-test-classes.md#completeness). There are two separate implications to earn.

1. The available evidence establishes the relevant task and integration promises within its stated scope.
2. Together those promises entail the parent obligation.

Four boundary counts can settle the eligibility decision under [verified assumptions about the classifier](../test-classes-and-defect-detection/03-complete-test-classes.md#four-counts). The same four calls establish little about which revision the receiver sees. A proof of the second implication cannot turn a sample supporting the first into a universal guarantee.

</decomposition>
<submission id="submission">

## The missing relationship can determine the interface

Take the [trial submission](../experiment/requirements.md#dispatch). Divide the work among an editor, a sanitiser and a transport. Each can meet a plausible local promise.

| Assignment | Local promise | A result that can still go wrong |
| --- | --- | --- |
| Editor | Present the latest raw spelling. | Replace the only stored revision when the worker edits again. |
| Sanitiser | Trim the supplied spelling correctly. | Receive the latest draft when asked for a previous submission. |
| Transport | Encode the supplied clean string exactly once. | Faithfully transmit the clean value for the wrong revision. |

Suppose a worker enters `" a "`, activates Submit, then edits the form to `"b"` before a deferred encoder reads the draft. An implementation reading the current editor can send `"b"`. All three local promises hold. The required observation at the receiver is `"a"`.

The [payload law](../experiment/variables.md#payload-type) supplies the missing dependency. If $e_s$ is the revision captured at submission $s$, then for a reception $r$ of that submission,

$$
\begin{equation}
\mathrm{decodedText}(r)=S(x(e_s)).
\end{equation}
$$

An implementation could pass an immutable value, retain a revision reference or encode at activation. The plan can leave that choice to the implementer. It has to establish the association between activation and reception. A direct call of the sanitiser and a separate successful request from a different fixture cannot establish it.

A second history supplies the complementary constraint. When the attempt fails before any further edit, the editor must retain `" a "`. Retaining just the clean value would lose evidence necessary for recovery. The same binding therefore tells the planner what can be shared and what must survive separately.

</submission>
<two-directions id="two-directions">

## Check what the plan adds as well as what it loses

The [original warning about agreement](../../../../../archive/metaplanning.md#L97) applies when a plan, its tests and its reference implementation all descend from the same interpretation.

| Challenge | Discovery | Consequence |
| --- | --- | --- |
| Supply a system that fulfils every task promise and sends the wrong draft. | The proposed decomposition admits a forbidden result. | Recover the binding and test the integrated history. |
| Supply an observation retaining the previous error with Retry unavailable. | A judge requiring clearing rejects a permitted result under the original trial. | Repair the judge or obtain an explicit change to the product requirement. |
| Remove one condition and observe no change in the combined law. | Another condition may already imply it. | Seek an implication proof or a distinguishing history before calling it redundant. |

A particular implementation may choose to clear the error. A judge claiming to represent every permitted implementation must respect the other choice too. This distinction between [implementation refinement and faithful interpretation](../../extension-of-requirement-test-framework/05-derivation-and-reconciliation.md#permitted-variation-and-implementation-choices) is essential when accepting independently authored plans.

For every accepted revision of a plan, check the relevant promises against the reviewed product obligations. A proof can be reused transitively when its assumptions and bindings remain established. We can discard the plan's narrative once its useful dependencies, evidence and unresolved claims have durable homes.

For the part covered by a sound acceptance argument, a less reliable planner can generate additional rejected attempts without weakening the guarantee of an accepted result. This is why the original contraction question can affect cost and completion rate even where correctness is settled independently. Outside that scope, drift can still produce accepted defects.

</two-directions>
<dependencies id="dependencies">

## Which work can start earlier?

The [original operator](../../../../../archive/metaplanning.md#L28) moves a task earlier when its dependencies permit it. An edge can refer to several different obligations.

| Dependency | Example | When it matters |
| --- | --- | --- |
| Behavioural | The request must carry the clean spelling of the captured revision. | During execution of the product |
| Development | A transport author needs a stable definition of the value supplied. | Before relying on that interface |
| Verification | The client and receiver must demonstrate the same submission identity. | Before accepting the integrated claim |

A reviewed contract for `Payload(e)` can let the transport author start before the sanitiser exists. A model value suffices for some local work. The real client must still be shown to supply the value for $e$. A contract can remove the need to wait for a particular implementation while preserving the other dependencies.

There are consequences for the three structures in the earlier analysis. The [requirement hierarchy](../02-composition.md#order) binds scope. The [interaction history](../../extension-of-requirement-test-framework/03-interaction-graphs.md#from-one-call-to-a-procedure) orders occurrences. The development graph orders work. None can be obtained by copying the indentation or sibling order of another.

A conservative test for independent effects is to establish that neither task writes a resource the other reads or writes, with all relevant effects included and no further ordering or shared invariant. [Read and write footprints](../../extension-of-requirement-test-framework/02-requirement-composition.md#state-footprints-and-frame-conditions) help express that claim. A shared file, migration, identifier allocator or unmodelled service can invalidate an inference based on product clauses alone. Conversely, one shared requirement can support independent implementations on three platforms.

Tests and past conflicts can suggest missing edges. A quiet history of test runs supplies limited evidence about an untried interleaving. [Conjecture 1 and remark 6](../../../../../archive/metaplanning.md#L225) still require a trustworthy dependency order to claim maximum available parallelism. We can justify individual improvements without establishing that no more exist.

</dependencies>
<speculation id="speculation">

## A contract and a prediction buy different things

An agreed interface is one reason to start early. Another is to predict an interface that has yet to be agreed. Only the second requires a bet on that decision.

For example, a transport worker could assume that Retry reuses a submission key. If the eventual rule agrees, validate that assumption at the binding and retain the work. If it differs, revisit the affected code and evidence. A speculative implementation has no authority to decide the replay policy.

Let $p$ be the probability that the work remains admissible once its dependency is known. Let $V$ be the value of waiting avoided on success, $L$ the additional repair cost on a miss and $C$ the extra cost incurred in either case. In comparable units, the simplest expected benefit is

$$
\begin{equation}
pV-(1-p)L-C.
\end{equation}
$$

Estimate $p$ against the actual acceptance condition. Many textual differences can all preserve the required behaviour. A single changed identity can invalidate an otherwise identical result. This gives [conjectures 3 and 4](../../../../../archive/metaplanning.md#L250) an operational interpretation. Track severe repair cases separately and retain the dependency check even when nearly all predictions survive.

If the author is away for the weekend and neither a downstream task nor a deadline depends on the earlier result, $V$ may be close to zero. The [cost of a development history](04-cost-of-change.md#waiting) depends on when its results become useful.

</speculation>
</checking-a-plan>
