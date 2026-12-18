# 5. Deriving requirements, specifications and tests

[Previous — Requirements and testing in Forge delivery](04-forge-orchestration.md) · [Overview](README.md)

Consider a requirement for a worker choosing a username.

> When password creation returns a chosen username and its case-folded alias, the confirmation shall show the username with its original case.

An author proposes the following test.

```typescript
const first = token({
    preferred_username: "lee.α",
    name: "Lee.Α",
    email: "lee@example.test"
})
assert.equal(displayName(first), "Lee.Α")
assert.equal(displayName(token({
    preferred_username: "Lee.1",
    name: "An unrelated name"
})), "Lee.1")
```

Which part of the requirement explains the second assertion? Which part of the test establishes that the worker saw a confirmation? If we replaced the implementation tomorrow, what would we need to retain from these examples?

We can work from the requirement towards a type, a law and a generated procedure. We can also work back from each fixture, assertion and production interface to the obligation that would justify it. The two investigations can proceed together. A discrepancy can expose a missing requirement, an assumption in the formalisation, a weak test or a genuine limitation of the proposed implementation.

The earlier chapters describe how to [compose requirements](02-requirement-composition.md), [execute operations together](03-interaction-graphs.md) and [compose evidence](03-interaction-graphs.md#composing-evidence). A fourth activity is useful even before there is a target to run. **Derive and reconcile the specifications of the same behaviour.**

## Reading a test backwards

Suppose `name` carries the chosen username and `preferred_username` carries its case-folded alias. We have already made a claim about the binding. The field names alone cannot establish it.

Under that interpretation, the first assertion asks for the original spelling when the two values are related by case folding. To use the fixture we need to establish that the spelling is permitted and that the assumed folding rule produces the supplied alias. The email may be needed to construct the token. The confirmation requirement gives it no role in choosing the spelling.

The second fixture supplies two unrelated names. It lies outside the proposed relationship between the fields. Perhaps another requirement describes how to choose a display name when the fields disagree. Perhaps `name` has a different meaning in this token. The assertion gives us a concrete question to take back to the requirements. Adopting its expected answer as a general fallback rule would settle that question without examining it.

There is a further gap common to both assertions. A correct string can be returned by `displayName` and then ignored by the confirmation. The test could still be useful for the transformation it exercises. To establish the worker's experience we need evidence connecting the successful creation, the chosen identity and the displayed confirmation.

Working forwards from the wording, we can express the relevant relationships in dependent pseudocode.

```text
ChosenIdentity =
    { original : Username
    , alias    : { a : String | a = caseFold(original) } }

Confirmation =
    | Absent
    | Visible (displayedUsername : Option String)

satisfies (i : ChosenIdentity) (c : Confirmation) =
    c = Visible (Some i.original)
```

Here `Username` and `caseFold` are references to definitions we still have to resolve. The predicate applies once the triggering return has been established, at the observation point specified for that confirmation. If the timing matters, the requirement needs to say when the display is due.

`Absent` describes a confirmed absence at that point. A runner that cannot inspect the display has learned something about its own capabilities. Reporting `Absent` in that situation would turn missing evidence into a product failure.

## What a later operation requires an earlier one to remember

Assume both spellings below are admissible and have the indicated alias. The rows describe alternative successful histories. They need never occur together in one account store.

| Chosen username | Alias | Required display |
| --- | --- | --- |
| `Lee` | `lee` | `Lee` |
| `lee` | `lee` | `lee` |

The first row refutes a proposed implementation that always displays the alias. The two rows together establish a stronger result. **No deterministic function of the alias alone can produce the required display in both histories.** It would have to return two different strings for the same argument.

Let $p(h)$ describe all the information available to the operation at the point of use, and let $q(h)$ be the required spelling. For some function $f$ to satisfy $q=f\circ p$ on the supported histories, it is necessary and sufficient that

$$
p(h_1)=p(h_2)\quad\Longrightarrow\quad q(h_1)=q(h_2).
$$

This is the [factorisation argument for immediate UI choices](01-ui-composition.md#what-it-means-for-two-interfaces-to-be-the-same). Applied here, it derives a constraint on an earlier representation from a later consumer. The spelling could travel with the result, survive in the state of the current interaction or be recoverable through a stable identity. Each proposal must explain how the consumer recovers the spelling for **this** creation.

If the only information supplied to a test adapter is the alias, the same pair exposes a limitation of the adapter. If the production operation also has the original choice in memory, the pair gives us no reason to change its interface. Establish who has access to which information before assigning the defect.

### Combining the demands of several consumers

Let $Q$ collect the questions whose exact answers a representation must determine. Define an equivalence relation on supported histories.

$$
h_1\sim_Q h_2 \quad\Longleftrightarrow\quad
\forall q\in Q.\ q(h_1)=q(h_2).
$$

A representation may identify two histories only if they belong to the same equivalence class. Conversely, knowing the class suffices to determine every answer in $Q$, since any representative gives the same answers. This describes the minimum distinctions needed for those questions. Finding an efficient encoding and executable operations over it is a further problem.

A new consumer can split an existing class. In the [replicated counter](02-requirement-composition.md#when-a-guard-becomes-an-accidental-specification), $(1,0)$ and $(0,1)$ give the same displayed total. Ask for the total after merging each with $(1,0)$ and the answers become one and two. A store designed solely around the immediate read can lose information that the synchroniser needs after reopening.

For a question about a future operation, include whether the continuation is available and what observations it must preserve. For a decision with several permissible answers, use the [guard rule](02-requirement-composition.md#how-much-must-a-guard-know). The decision maker needs an answer that works throughout the class. A checker asked to recognise **every** permitted answer may need to distinguish histories that the decision maker can safely treat alike.

## Type-checking the requirement tree

Consider another requirement.

> When a person administers one project and works in another, Web Admin shall offer only the project they administer.

An EARS sentence can refer to entities and relationships defined elsewhere in the tree. Attempting to give the sentence a type tells us which declarations to look for. For example, we might need the following signatures.

```text
Administers       : Person → Project → Prop
WorksIn           : Person → Project → Prop
AvailableProjects : Person → Collection Project
```

The signatures leave several questions open. How do we establish that two project references denote different projects? Which memberships confer administrator authority? Can one person administer more than one project? What observation establishes that a project is offered?

Each answer can itself be a requirement. A compiler could resolve the references through the surrounding definitions and their dependencies. The individual sentence need only express its own trigger and obligation. As in [Chapter 2](02-requirement-composition.md#three-structures-with-different-jobs), sharing a scope does not make every sibling's trigger part of this one.

For a person $p$ satisfying the trigger, let $\operatorname{offered}(p)$ be the set of project identities observed in $\operatorname{AvailableProjects}(p)$. Consider a reusable selection law over the projects in scope.

$$
\operatorname{offered}(p)=
\{x\in\operatorname{projects}\mid\operatorname{Administers}(p,x)\}.
$$

This equality gives us two obligations. Every offered project is administered by the person, and every administered project in scope is offered. A selector that offers nothing satisfies the first. The second excludes it when the person administers a project. Taking a set leaves ordering and repeated appearances open for separate requirements.

Now give the person two administered projects and a third where they work. Does the sentence apply? If it describes exactly one administered project, applying the equation to this new case extends its scope. A separate cardinality rule might exclude the case entirely. A more general selection requirement might already settle it. The three-project example tells us exactly where the interpretations diverge.

### What a handwritten type commits us to

Suppose an author working in F* proposes this representation of a membership.

```fstar
type membership = {
    subject : subject_id;
    project : project_id;
    roles   : rs:list role {
        length rs >= 1 /\
        length rs <= 16 /\
        unique rs
    }
}
```

Reading backwards, we can ask what justifies each restriction and where it takes effect.

| Formal choice | Question for the requirements |
| --- | --- |
| One subject and one project | What identifies the parties to a membership? How are memberships related across projects? |
| At least one role | Can a membership exist before any role is granted or after the last is removed? |
| At most sixteen roles | Does the bound apply to submitted entries, distinct grants or the resulting membership? |
| Unique roles | Must a duplicate be rejected, combined with an existing grant or preserved as a distinct occurrence? |
| A list | Can any consumer distinguish two permutations? Is there a required external ordering? |

A constraint may follow from several requirements together. Where it does, preserve the derivation. Where it remains open, identify a pair of cases on which the choice matters.

For example, submit seventeen entries containing sixteen distinct roles. Counting before or after combining duplicates gives different answers to the capacity question. Both implementations could construct precisely the same type of accepted membership. The type alone leaves the treatment of the submission open.

**A refinement can act as an implicit guard on every operation that consumes it.** If the requirement prescribes rejection of an oversized submission, the test must be able to supply one. A generator restricted to valid memberships has already passed the point where the decision was due. Give raw submissions their own domain and establish the membership refinement at the acceptance boundary.

### Interpreting a failed derivation

| What the attempt reveals | What to examine |
| --- | --- |
| The sentence cannot be parsed. | The wording and the expressive limits of the grammar. |
| A referenced relationship has no definition. | The scope, dependencies and missing domain declaration. |
| No value can satisfy a required trigger. | Conflicting refinements, reachability and whether the branch is required. |
| Two legal readings prescribe different results. | The smallest history that separates them and who can settle the intent. |
| A formal constraint has no behavioural justification. | Whether it can be removed, derived or confined to an internal representation. |
| No available observation distinguishes a violation. | The binding, environment and evidence needed for the claim. |

A parser can recognise a well-formed sentence with an unresolved reference. It can also reject a perfectly meaningful requirement for which the grammar has no construction. Keeping these findings separate lets us improve the appropriate part of the system.

## Comparing two specifications before running a target

Suppose the requirement tree and a handwritten F* specification have been developed alongside one another. Give them a common vocabulary for histories and observations. Where the source is controlled prose with a defined interpretation, we can derive one side of the comparison mechanically. Where ordinary language still admits several readings, record the interpretation being compared and obtain independent judgement of it.

Fix the comparison domain $D$ before applying either transcription's refinements. Include the raw stimuli and histories whose treatment is at issue. For a requirement $r$, let $A_r\subseteq D$ contain the histories that activate it. Check applicability in both directions. Taking only the intersection of two proposed trigger domains would hide the disagreement about the person administering two projects.

For a history $h$, let $\Omega(h)$ contain the possible observations at the chosen boundary, including the violations we want to recognise. An observation can be a whole trace. Let $R(h)$ and $F(h)$ be the subsets permitted by the independently interpreted requirements and the formal specification respectively. For an exact transcription we want equality. We can investigate it by looking for two kinds of witness.

| Witness | What it establishes |
| --- | --- |
| $o\in R(h)\setminus F(h)$ | The formalisation excludes an observation the requirements permit. |
| $o\in F(h)\setminus R(h)$ | The formalisation admits an observation the requirements forbid. |

For example, replace the original spelling with the alias in the confirmation predicate. Supply hypothetical observations to both predicates.

| Chosen | Alias | Hypothetical observation | Original spelling required | Alias required |
| --- | --- | --- | --- | --- |
| `Lee` | `lee` | Visible `Lee` | Pass | Fail |
| `Lee` | `lee` | Visible `lee` | Fail | Pass |
| `lee` | `lee` | Visible `lee` | Pass | Pass |
| `Lee` | `lee` | Confirmation absent when due | Fail | Fail |

The first two rows give counterexamples in opposite directions. The third explains why a perfectly valid fixture can miss the discrepancy. The last checks a separate obligation shared by the two predicates. These are consequences of the proposed laws. No application has run.

A solver or generator that finds a witness can return it for review. Failing to find one in a sample leaves equivalence open. Even a proof of equality needs separate checks that the required starts are reachable and the combined obligations admit a result. Two contradictory specifications can agree by permitting nothing.

### Permitted variation and implementation choices

Suppose the requirements permit either ordering of two distinct grants. A formal checker that accepts only sorted grants rejects a permitted answer. An implementation that always returns sorted grants can satisfy the same requirements.

For the set $I(h)$ of observations an implementation can produce, the corresponding safety obligation is

$$
I(h)\subseteq R(h).
$$

Check separately that required inputs are supported and that the promised results occur under the stated [progress assumptions](02-requirement-composition.md#when-continuation-is-required). An operation that never returns can have an empty set of completed observations.

Consider where `sorted` appears. Sorting both collections inside the checker can implement comparison up to permutation, provided it preserves all required distinctions, including multiplicity where that matters. Asserting that the observed collection arrived sorted imposes an ordering obligation on the producer. That assertion needs its own justification, such as a wire format that prescribes the order.

The same distinction applies to platform variants. A configuration can select a platform interpretation and identify its production binding. A change to which observations count as success needs a corresponding requirement or an argument that the platform projection preserves the common law.

### What an inverse establishes

Let $E$ encode requirements and let $B$ give their behavioural meaning. To recover that meaning from the encoding alone, we need

$$
E(r_1)=E(r_2)\quad\Longrightarrow\quad B(r_1)=B(r_2).
$$

If “show the original” and “show the alias” both compile to “show a username”, the first two rows of the table explain what was lost. No decoder can recover the choice from that encoding.

There is a second way to fail. A compiler could consistently exchange the meanings of original and alias. Its inverse could exchange them back and reproduce every source sentence. A perfect round trip would coexist with a wrong executable predicate. We also need to establish that **the interpretation actually used to judge the target** gives the intended answers. Independently authored laws and distinguishing observations give us a way to challenge that interpretation.

## What can be proved about a generated test?

Suppose we have resolved the trigger, the domain and the required observations. We can ask for a checker with the following property over complete observations.

$$
\forall h\in A_r.\ \forall o\in\Omega(h).\quad
\operatorname{check}_r(h,o)=\mathrm{Pass}
\iff o\in R_r(h).
$$

Here $R_r$ denotes the observations permitted by this requirement. The checker receives an observation broad enough to include an incorrect spelling or an absent confirmation. A successful check can return evidence that the observation inhabits the refined type of valid confirmations for that identity. Requiring this evidence from the caller would assume the answer.

A proof of the equivalence applies to every admissible instance. Several further questions arise when we use it.

| Question | Evidence |
| --- | --- |
| Does the fixture activate the requirement? | An inhabitant of the applicable type, with the required trigger established. |
| Could this case expose the fault of interest? | A distinguishing observation and a way for that difference to arise. |
| What happened on this run? | An actual invocation and a faithful observation of its consequences. |
| Does the implementation conform throughout the domain? | A proof over the production operations, exhaustive evidence for the stated domain or a justified reduction to representative cases. |

Where the environment supplies only partial evidence, apply the [rule for acting under uncertainty](03-interaction-graphs.md#acting-under-uncertainty-and-verifying-the-result). A returned string may be compatible with both a correct confirmation and a blank screen. The transformation can pass its own check while the display claim remains unresolved.

### What a generated procedure can ask of a binding

For the confirmation example a test description could specify the following steps before anyone identifies a native function to call.

| Step | What the binding must supply | What the specification decides |
| --- | --- | --- |
| Choose a spelling and initiate password creation. | A way to supply that choice through the relevant entry point. | Which spellings are admissible and which will distinguish the proposed fault. |
| Observe the return. | The actual outcome and the identities returned for this invocation. | Whether the trigger occurred and the relationship between the spellings holds. |
| Inspect the corresponding confirmation. | An independent observation of visibility and the displayed spelling at the agreed point. | Whether the worker sees the original spelling. |

If creation is refused, this run has yet to exercise the confirmation rule. A requirement that creation must succeed under the supplied conditions could fail on the same run. If the service returns an unrelated alias, record that discrepancy against the applicable identity contract. Substituting the expected alias in the binding would conceal the discrepancy and manufacture the trigger.

The description can be generated once. A platform binding can provide a different route to the same observation. A binding that offers only `displayName(token)` leaves the final row outstanding, even if every spelling it returns is correct.

### Deriving distinguishing witnesses

Let $M$ be a proposed alternative interpretation with the same trigger as $r$. The histories at which the interpretations can disagree form a refinement of the input type.

$$
W_{r,M}=\{h\in A_r\mid R_r(h)\ne M(h)\}.
$$

For the alias substitution this reduces to `original ≠ alias`. A generator can seek an inhabitant of that refinement. Save the chosen spelling to replay the case. Keep the refinement to explain why the case matters.

For a change to the trigger itself, search the original comparison domain $D$ for histories where applicability differs. A generator built solely from the narrower trigger cannot exhibit the case that was lost.

When several observations are permitted, the same history can admit answers shared by both interpretations. We can generate a pair $(h,o)$ from either set difference to challenge the checkers directly. Exercising production gives us control over only some of that pair. For example, a checker can be challenged with an unsorted collection even if the current target always returns a sorted one. The [distinction between control and observation](03-interaction-graphs.md#running-the-same-procedure-in-different-environments) determines what a production run can settle.

A witness can also be a procedure. To expose a stale update, select A, select B, deliver B's details and then deliver A's. Give the two replies distinguishable content. Observe B's details both when they arrive and after the late reply. The [overlapping requests example](03-interaction-graphs.md#overlapping-requests) tells us which identities must survive between steps. Checking the selected key alone erases the distinction the schedule was designed to expose.

## A reusable algebra of obligations

[Chapter 2](02-requirement-composition.md#sequential-composition) asks what follows when one operation supplies the input to another. A different kind of reuse appears when several unrelated operations have to satisfy the same form of obligation.

Take preservation. Let $p$ extract a fact before an operation and $q$ extract the corresponding fact afterwards. Under the applicable trigger, require

$$
\operatorname{Preserve}(p,q)(x,y)\iff q(y)=p(x).
$$

Suppose a proposed implementation obtains its answer from a different projection $p'$. Substitution gives the witness condition $p'(x)\ne p(x)$. We can derive it once and specialise it.

| Requirement | Required source | Plausible substitution | Distinguishing fixture |
| --- | --- | --- | --- |
| Confirm a username | Chosen spelling | Folded alias | A spelling changed by folding |
| Advance a wizard | Selected task | First eligible task | Select the second of two distinct tasks |
| Restore a draft | Saved content | Initial defaults | Save a non-default value, close and reopen |
| Retain disclosure after reordering | Open flag for the row identity | Flag previously held at the row's new position | Open one of two rows and exchange their positions |

Each instance must still establish the relevant identity, trigger and observation point. A wizard could preserve a selection perfectly while failing to advance. A draft could be recovered from a cache that was meant to have been discarded. Compose the preservation law with the other obligations of the procedure.

Other constructions suggest their own ways to challenge a proposed interpretation.

| Construction | Obligation | Candidate challenge |
| --- | --- | --- |
| Selection | Include every qualifying entity and exclude every other one. | Omit one eligible entity or include one ineligible entity. |
| Cardinality | Respect the declared bounds at the specified boundary. | Move a bound by one or count before combining duplicates. |
| Uniqueness | Admit at most one occurrence under the specified identity. | Give two distinct entities the same label or repeat an identity. |
| Existence and determinacy | Admit an answer and, where required, fix it uniquely. | Find a required start with zero answers or two distinguishable answers. |
| Canonicalisation | Preserve meaning and choose the specified representative. | Supply equivalent inputs in different orders and canonicalise the result again. |
| Isolation | Keep an unrelated resource independent of the operation. | Vary a neighbouring instance while holding the relevant inputs fixed. |
| Invalidation | Prevent subsequent use of a retired identity. | Abandon a challenge, start another and resume the first. |
| Recovery | Make progress when the stated environmental conditions return. | Restore access while work remains pending and observe who initiates the retry. |

A construction can supply a type interpretation, proof obligations, a checker, generator constraints, candidate mutations and the observations needed to distinguish them. Handwritten tests are useful material for discovering these constructions. Two tests with very different fixtures can share a law. Two identical calls to an equality assertion can protect entirely different obligations.

## Developing the descriptions together

Consider how the confirmation requirement could develop from an existing implementation whose original design decisions have been lost.

1. An author reads the display-name test and proposes the confirmation requirement. The two assertions remain available as evidence of earlier expectations.
2. Another author writes the typed law. Constructing `ChosenIdentity` exposes the need to define admissible usernames and the folding relationship. The requirements author resolves those dependencies or records the open questions.
3. A translation of the requirement tree and the handwritten law are compared on the same domain. The `Lee` fixture and two hypothetical confirmations distinguish the original and alias interpretations.
4. Generating the procedure calls for a successful creation and an observation of its confirmation. Binding the transformation alone exposes the missing connection to the rendered result.
5. Examining the binding raises the question of what `name` means when the fields disagree. A separate rule, a corrected field mapping or a narrower claim for the unit test may resolve it. The original assertion supplies the case to investigate.
6. Once the intended behaviour is settled, the procedure can exercise the target. If the worker chose `Lee` and sees `lee`, retain the failing history and the observation that established it.

An author starting with the requirement can enter the same process at the second step. A grammar can automate the parts for which the tree already supplies adequate definitions. A handwritten F* interpretation can proceed while those definitions are being developed. Comparing the two is especially valuable while they still express independent readings.

**Discovery can proceed in every direction. Authority remains explicitly directed.** An implementation can reveal a missing decision. A binding can expose a missing observation. A mutation can reveal a missing law. Each supplies a reason to investigate. The [review of a proposed requirement revision](04-forge-orchestration.md#specifying-the-difference-between-revisions) establishes which behaviour the project intends to preserve or change.

Agreement has a limit. If both authors start from the same mistaken assumption that the confirmation is always shown, their specifications can agree on every spelling and overlook a missing screen. Returning to the worker's original obligation gives us a final question to ask of the whole derivation. **Could every generated check pass while the worker never sees a confirmation?**
