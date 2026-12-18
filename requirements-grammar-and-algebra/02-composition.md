<requirement-composition id="requirement-composition">

# 2. Composing requirements

[Previous — From a sentence to an obligation](01-grammar.md) · [Overview](README.md) · [Next — Deriving experiments and evidence](03-generation.md)

Suppose two checks have established that the wizard contains a selection and that it displays the details of a task. To establish that the worker is looking at the task they chose, we need to know which task each check was about.

That observation gives us a starting point for the algebra. A requirement introduces bindings, imposes a constraint and makes the relevant bindings available to other requirements. We can perform all three operations at every level of the tree.

<basis id="basis">

## A small basis

Take typed values, equality, propositions, and ordinary data such as finite sequences as available. In a context $\Gamma$ we use three familiar constructions.

| Construction | Reading | Use in a requirement |
| --- | --- | --- |
| $\prod_{x:A}B(x)$ | For each $x$, supply evidence of $B(x)$ | Every applicable edit has a correct decision. |
| $\sum_{x:A}B(x)$ | Supply $x$ together with evidence of $B(x)$ | Identify the attempt and establish that the reply belongs to it. |
| $\{x:A\mid P(x)\}$ | Retain the values of $A$ satisfying $P$ | Select the occurrences attributable to one submission. |

A product with constant result type gives a function. A sum whose second component has constant type gives a pair. A refinement can be understood as a value with evidence of a proposition, with the evidence erased where appropriate. A dependent sum over a Boolean can encode two alternatives. These are useful ways to factor the interpretation. We make no claim that this is a minimal foundation for type theory.

The domain still has to define what an edit, an attempt, a time point or an independently received message means. Recurring behaviour can require inductive histories and progress arguments. A short list of type constructors does not settle those questions.

</basis>
<tree-rule id="tree-rule">

## One rule for a tree

Fix an environment and a history $h$. Where a requirement compares several executions, $h$ can be a named tuple of histories with their relationship specified. For a requirement $r$ in context $\Gamma$, define the following families.

| Symbol | Meaning | Supplied by |
| --- | --- | --- |
| $M_r(h,\Gamma)$ | Applicable matches, including bindings and their lifetime | Subject, enclosing context and modifier |
| $W_r(h,\Gamma,a)$ | Candidate witnesses for match $a$ | Types of the participating variables |
| $L_r(h,\Gamma,a,w)$ | Local obligation for the proposed witnesses | Action invariant and any relationships owned by this node |
| $\Gamma'$ | $\Gamma$ extended by the bindings in $a$ and $w$ that the node exports | Declared scope and dependencies |

The proposed evidence type of the subtree is

$$
\begin{equation}
\boxed{
\llbracket r\rrbracket(h,\Gamma)=
\prod_{a:M_r(h,\Gamma)}
\sum_{w:W_r(h,\Gamma,a)}
\left(
 L_r(h,\Gamma,a,w)
 \times
 \prod_{c\in\operatorname{Children}(r)}
 \llbracket c\rrbracket(h,\Gamma')
\right).
}
\end{equation}
$$

Read it from the outside in. For every match, establish the witnesses, the local law and every child's obligation in the extended context. A leaf has a trivial empty product of children. A node that needs no new witness can use the unit type. A purely structural root can also use the trivial local law.

The following details determine whether this rule is sound for a particular specification.

- **Keep the trigger independent of the result.** An edit activates the eligibility rule even if the form produces no decision. Putting “edits for which the implementation decided” in $M_r$ would admit perpetual silence.
- **Bind actual occurrences to the history.** A mathematical value such as the trimmed spelling can be calculated. A witness for a received request must designate a reception in $h$. An expected request constructed by the checker cannot discharge that obligation.
- **Quantify every occurrence that matters.** Finding one correct request leaves a second incorrect request possible. A rule requiring exactly one must also constrain the entire relevant request set. Requiring a distinct reply per attempt needs the corresponding identity constraint.
- **Preserve the supported domain.** An empty match set makes the product trivial. Separately require reachability for promised cases and progress for promised consequences. A branch that a test never reached remains unexercised.

For system conformance, take the product over the supported environments and all their admissible executions of the target. Include stuck and infinite executions when examining progress. A test usually supplies evidence for a small part of that product.

The notation describes what counts as evidence. It does not assume that every witness can be found by an executable search. The distinction matters for both generation and formalisation in F*.

<nested-clause id="nested-clause">

### Applying the rule to a nested clause

In [requirement 2](submission.md#pending), each match supplies a form $f$, submission $s$ and pending interval $I$. Let $D(f,s,t)$ mean that the pending indication is present at point $t$. Let $A(f,I)$ contain all repeated activation attempts on that form during the interval. Let $N(s,e)$ count additional requests for $s$ attributable to attempt $e$ through its observation boundary.

For each such match the combined obligation reduces to

$$
\begin{equation}
\left(\forall t\in I.\ D(f,s,t)\right)
\quad\land\quad
\left(\forall e\in A(f,I).\ N(s,e)=0\right).
\end{equation}
$$

The first conjunct belongs to the parent. The second is its child's obligation after importing the interval. A quiet interval can settle the first without exercising the second. A missing pending indication violates the first even if the form correctly suppresses every duplicate. We can derive those two challenges simply by varying one conjunct at a time.

</nested-clause>
</tree-rule>
<shared-witness id="shared-witness">

## What makes a parent stronger?

Consider one completed wizard interaction $u$ with exactly one current selection and one task on the details screen. Suppose both must belong to the active subsystem. Let $T$ be its set of tasks.

The two independent checks can establish

$$
\begin{equation}
\left(\exists t\in T.\ \operatorname{Selected}(u,t)\right)
\land
\left(\exists v\in T.\ \operatorname{Displayed}(u,v)\right).
\end{equation}
$$

The parent requires

$$
\begin{equation}
\exists t\in T.\quad
\operatorname{Selected}(u,t)\land\operatorname{Displayed}(u,t).
\end{equation}
$$

| Selected | Displayed | Valid selection | Valid details | Shared task |
| --- | --- | --- | --- | --- |
| A | A | Pass | Pass | Pass |
| A | B | Pass | Pass | Fail |
| B | A | Pass | Pass | Fail |
| B | B | Pass | Pass | Pass |

The entire additional constraint comes from binding $t$ once. In the tree rule, $w$ contains that task and both children refer to it through $\Gamma'$. If the worker's initiating choice is known, bind that value as well. Otherwise selecting and displaying the same wrong task could still pass.

Independent testability means we can supply a child's declared inputs and check its relation on its own. In the combined experiment we must establish that the inputs came from the right source. Two successful fixture runs alone leave that connection open.

In particular, a parent needs its own law and every applicable child law to hold in the **same bound context**. A demonstrated violation of one suffices to refute that instance. A collection of passes for unrelated instances cannot establish it. If the missing fact is the connection itself, the combined judgement stays unresolved until we have evidence for that connection.

The identity

$$
\begin{equation}
\forall x.\ \big(P(x)\land Q(x)\big)
\iff
\big(\forall x.\ P(x)\big)\land\big(\forall x.\ Q(x)\big)
\end{equation}
$$

allows two universal checks over the same domain to run separately. Distributing an existential in the same way can lose a shared witness, as the wizard illustrates. This gives a criterion for splitting a composite check while retaining its meaning.

<hierarchy id="hierarchy">

### A test for a useful hierarchy

Let $F$ be the conjunction of the obligations obtained by checking the children independently, retaining the relevant assumptions and giving each its own witnesses. Let $P$ be the parent contract, including its children. First establish that $P$ is satisfiable and that $P\Rightarrow F$ under the proposed interpretation. Then seek

$$
\begin{equation}
\exists h.\quad F(h)\land\neg P(h).
\end{equation}
$$

The second row of the table is such a witness. A generator can use it to challenge the parent check. A reviewer can ask what additional observation distinguishes that row from the first.

If $F\Rightarrow P$ can also be established, flattening preserves the behavioural constraint under those assumptions. A grouping can still name a useful abstraction or record a theorem derived from the children. For a parent presented as an additional product guarantee, ask the author which history it is intended to exclude. Do not invent a restriction to justify the grouping.

There is a related check for a sibling. Can all the others hold while this one fails? Failure to find a counterexample leaves the question open. A proof of entailment can justify deriving a check from the other laws. The [canonicalisation example](03-generation.md#canonicalisation) illustrates why a derived property can remain worth exercising.

</hierarchy>
</shared-witness>
<order id="order">

## Where order comes from

The child product is indexed by stable identities. Reordering a finite product gives an equivalent collection of evidence by reindexing its components. Reference resolution uses the same definitions and bindings after renumbering. Consequently a permutation of siblings preserves satisfaction, provided the subtrees stay under the same parent and their definitions and references are unchanged.

That principle is compatible with a great deal of ordered behaviour.

| Source | Relationship expressed | What follows |
| --- | --- | --- |
| A dependent variable | The length predicate consumes the trimmed spelling of edit $e$. | The decision depends on that spelling, regardless of how a client computes it. |
| An additional requirement | Every confirmation has an earlier successful acknowledgement for the same attempt. | A premature confirmation violates the contract even if success arrives later. |
| A modifier | An edit activates a decision due at a specified observation point. | An unrelated earlier decision cannot discharge the new obligation. |
| The hierarchy | An enclosing request binds an attempt and its lifetime. A child event must occur within that scope. | A matching event from a different request or outside the lifetime cannot supply the witness. |

There are three different questions here. Which values determine an answer? In what order must occurrences appear? Which occurrence caused a consequence? The same example can require answers to all three.

<length-decision id="length-decision">

### Deriving the decision from the tagged sentence

For the edit $e$ in [requirement 1](submission.md#decide), let $x=\operatorname{raw}(e)$. The action `strip` defines $S$ as removal of U+0020 from the two ends. The family exported by `clean` is $\operatorname{Clean}(e)=\{y\mid y=S(x)\}$. The [definition of `gate`](01-grammar.md#vocabulary), referenced by `variable_2` of `classify`, consumes that family and constrains the eligibility decision $b$ for $e$.

$$
\begin{equation}
\exists y.\quad y=S(x)\ \land\
\left(b\iff 1\leq\operatorname{scalarLength}(y)\leq5\right).
\end{equation}
$$

Substitution gives

$$
\begin{equation}
b\iff 1\leq\operatorname{scalarLength}(S(x))\leq5.
\end{equation}
$$

For `" hello "` the answer is true. A client might scan once and never store $y$. The specification gives us no reason to require an intermediate allocation or a particular function call.

This is also an ordinary derivation of relational composition. For $R(x,y)$ and $Q(y,z)$,

$$
\begin{equation}
(Q\circ R)(x,z)\iff \exists y.\ R(x,y)\land Q(y,z).
\end{equation}
$$

The two conjuncts commute. **The direction of the dependency survives because the same $y$ occupies the output of one relation and the input of the other.** Exchanging their positions on the page preserves the formula. Replacing $y$ with $x$ in the length check changes it.

For an effectful operation, include the appropriate prior and successor states, outcomes and trace segments in these relations. If interference can occur between two operations, the intervening transition also belongs in the relation. Establish that every permitted continuing outcome supports the next operation and that required continuations are taken. The [sequential composition argument](../extension-of-requirement-test-framework/02-requirement-composition.md#sequential-composition) develops these conditions.

</length-decision>
<required-history id="required-history">

### Deriving a required history

Suppose each valid submission must lead to an attempt and every successful acknowledgement must lead to a confirmation. The two statements leave open whether any acknowledgement arrives. A generator may arrange a successful reply in an environment it controls. It still has to establish that the client received it and reacted appropriately.

To require that confirmation can occur only **after** success, add a further obligation.

> When the form displays a confirmation, the form shall have received a successful acknowledgement for the corresponding attempt.

For every confirmation occurrence $c$ require

$$
\begin{equation}
\exists a.\quad \operatorname{Success}(a)
\land \operatorname{attempt}(a)=\operatorname{attempt}(c)
\land a\prec c.
\end{equation}
$$

This rules out a premature display. It would also hold if the form never confirmed anything. The obligation in the other direction supplies progress. Both are independently reviewable. A single successful walkthrough is useful evidence for only the ordering it actually exercised.

</required-history>
<orders id="orders">

### More than one admissible order

For two rapid activations, a fault can depend on whether the second activation precedes the first render of a pending state. For a late reply, a useful history might require

$$
\begin{equation}
\operatorname{Issue}(a)\prec\operatorname{Timeout}(a)
\prec\operatorname{Issue}(b)\prec\operatorname{Success}(b)
\prec\operatorname{LateFailure}(a).
\end{equation}
$$

Here $a$ and $b$ are different attempts for the same logical submission. These edges constrain a possible history for an experiment. They do not require every worker to encounter a timeout. Unmentioned events can interleave where the other laws permit. A test may control some edges and merely observe others.

</orders>
<sibling-position id="sibling-position">

### When to revisit sibling order

Keep sibling position in reserve. To justify giving it semantics, supply two intended obligations with distinguishable consequences, show how the present language collapses them under every adequate use of the existing constructions, and show what an ordering rule would recover. A shorter spelling for a relationship already expressible is an authoring convenience. That is a separate design question.

The trimming example fails this test for extending the grammar. The value dependency already expresses the difference. The acknowledgement example also fails it. An earlier occurrence with a matching identity can be required directly. There is currently no identified need to interpret document order as behaviour.

</sibling-position>
</order>
<other-constructions id="other-constructions">

## Which other constructions survive factoring?

| Familiar construction | Interpretation in the small basis |
| --- | --- |
| Conditional obligation | Restrict matches to the predicate. State the other branch separately if required. |
| Alternative result | A witness tagged by its permitted alternative, with the corresponding invariant. |
| Selection | For each candidate, membership in the observation is equivalent to qualification. Order and multiplicity need their own laws if consequential. |
| Isolation and preservation | Equality of a declared projection across two related states or histories. Include resource membership where deletion matters. |
| Exactly one | Exhibit a matching occurrence and require every other match to have its identity. |
| Invalidation | Exclude all later uses related to the retired identity within the specified lifetime. |
| Repetition | Quantify over a type of finite paths constructed from legal transitions. State progress separately if an infinite path would be a violation. |
| Parallel participants | Constrain projections of the same history and their shared effects. Independent executions can instead be paired under declared environmental conditions. |
| Platform refinement | Supply a realisation for each supported intent and require every permitted realisation to project to an allowed common behaviour. |

The aim is to reuse the same binding and constraint rules. A proposal that hides the whole application's behaviour inside an opaque predicate would make the table easy to satisfy and leave the [test generator](03-generation.md) with little to work from.

</other-constructions>
</requirement-composition>
