<experiment-generation id="experiment-generation">

# 3. Deriving experiments and evidence

[Previous — Composing requirements](02-composition.md) · [Overview](README.md) · [Next — Case table](04-test-case-matrix.md) · [Worked requirements](submission.md)

A faulty form sends `" a "` to the receiver. Another sends `"a"` correctly but restores `"a"` in the editor after failure. A case using `"a"` as input misses both faults.

The [trimming law](submission.md#clean) and the [retention law](submission.md#recover) suggest how to seek a better input. The transmitted value should come from one projection of the edit and the retained value from another. Seek a valid draft for which the projections disagree.

$$
\begin{equation}
1\leq |S(x)|\leq5\ \land\ S(x)\ne x
\end{equation}
$$

Here $S$ trims U+0020 from the two ends and length counts Unicode scalars. We can generate `" a "` and explain why it matters. We still need a requirement to transmit the cleaned value before a test may insist upon it. The worked example establishes eligibility, prevention of additional requests during a pending interval, retention and the standalone transformation. It leaves the first request's content open. This is exactly the kind of gap a derivation should expose.

<interpretation id="interpretation">

## What each part generates

The same typed expression can be interpreted as a law, a request for witnesses, a set of observation needs and a check over supplied evidence. Keeping its construction available makes a difference. An arbitrary predicate over strings gives us a way to recognise a solution. A length bound also tells us where to look for distinguishing values.

| Source | Fixed interpretation | Information supplied by the particular definition |
| --- | --- | --- |
| Hierarchy | Visit every obligation in context. Retain the bindings needed by its enclosing checks. | Which identities, projections and lifetime are shared |
| Basic | Exercise the action over applicable instances. | The domain and the required relation |
| When | Seek an occurrence, establish its identity and check the consequence associated with it. | How to cause or await the occurrence, what it binds and when the result is due |
| While | Establish an interval and check its invariant at relevant points. | How to enter, remain in and, where possible, leave the state |
| If | Construct qualifying decisions. Look for a nearby non-qualifying case to check the boundary. | The predicate, decision point and ways to realise its branches |
| Where | Select supported configurations and establish the relevant capability. | Which environments realise the feature and which observations transfer |
| Typed variables | Instantiate the applicable constructions and compose their constraints. | Inhabitants, relationships, permitted variation, effects and observations |

Entry, continuation, exit and opposite-branch probes are useful search strategies. Some states have no legal exit. A feature may be mandatory on every supported platform. The strategy cannot introduce a product obligation or silently require an impossible experiment.

A generator can produce a procedure when it has a constructive way to obtain the required witnesses. Other legitimate results include a proof obligation, a request for an observer, an unresolved definition or a search that exhausted its budget. Lack of a generated case alone establishes no impossibility theorem.

The [reverse derivation](experiment/reconciliation.md#diagnosis) adds a second use of a witness. Carry it back through the judge, observations, generated inputs, types and source requirements. Find where the intended difference first disappeared. A missing requirement, a missing argument in a type and an inadequate selection of examples can each allow the same wrong payload to survive.

<typed-interface id="typed-interface">

### A possible typed interface

- These schematic signatures describe the separation of concerns.

    ```text
    meaning   : Requirement → Contract
    derive    : (r : Requirement) → Budget → Derivation (meaning r)
    needs     : (p : Procedure) → Claim p → Capabilities
    execute   : (f : Export) → Input f → IO (RawReturn f)
    judge     : (r : Requirement) → Evidence r → Verdict
    recover   : Contract → SemanticObligations
    ```

`Derivation` can retain alternatives, unresolved obligations and source IDs. `Evidence r` identifies the observations relevant to $r$ and can record missing or contradictory evidence. An incorrect return must still be representable. Handing the judge only values already known to satisfy $r$ assumes the property under examination.

The procedure is an F* value. It can bind an actual result and choose a legal continuation. A transport codec need only carry the current invocation and its raw return across the language boundary. Platform-specific observation tools can use their own channels.

</typed-interface>
</interpretation>
<experiment id="experiment">

## An experiment from a tagged requirement

For `decide`, derive a procedure for the edited form and a separate transformation check wherever `standalone` applies.

1. Read `variable_2` of `classify` as `gate`. Its [definition](01-grammar.md#vocabulary) supplies the scalar bounds and names `clean`. Instantiate that family for the edit bound by `variable_1` of `decide`. Follow `edit` to `draft-text` for the raw domain. Keep empty, oversized and unusual raw inputs.
2. Generate boundary values. For the competing interpretation that counts the raw spelling, seek $x$ such that $V(x)\ne V(S(x))$, where $V$ checks the inclusive bounds.
3. For each supported entry route, establish what the form actually received. If a driver transforms a string before the edit, retain both observations. A claim about text entry and a claim about validation of a supplied spelling have different boundaries.
4. Observe the eligibility decision for that edit. If the only observation is a disabled button, establish that no other restriction, such as an outstanding submission, could explain it. Where the requirement concerns actual activation, exercise the input route as well. A reported enabled state alone cannot establish that the control works.
5. In the standalone configuration, supply the same raw spelling to the exported transformation and check its actual return. Preserve discrepancies in either experiment.

| Raw input | Clean value | Eligible | Distinction |
| --- | --- | --- | --- |
| `""` | `""` | No | The input domain includes the empty edit. |
| `"   "` | `""` | No | A nonempty raw length can conceal an empty result. |
| `" hello "` | `"hello"` | Yes | Counting before trimming would reject seven scalars. |
| `"abcd😀"` | Unchanged | Yes | Five scalars occupy six UTF-16 units. |
| `"abcde\u0301"` | Unchanged | No | A combining mark contributes a sixth scalar. |
| `"abcdé"` | Unchanged | Yes | A precomposed final letter contributes one scalar. |
| `"\u00a0a\u00a0"` | Unchanged | Yes | Removing non-breaking spaces can leave eligibility unchanged. |

The last row is a useful warning. A bad sanitiser and a correct one can yield the same eligibility decision. Inspecting the transformation or the correctly specified payload can distinguish them. No number of repeated reads of that one Boolean recovers the lost spelling.

<permutations id="permutations">

### Challenging the mapping itself

There are five requirements directly inside `<requirements>` and two under `decide`. Reorder the siblings within those groups and recompute the dotted indices. The $5!\times2!=240$ presentations should resolve to the same declarations, scopes and references when compared by ID. Each should give the same seven decisions above. The order in which a runner visits independent cases may vary.

Now keep the document order and change the length predicate to use the raw spelling. The all-space input changes from ineligible to eligible. The padded five-letter input changes from eligible to ineligible. These two experiments exercise both sides of the proposed interpretation. It must disregard a presentational change and detect a consequential one.

</permutations>
<canonicalisation id="canonicalisation">

### Deriving more than one test from a variable

Let $x\sim y$ mean that two strings have the same interior after disregarding leading and trailing U+0020 spaces. Suppose the definition of a canonicaliser establishes that $S(x)$ belongs to the class of $x$, is clean, and each class has a unique clean representative.

- $S(S(x))=S(x)$ because both sides are clean representatives of the same class.
- If $x$ is clean, $S(x)=x$ by the same uniqueness argument.
- $S(\operatorname{pad}(x,n,m))=S(x)$ for any nonnegative amounts of surrounding U+0020 padding.

A construction for canonicalisation can derive these laws once. For the first experiment, pass the **actual** first result to the second invocation. For the last, bind the same input across two executions and vary the padding.

The derived properties alone may allow incorrect transformations. For instance, an operation that preserves every clean string and turns every dirty string into `"a"` is idempotent. It violates preservation of the equivalence class for `" b "`. The authoritative definition supplies the missing distinction.

</canonicalisation>
</experiment>
<execution id="execution">

## Keeping the examination extrinsic

The target can be treated as a black box with a small invocation interface. The harness manages the surrounding experiment, including any additional processes.

- The executor returns the outcome of a call. The harness collects the other evidence on independent channels.

    ```text
    F* procedure ── input ──▶ native executor ──▶ bound production operation
                 ◀──────────── raw return or call error ────────────────┘

    F* harness ──▶ environment, UI driver, controlled endpoint, clock
               ◀── independent observations with identities and intervals
                             │
                             ▼
                          F* judge
    ```

A submission function can return unit and still cause an HTTP request. The executor marshals the input, invokes that function and returns its native result. The harness can start a receiver first, keep the client alive, withhold a reply, observe the pending state, arrange a further stimulus and inspect the requests actually received. The executor needs no expected values, scenario language or verdict logic.

A UI requirement may need a driver to enter text or touch the control. A transformation exported independently can be examined without launching the UI. A requirement that the client retries automatically needs the harness to supply the fault and observe the client's decision. Calling Retry from the harness would answer a different question.

An internal unit test may check a particular helper, state representation or defensive branch. Before retaining such an assertion in the common specification, ask which externally consequential distinction would disappear if the implementation changed. Where no adequate external observation exists, record the limit. A production proof can sometimes establish a missing link under explicit assumptions.

<parent-evidence id="parent-evidence">

### Evidence retained for a parent

Suppose a child check returns evidence $O_i(h)$ from history $h$ and the parent asks a question $P(h)$. The combined result is sufficient for an exact answer only if

$$
\begin{equation}
\left(\forall i.\ O_i(h_1)=O_i(h_2)\right)\implies P(h_1)=P(h_2)
\end{equation}
$$

over the histories and violations we need to distinguish. The [wizard](02-composition.md#shared-witness) shows why returning the two verdicts loses information. Retain the selected and displayed identities together with the wizard and interaction they belong to. A generator can propagate that demand from the parent into the requested observation types.

Keep the outcomes distinct. If all histories compatible with trustworthy evidence satisfy the claim, it passes for that scope. If all violate it, it fails. Mixed possibilities leave it unresolved. An empty compatibility set calls for investigation of the model or evidence. Record an established inactive case, an unreached branch, a build failure and a missing observer separately. In particular, absence of a request needs a working observer and a complete interval.

</parent-evidence>
</execution>
<limits id="limits">

## Testing the expressive limits

The [case table](04-test-case-matrix.md) maps each experiment in [the independent benchmark](../../../../test-cases.md) to the grammar, the relationships between its variables and its observation needs. The next two examples examine how to distinguish a missing requirement from a missing means of execution.

<late-failure id="late-failure">

### C3 — late failure after successful retry

Assume the latest attempt owns the displayed status. One candidate requirement is

> When a superseded attempt reports a failure, the form shall preserve the confirmed status of the current attempt.

Define supersession independently of the displayed status. Bind attempts $a$ and $b$ of the same logical submission, with $a\ne b$. Let the earlier attempt time out. Obtain a successful retry and establish its confirmation. Deliver the late failure for $a$ and observe the status again after handling. Preserve the evidence of the earlier confirmation so a missing success cannot masquerade as preservation.

The variable definitions must expose identity, timeout, the successful reply and the late occurrence as composable facts. The [ordering constraints](02-composition.md#orders) supply a schedule to seek. If cancellation makes the late failure impossible to deliver, record which history ran. Distinguish the sender trying to deliver the failure from the application actually receiving it.

</late-failure>
<paired-drafts id="paired-drafts">

### R1 — different drafts with the same transmitted value

The [retention requirement](submission.md#recover) preserves the raw spelling on a retryable failure without intervening edits. Suppose we add [a transmission requirement](04-test-case-matrix.md#change) that each valid submission delivers its trimmed spelling. Choose two drafts satisfying

$$
\begin{equation}
x\ne y\quad\land\quad S(x)=S(y)\quad\land\quad V(S(x)).
\end{equation}
$$

A constructive generator can start from a valid clean spelling and add different amounts of padding on either side. Run the two submissions in independent fixtures under equivalent conditions. For `" hello"` and `"hello "`, both received text fields must be `"hello"`. After the failures the two editors must still contain their respective originals.

The wire equality follows by substituting the two transmission laws. The draft inequality follows from the two retention laws. No independent requirement for the pair is needed if the individual laws already entail it. The experiment still needs a product of executions, distinct instance identities and a way to correlate each request with its editor. Comparing complete HTTP messages could accidentally constrain legitimate differences such as attempt IDs.

</paired-drafts>
<extension id="extension">

### A criterion for extending the language

For each difficult case, write down the smallest correct history and a violating history. Locate the first step at which the proposed interpretation loses their distinction.

| Failure of the attempt | Candidate change |
| --- | --- |
| Both intentions have the same meaning in the available algebra. | Extend the semantic constructions after identifying the missing relation. |
| The algebra distinguishes them but the author cannot express the difference. | Revisit the grammatical mapping. |
| The law distinguishes them but the generator cannot construct the case. | Supply a constructive variable interpretation, a new search strategy or an explicit bound. |
| The case is constructible but the environment cannot realise it. | Supply the missing control or qualify the experiment. |
| Both histories produce the same available evidence. | Derive the missing observation or narrow the conclusion. |

The separation matters. A difficulty scheduling two activations before a render gives us a reason to investigate the driver. It supplies no evidence that the grammar needs a sequencing convention.

</extension>
</limits>
<proofs id="proofs">

## What a proof would establish

Check interpretation in both directions. A proposed source-to-type translation must preserve the supported cases and permitted observations. A type-to-requirement reading must recover each behavioural restriction and its justification. Proving a syntactic round trip leaves open the possibility that the two translations share a mistake. Independent examples and deliberately altered interpretations help challenge that assumption.

For joint consistency, exhibit a model satisfying the combined requirements and the stated reachability obligations. For a reactive implementation, ask the stronger question of whether a causal strategy using only the information available at each decision can meet them against every admitted environment. For checker correctness, prove that the judge accepts precisely the permitted complete observations in the claimed domain.

For a proposed new assertion, [compare the permitted observations for the same scenario](experiment/reconciliation.md#derivation-or-decision). Derive whichever claims follow. Where the laws permit both answers, keep that freedom visible and continue testing the parts already determined.

These are separate results. None alone establishes that a particular native binding is faithful, that a finite run covers the domain or that the original requirements express the worker's intended outcome.

</proofs>
</experiment-generation>
