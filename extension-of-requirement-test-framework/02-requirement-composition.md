# 2. Composing requirements

[Previous — User interfaces](01-ui-composition.md) · [Overview](README.md) · [Next — Interaction graphs](03-interaction-graphs.md)

A selection component can satisfy its contract. A wizard can satisfy its contract. We can still connect them so that the wizard advances after updating the wrong selection. What additional fact makes the combined requirement follow?

The answer lies in the **rule of composition**. It determines which state the children share, which outputs become inputs, what runs in what order, and what an observer can see between the steps. Those choices have consequences that neither child could specify alone.

## Three structures with different jobs

| Structure | What a link means | What follows |
| --- | --- | --- |
| Requirement hierarchy | An atomic statement belongs to a larger scope. | The child can inherit entities and assumptions. Its trigger remains its own. |
| Composition of operations | Two operations are combined by a specified rule. | The rule supplies proof obligations for deriving a larger contract. |
| Interaction graph | An action or environmental event can take a state to another state. | A path describes a possible history under the graph's assumptions. |

A parent can contain two requirements that never occur at the same instant. For example, one describes revealing a task list and the other describes choosing from it later. Simply joining their triggers can make the conjunction impossible. A cycle in the interaction graph is also compatible with a tree of requirements.

[Part 1](../testing-thesis.md#L79) already distinguishes inheritance of scope from entailment. The proposed extension gives recurring ways of combining requirements their own explicit laws.

## A contract for one operation

For a pure operation it may be enough to give an input type $I$, output type $O$, precondition $P(i)$ and relation $Q(i,o)$. Where state or effects matter, give the relation enough information to distinguish the behaviours of interest.

$$
P_f(s,i)
\qquad
Q_f(s,i,r,s',\tau)
$$

Here $s$ is the relevant state before invocation, $i$ the input, $r$ the result, $s'$ the state afterwards and $\tau$ the observations made during the operation. Errors and refusals can be legitimate results. State may include a record of pending work or a summary of earlier events if the requirement depends on history.

For instance, two executions can leave the same final record while one publishes twice. A requirement about duplicate publication needs an observation at the publishing or receiving boundary. A requirement about final content alone can use a smaller observation.

A complete account of the contract identifies four further things.

- **State ownership.** Identify the resources the operation reads and may change. State which unrelated facts must survive. This last obligation is the frame condition.
- **Environmental assumptions.** Specify the behaviour needed from storage, clocks, services and scheduling. Separate supplied stimuli from events the external world can choose.
- **Permitted variation.** Specify a unique result where required. Elsewhere constrain the allowed results and any relationships between them, such as fresh identity or retained ordering.
- **Progress.** Specify when an obligation falls due. A rule about what is true if a call returns leaves its termination open. A rule about eventual delivery needs assumptions about retries, availability and observation.

These are semantic distinctions. They need not become mandatory fields on every simple arithmetic requirement.

### State footprints and frame conditions

Writing a preservation clause for every unrelated field couples every operation to the whole application. Instead, give $f$ a **read footprint** $R_f$ and a **write footprint** $W_f$. These name the resources whose values may influence the operation and those it may change. A footprint may depend on the input and prior state. For example, opening row $k$ may change only the disclosure flag for that row.

For a step without interference, let $s[\ell]$ include whether resource $\ell$ exists. One frame rule now covers every resource outside the write footprint.

$$
Q_f(s,i,r,s',\tau)\ \Longrightarrow\
\forall \ell\notin W_f(s,i).\quad s'[\ell]=s[\ell].
$$

Creation and deletion must account for membership as well as the value at a key. A lens can implement a local update by reading and replacing one part of a larger state. Establish that replacement preserves disjoint resources, including when two paths could alias the same storage. The read footprint needs its own justification that varying other resources cannot affect the specified result or effects under the same external inputs.

For a sequence, take the union of the writes along the actual path. To bound the writes before execution, include those of every reachable continuation. In the [compact toolbar](01-ui-composition.md#geometry-as-a-premise-of-composition), opening the menu may write visibility and focus. Selection and pending edits are preserved automatically once that footprint is established. A concurrent change by another participant needs its own transition. The frame rule constrains what this operation can do.

## Sequential composition

Suppose $f$ returns a value $r$ and $g$ consumes $k(r)$, where $k$ is the declared mapping between their interfaces. For every admitted start and every permitted result on the branch that continues, require

$$
P_f(s,i)\land Q_f(s,i,r,s_1,\tau_1)\land \mathrm{continue}(r)
\;\Longrightarrow\;
P_g(s_1,k(r)).
$$

This strengthens the [shared-type argument in Part 2](../testing-thesis-pt2.md#L219). A valid identifier might name an entry that has already been closed. Its type is acceptable, yet a precondition for editing fails. Compatibility can involve both the returned value and the state in which the next operation receives it.

On inputs satisfying $P_f$, the continuing branch with no intervening interference has the following composite relation. Here $z$ is the final result and the dot denotes concatenation of the two traces.

$$
\begin{aligned}
& Q_{g\circ f}(s,i,z,s_2,\tau) \iff \exists r,s_1,\tau_1,\tau_2.\\
&\qquad Q_f(s,i,r,s_1,\tau_1) \land \mathrm{continue}(r)\\
&\qquad {}\land Q_g(s_1,k(r),z,s_2,\tau_2)\\
&\qquad {}\land \tau=\tau_1\cdot\tau_2 .
\end{aligned}
$$

Specify the stopping and alternative branches separately. If a cancellation or an external update may occur between the calls, include that transition and establish the next precondition in the resulting state. If the mapping itself performs work, give it its own contract.

### When continuation is required

Suppose `Choose` permits refusal as well as success. An implementation that always refuses has an outcome for every input and satisfies the implication above every time. It never has to establish the precondition of `Advance`.

Three separate obligations prevent this mistake.

1. **Existence.** Each required starting condition admits a legal execution. Exhibit a reachable start for each required branch.
2. **Compatibility.** Every permitted continuing result establishes the next operation's precondition.
3. **Progress.** Identify the starts and environmental assumptions under which every admissible execution must eventually continue. Require the coordinator to take the next step as well.

For example, let $G$ mean a valid choice on an active wizard, with stable membership, no cancellation and a responsive store. Under the stated scheduling assumptions a model of automatic advancement should establish, for every execution beginning in $G$,

$$
\Diamond\bigl(\mathrm{Chosen}(t)\land\Diamond\,\mathrm{Details}(t)\bigr).
$$

Here $\Diamond$ means eventually on that execution. Both events refer to the same invocation and wizard. A successful trace witnesses possibility. The universal progress claim also rules out perpetual refusal, an operation that never returns and a coordinator that never advances. Specify a deadline separately if one is required. Where refusal is genuinely discretionary, retain it and check its own consequences.

## Worked derivation — choose and advance

Consider a small wizard inspired by [MK5A](../../../../../visaris-worktrees/mk5a-competency/src/components/wizard/wizard.tsx#L63). We want a worker who selects task $t$ within subsystem $b$ to arrive at Details with that same choice recorded. The surrounding state $u$ belongs to another feature.

```text
Before      (Task,    b, previousChoice, u)
Choose(t)   (Task,    b, Some(t),        u)
Advance     (Details, b, Some(t),        u)
```

| Obligation | How it is discharged |
| --- | --- |
| The chosen task belongs to the active subsystem. | Restrict the input to `TaskOf(b)` or check membership when accepting the selection. |
| The selection is stored in the correct instance. | Both operations refer to the same wizard and current subsystem. |
| Advancement is admissible. | The postcondition of `Choose` establishes that the current step has a valid selection. |
| The selection survives advancement. | The frame condition of `Advance` preserves the active subsystem and selected task. |
| Unrelated state is preserved. | Both operations preserve $u$. |

By substitution the final state satisfies the parent requirement. If the selection is later read from a different instance, the second obligation fails. If the subsystem can change between steps, the third obligation needs a stability assumption, revalidation or an explicit recovery branch.

A stronger requirement might say that observers must never see an advanced wizard without a valid selection. That property concerns every observable intermediate state. A final-state calculation alone cannot establish it. Similarly, a requirement that the two updates appear atomic must define who can observe the intermediate state.

This is the value of composition. The selection law and advancement law are reusable. The short argument about shared identity, order and observation belongs to the combined operation.

### Which mistakes can the types exclude?

Type-driven development starts here with a question about the domain. Can a worker ever be on Details without a task belonging to the active subsystem? If the answer is no, one possible representation of the two steps is

```text
TaskStep : (b : Subsystem) → Option (TaskOf b) → Wizard
Details  : (b : Subsystem) → TaskOf b → Wizard
```

With these as the only constructors and membership established at the boundary, a missing task or one belonging only to another subsystem cannot be used to construct Details. Changing subsystem requires establishing membership again or returning to a step that permits an empty selection. This representation assumes a stable catalogue. If membership can expire, the guarantee needs a catalogue revision or a rule for revalidation.

Two mistakes remain easy to make. The implementation could pick a different valid task in the same subsystem. It could also stay on the task step forever. Both results have type `Wizard`. Proving only that *whenever* Details opens it contains a valid task would even accept the second implementation vacuously. The combined law must require the transition on an eligible choice and preserve the identity of the chosen task.

This distinction guides the [division of work in Forge](04-forge-orchestration.md#type-driven-and-test-driven-development-across-agents). The planner can state the law before anyone chooses a production representation. An implementer can use stronger types to discharge part of it. Reviewers can then ask which obligations the types actually settle and which still need a proof over operations or an observation of the running target.

## Other composition rules

| Construction | What can be derived | What still needs justification |
| --- | --- | --- |
| Independent product | Combine actions and observations with their owners preserved. | Shared resources, conflicting writes, interference and ordering visible outside the pair |
| [Conditional](#encoding-guards-in-requirements) | Establish the parent law on each branch. | The decision uses available evidence, covers the original domain and respects priority where guards overlap. |
| Keyed collection | Lift a child law to each key. | Key uniqueness and lifetime, removal, reordering and any aggregate constraint |
| Restriction | Narrow the set of admitted actions. | Preservation of required actions and a specified route out of the restriction |
| Alternative | Admit a stated family of valid results or realisations. | The common law holds for every permitted alternative, including exceptional paths. |
| Refinement | Reuse a common contract through a more specific representation. | Supported inputs remain accepted and concrete outcomes map to permitted abstract outcomes. |

For an independent product, a sufficient test for absence of resource conflicts is

$$
W_x\cap(R_y\cup W_y)=\varnothing
\quad\land\quad
W_y\cap(R_x\cup W_x)=\varnothing .
$$

Check both directions throughout the admitted interleavings. Two functions writing different records may still allocate from one counter, compete for a quota or publish to a shared ordered stream. Account for those effects in the footprints and justify which orderings observers may distinguish. Overlapping operations can also commute, but need a separate argument.

## Encoding guards in requirements

Suppose the wizard must record every eligible choice, advance automatically for a single eligible task and otherwise wait for **Next**. A worker selects a task from a list of three. Turning the condition for automatic advancement into a precondition for accepting a choice would silently drop the obligation to record it.

**A guard partitions an existing obligation. It cannot decide which inputs the obligation covers.** First state the supported histories and required behaviour independently of the proposed guard. A history $h$ in the domain $D$ includes the current input and state. Let $R$ be the parent contract, including effects, preservation and progress where required. The requirement fixes when each outcome is allowed. Implementations remain free to realise that behaviour without an explicit branch.

For a proposed branch $S$, write $wp(S,R)(h)$ for the [weakest precondition](https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD472.html) under which executing $S$ from $h$ guarantees $R$. For a terminating pure operation this reduces to checking its result against the required relation. Given a total, pure Boolean guard $G$ with access to observation $O(h)$, require both implications for every $h\in D$.

$$
\begin{aligned}
G(O(h)) &\Longrightarrow wp(S_1,R)(h),\\
\neg G(O(h)) &\Longrightarrow wp(S_0,R)(h).
\end{aligned}
$$

An early return, refusal or silent discard is itself a branch with a result and effects to justify. If evaluating the condition reads a live service or changes state, model that step explicitly. A fact learned before an intervening update needs a stability argument or a fresh observation at the point of use.

Splitting control flow so that each function contains at most one binary decision makes these obligations easy to locate. It leaves open whether the decision is needed. If $S_0$ already establishes $R$ on all of $D$, the author of a shortcut $S_1$ only needs to justify when it is safe to take it. A missed opportunity to save work is permissible unless cost or timing is itself required.

### How much must a guard know?

Let $A_R(h)$ contain the branch choices that satisfy the parent contract at $h$. A guard that observes only $o$ must make the same choice for every history producing $o$. Its available choices are therefore

$$
\operatorname{Safe}_O(o)=
\bigcap_{h\in D\,:\,O(h)=o} A_R(h).
$$

This gives a requirement type for the decision. Here `ReachableObservation` contains just the values of $O$ that occur on $D$.

```text
Allowed(h, b) = wp(branch(b), R)(h)

Guard = (o : ReachableObservation) →
          { b : Bool | ∀ h : D. O(h) = o ⇒ Allowed(h, b) }
```

The guard chooses a branch from the information it has. The proof ranges over everything it might be missing. The selected branch may perform further work using its own declared inputs. A sound guard must choose from the intersection, since choosing outside it violates the obligation on some compatible history. Conversely, any total implementation choosing inside it satisfies both implications.

| Choices left at $o$ | Consequence |
| --- | --- |
| Both | Either branch is correct. The specification gives the implementation a choice. |
| One | That branch is forced for this observation. |
| None | No guard using only $o$ can select between these branches correctly. |

In the last case, first check whether some history admits neither branch. That calls for a different operation or resolution of a conflicting requirement. Otherwise, for two branches there must be two indistinguishable histories forcing opposite choices. Those histories identify precisely what information is missing. A new observation can separate them, or a third operation might work in both. The type states the obligation even when finding an executable decision is difficult.

When the requirement fixes a unique answer at each history, the intersection is nonempty exactly when equal observations imply equal answers. This recovers the [UI factorisation argument](01-ui-composition.md#what-it-means-for-two-interfaces-to-be-the-same) and the [condition for a harness to decide a claim](03-interaction-graphs.md#deriving-an-observability-requirement).

An optional shortcut can require less information. Suppose $S_0$ always works and $P(h)$ says that $S_1$ would also work. The most permissive safe guard using $O$ is

$$
G_P(o)\iff \forall h\in D.\quad O(h)=o\Longrightarrow P(h).
$$

Any guard implying $G_P$ is sound for the shortcut. If the guard declines, the fallback still works. **Taking the fallback supplies no proof that the shortcut would have failed.**

## When a guard becomes an accidental specification

Consider a small state-based conflict-free replicated data type (CRDT). Two replicas start at zero. Each increments only its own component, never resets it and merges received states by taking the maximum in each component. A reader displays the sum.

$$
x=(a,b)\in\mathbb{N}^2,\qquad
x\sqcup(c,d)=(\max(a,c),\max(b,d)),\qquad
v(x)=a+b.
$$

A negative component is unrepresentable in this domain. Validate incoming values when constructing the state. Duplicate delivery is a perfectly ordinary history. The merge law $x\sqcup x=x$ already handles it. Neither fact requires a new branch in the merge.

Suppose an agent adds `if incoming == local then return local`. For the pure merge this is a redundant optimisation. A later agent might infer that equal displayed counts identify duplicates and simplify the store to keep only the count. Every immediate read after saving and reopening could still be correct. The defect appears when another component synchronises that restored state.

Let $p=(1,0)$ and $q=(0,1)$ arise from two disconnected replicas incrementing once each.

| History | Counts available to a merge of totals | Required count after merge |
| --- | --- | --- |
| Receive a copy of $p$ at $p$ | $(1,1)$ | $v(p\sqcup p)=1$ |
| Receive the independent update $q$ at $p$ | $(1,1)$ | $v(p\sqcup q)=2$ |

No function of those two totals can answer both questions. The display projection loses exactly the distinction a later merge needs. Even replacing the merge with scalar maximum would preserve associativity, commutativity and idempotence. Both replicas could converge on the same wrong answer. The independent requirement that both contributions survive is essential.

The risk across successive edits is that a later agent reads an implementation shortcut as a domain rule. The early return preserves the pure result. It says nothing about the adequacy of a smaller stored representation or whether a receiver may skip an acknowledgement. A representation change must preserve the required observations through subsequent operations, including those owned by another component. [Chapter 4](04-forge-orchestration.md#reviewing-the-reason-for-a-guard) applies this distinction in review.

### Deriving the skip condition

For the pure result $z=x\sqcup y$, let $x$ be local, $y$ incoming and $\sqsubseteq$ the componentwise order. Substituting each proposed result into the law gives the following conditions.

| Branch | Exact condition for correctness |
| --- | --- |
| Return $x$ | $x\sqcup y=x$, equivalently $y\sqsubseteq x$ |
| Return $y$ | $x\sqcup y=y$, equivalently $x\sqsubseteq y$ |
| Compute $x\sqcup y$ | Every admitted pair |

Choosing between the first two alone fails for concurrent increments. Neither replica dominates the other. Even complete knowledge of both vectors cannot make either return correct.

Now allow the full merge as the fallback. Suppose the guard sees only the totals $(a,b)$, while the merge still has both vectors. For any $b>0$, the disconnected history $x=(a,0)$ and $y=(0,b)$ is possible. Returning $x$ loses $b$ contributions. For $b=0$, non-negativity forces $y=(0,0)$, so returning $x$ is sound. **The most permissive safe skip condition using only the totals is that the incoming total is zero.**

At totals $(1,1)$ the guard cannot tell whether a merge would change the state. It can still choose to merge. Discarding the vectors from storage would remove the very fallback that made this limited observation sufficient. If the surrounding protocol also requires an acknowledgement, justify skipping the state calculation separately from sending that acknowledgement.

## What structural induction establishes

Let $D$ be a language generated by primitives and constructors. Let $H(d,c)$ mean that the description $d$ satisfies a chosen property in admissible context $c$. The property could concern action routing, geometry, resource ownership or compatibility with a downstream decoder.

For each constructor $K$, establish a preservation rule of the form

$$
\mathrm{Side}_K(c,d_1,\ldots,d_n)
\land \bigwedge_i H(d_i,c_i)
\;\Longrightarrow\;
H(K(d_1,\ldots,d_n),c).
$$

The rule explains how the parent supplies the child contexts $c_i$ and ensures they are admissible. For example, a layout allocates space to a child, a scope introduces a fresh selection, and a modal restricts actions in the background. Explicit context makes it possible to reason compositionally even when a parent legitimately changes a child's behaviour.

If every primitive satisfies the property and every constructor preserves it, structural induction establishes it for all well-formed terms meeting the side conditions. Each new term still needs its particular side conditions discharged. Checking a handful of constructor instances only supplies evidence for those instances.

A second induction can range over **histories**. Establish an invariant at initialisation and show that each admissible transition preserves it. This covers arbitrarily long legal histories in the model. The [feedback compatibility proof](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-8/feedback-client/Compatibility.fst#L82) illustrates this shape of argument for emitted reports. The [accompanying account of the native observations](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-8/feedback-client/README.md#L19) explains why a native string-length disagreement can coexist with a model proof.

## Platform interpretations and the limits of a shared generator

Let $R$ be the shared requirement and $R_P$ its refinement on platform $P$. Give each platform a mapping from user intents to permitted concrete procedures and from concrete observations back to the common vocabulary. For every supported intent require a realisation. Every permitted realisation must preserve the shared law, including progress where promised.

For example, a web toolbar and a folded mobile menu can each realise **Export**. Opening the menu is a platform-specific step. If it also clears the selection, that effect is visible to the common requirement and cannot be discarded during comparison.

This separates three arguments.

1. The common and platform-specific laws are compatible, and the model preserves them under composition.
2. The extraction, generator and bindings preserve the distinctions made by the laws.
3. The independently implemented operations and their actual connections satisfy those laws for the claimed domain.

A verified generator can strengthen the second argument. A closed, checked description language can strengthen the first. The third still requires a correspondence argument or independent observations of the relevant target.

A useful check of the specification itself is to ask which wrong compositions would escape it. Consider the [Project and Completed example](../testing-thesis-pt2.md#L153). Exchanging both the read and write bindings of the two switches can preserve every local round trip from symmetric defaults. Turn on Project alone and inspect the wizard to find out whether the intended step actually appears.

[Chapter 3](03-interaction-graphs.md) turns these contracts into executable procedures while keeping the expected behaviour independent of the implementation.
