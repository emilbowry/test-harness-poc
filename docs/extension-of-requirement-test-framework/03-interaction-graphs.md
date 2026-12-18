# 3. Executing interaction graphs

[Previous — Composing requirements](02-requirement-composition.md) · [Overview](README.md) · [Next — Forge orchestration](04-forge-orchestration.md)

A runner can open an application and choose the next action through its UI. It can also invoke the operation behind that action directly, retain the result and continue from the new state. In both cases the specification can describe the same intent and check the same business consequence.

The second route exercises application behaviour without starting the entire application. It can still execute production functions, use a real database, send requests through the production API client and examine what a separate participant actually received.

## From one call to a procedure

An isolated generated test usually supplies an initial state, invokes an operation, observes the result and discards the state. Running several such tests in order can repeatedly destroy the very history we want to examine.

Instead, make the **operation and its independent conformance predicate** reusable. Let the procedure own the initial fixture and the lifetime of shared resources. An isolated test is the one-step case. A restart is an explicit operation that discards exactly the state a restart should discard.

The [navigation experiment in Part 1](../../../../experiments-and-scratch/testing-experiments/f-star-test-gen/spec-fstar/src/NavigationGraph.Spec.fst#L63) describes screens and events, with a path to each model screen. Generalise the nodes to relevant states and the edges to operations, results and environmental events. For example, a request accepted, a response lost and a later retry may all leave the same screen visible while changing the state of the graph.

A minimal dependent representation of finite procedures is

```text
State     : Type
Operation : State → Type
Outcome   : (s : State) → Operation s → Type
next      : (s : State) → (op : Operation s) → Outcome s op → State

data Procedure : State → Type where
    Done    : Procedure s
    Execute : (op : Operation s)
            → ((r : Outcome s op) → Procedure (next s op r))
            → Procedure s
```

`Operation s` includes the arguments and evidence that the stimulus is admissible. `Outcome s op` describes the permitted, checked outcomes of that invocation. The continuation accepts whichever of those outcomes occurs. It can use a returned identifier that was unknowable when the test was generated.

For example, a procedure can request creation of a resource, bind the returned identity, read it, update it, read it again, delete it and check the subsequent lookup. A generated procedure can express *which* identity must be used at every step even when it cannot supply a literal value in advance. If creation can legitimately fail, that branch has its own checks and never receives a fabricated identity.

The runner receives **raw observations** from the target. Treating those observations as inhabitants of `Outcome` without checking them would assume conformance at exactly the point where it is under examination.

1. Choose an admissible operation using the independent model state.
2. Invoke the actual operation with the bound inputs. Retain the implementation's own resulting state.
3. Decode the observation and check the corresponding result, effects and frame conditions against the prior model state.
4. On a permitted result, bind its returned values and advance the model. On a violation, retain the failing prefix and report the first distinguishing observation.
5. Check any obligations that span the prefix or fall due at the end of the procedure.

The runner must never repair the implementation by writing the model's predicted next state into it. The simple `next` signature assumes the checked outcome determines the next *abstract* state. That state can include outstanding work and [facts that remain undecided](#what-the-harness-can-know).

### Overlapping requests

`Execute` waits for the outcome of one step. A step can finish when a request has **started**. Split initiation and completion into separate operations so that another request may start in between.

| Step | Checked outcome | Change to the model |
| --- | --- | --- |
| `Start(key)` | Issued with a fresh handle $h$, or refused | On issue, bind $h$ to the request and key in the pending set. On refusal, check the refusal law. |
| `Deliver(h, value)` or `Fail(h, error)` | Evidence of the corresponding completion | Check that the handle is pending, check what the target did with the result, then retire that attempt. |
| `Cancel(h)` | Cancellation requested or confirmed | Keep the handle while a late completion is still possible under the transport contract. |

In a controlled environment the harness can release a chosen completion. With a live service, `AwaitEvent` can return whichever completion actually arrives. The continuation matches its handle to the pending set. A foreign or duplicate completion is a raw observation to check against the protocol, even if the model would never generate it as a legal stimulus.

The [late selection example](#from-a-feature-test-to-a-reusable-history) now fits the same `Procedure` type. The successful issue path is

```text
Start(A) → issued a₁     pending {a₁}
Start(B) → issued b₁     pending {a₁, b₁}
Deliver(b₁, detailsB)    pending {a₁}       observe B and detailsB
Deliver(a₁, detailsA)    pending {}         observe B and detailsB
```

An intervening `Start(A)` can bind $a_2$ while $a_1$ is pending. Handles distinguish the two attempts even when both refer to the same key. This describes interleavings at the declared event boundaries. Races inside one indivisible model step need finer steps or separate evidence.

## How much state must a procedure retain?

The [folded Options example](01-ui-composition.md#folded-options) has an analogue for every operation.

| Question | Relevant projection | Example for editing a record |
| --- | --- | --- |
| May the operation be offered? | Availability | The record is open and this actor can edit it. |
| What determines its effects? | Execution | The record, actor, submitted change, revision, pending work and relevant environmental responses |
| What would distinguish a violation? | Observation | A fresh read of the edited fields and revision, plus an independent observation of any publication |

For a projection $p$ to determine a question $q$, equal values of $p$ must imply equal answers to $q$ on the supported domain. This gives a criterion for deciding which state fields can safely be omitted. Declaring a list of state fields is a hypothesis about sufficiency.

This gives three different opportunities for reuse.

- Equal availability permits reuse of the next-action vocabulary.
- Equal relevant inputs permit reuse of a deterministic pure calculation. An actual write still has to occur when the claim concerns its effect.
- Merging two search histories requires preservation of all future observations relevant to the remaining obligations. A relation that matches future transitions in both directions is one way to justify that stronger step.

A graph traversal can cover every edge yet miss a failure on the second visit to the same node. A pending request, retained identity or earlier cancellation may need to be represented in the state. A replayable prefix is often simpler than manufacturing a snapshot of all relevant state.

## Extracting functions and retaining effects

Referential transparency makes this approach easier. A pure function depends only on explicit arguments. A state transition can itself be a pure function when given the old state and asked for the new state plus a description of work to perform. Invoking a live service introduces an additional participant whose response and state the runner may only partly observe.

| Operation form | Example | What the procedure carries forward |
| --- | --- | --- |
| $A\to B$ | Calculate a selection or encode a payload | A checked value |
| $(S,A)\to(S',B)$ | Apply an edit to an explicit state | The actual successor state and checked result |
| $(S,A)\to(S',B,F)$ | Decide which work to send | State, result and a description of requested effects $F$ |
| Effectful call | Send a request, write a file or read a clock | Observed completion or failure, external changes and any outstanding work |

Extract the smallest production unit that preserves the behaviour being claimed. A closure may depend on captured state, a database connection on a transaction, or two functions on the identity of a shared mutable object. A copy of each object's current fields can lose that identity. Keep the actual shared resource alive when its behaviour matters.

The [standalone extraction argument](../testing-thesis.md#L56) helps expose dependencies. Successful standalone compilation still leaves possible inputs such as time, randomness, process state, caches and scheduling. Declare or control the relevant channels. Record the rest as assumptions. An operation that needs a particular framework can remain in its native host while the other operations execute elsewhere.

The same reasoning applies across languages. Passing a checked value between Swift and TypeScript can establish a relationship between the two operations. To examine the production wire boundary, let the production encoder produce the bytes and carry them through the actual transport and decoder. An adapter that silently converts a missing field to zero can conceal the very incompatibility under investigation.

## Worked procedure — from private draft to shared result

Consider an illustrative contract inspired by [the mobile specification's observation rules](../../../../visaris/visaris-testing/mobile-spec/BEHAVIOUR.md). An author can save privately, reopen offline, complete locally and later synchronise. A second authorised participant can observe shared work. Assume an isolated dataset, functioning local storage and a known initial observation at the receiver.

In the second branch, the service accepts the change but its response never reaches the author. The author cannot tell from the missing response whether the change was accepted.

```text
Create → Save → Close → Reopen → Complete offline → Synchronise
                                                      │
                               ┌──────────────────────┴────────────────┐
                               ▼                                       ▼
                        Acknowledgement                         Response lost
                               │                                       │
                               │                           Inspect pending work
                               │                                       │
                               │                          Retry if still required
                               └──────────────────────┬────────────────┘
                                                      ▼
                                        Observe at the receiver
                                                      │
                                                      ▼
                                        Reconcile at the author
```

| Step | Carry forward | Independent obligation |
| --- | --- | --- |
| Create and save | Bind the actual draft identity $d$ and its distinguishing content. | The author can read $d$. No publication attributable to the private save occurs through the declared observation point. |
| Close and reopen offline | Keep the persistent store and discard the relevant in-memory state. | A fresh reader recovers $d$ with the saved content without contacting the service. |
| Complete offline | Bind the identity $k$ of the resulting change and its relationship to $d$. | The change is pending locally. The private draft is no longer editable under the stated assumptions. |
| Synchronise | Run the production delivery operation and capture the actual request identity and outcome. | The transmitted change corresponds to $k$. An acknowledgement alone cannot establish receiver visibility. |
| Lose a response after acceptance | Retain evidence of acceptance separately from what the author knows. | If a retry is required, it carries the same logical change. Repeated delivery cannot create a second logical contribution under this contract. |
| Observe and reconcile | Obtain an independent read for the receiver, then the author's observation of the matching result. | The receiver sees one logical contribution with the intended content. An unrelated observation cannot satisfy the author's outstanding obligation for $k$. |

The symbols $d$ and $k$ are bound from execution. If Save returns no identifier, a fresh read can establish it when the new record is unambiguous. A runner that substitutes an expected identifier or arbitrarily picks the first row loses the identity check.

The response-loss branch needs a way to establish the fault actually occurred at the specified point. For an absence claim, establish that the observer works and define when the observation window closes. For eventual visibility, state the service and scheduling assumptions and the required completion condition. A harness timeout without an agreed deadline can leave a claim unresolved.

There are two useful ways to run this example.

- **Drive individual operations.** The procedure chooses the order and explicitly requests a retry. This checks whether those operations can carry out the history together.
- **Drive a production coordinator.** The procedure supplies external stimuli such as restored connectivity or loss of a response. It observes whether the coordinator schedules the correct retry itself.

The first can succeed even if the application never invokes the retry or runs the calls in the wrong order. Treating that coordinator as another operation brings its decisions into scope. Driving the UI adds evidence for how a user initiates the process and how the result is presented.

## What the harness can know

Suppose a service commits attempt $a_1$ of logical change $k$ and the response is lost. Three accounts of that instant are relevant.

| Perspective | What holds at that point |
| --- | --- |
| System | The service committed $k$ on $a_1$. |
| Application | The author has no acknowledgement. Both acceptance and non-delivery remain possible from the author's observations. |
| Harness | An independent commit stream can establish acceptance. A separate transport observation can establish the loss of the reply. |

The harness is a participant with its own state and observation channels. It can check the application's handling of uncertainty while knowing which fault occurred. Keep privileged observations out of the application and its retry decisions. Supplying the missing acknowledgement through a test adapter would destroy the condition being tested.

Without a commit observation, the harness can retain both possibilities. A deterministic `next` can update a set of compatible states by advancing each possibility and retaining those consistent with the new evidence. Preserve attempt history where the question depends on it. Choose a further stimulus valid across the remaining possibilities or obtain a distinguishing observation first.

For example, a receiver read after a retry may show one contribution under either history. It can settle the receiver's current view while leaving the first attempt undecided. A later attempt-specific commit record may resolve that question. Report a claim as established only when the evidence rules out the relevant alternatives. If no permitted history fits a trustworthy observation, record the contradiction.

### Deriving an observability requirement

Apply the [factorisation argument from chapter 1](01-ui-composition.md#what-it-means-for-two-interfaces-to-be-the-same) to histories. Let $H$ include the supported histories **and the violations we need to distinguish**. Let $O_E(h)$ be the evidence available to the harness in environment $E$ through the observation point. Let $Q(h)$ be the fact at issue, for example whether the first attempt committed before the retry.

$$
\forall h_1,h_2\in H.\quad O_E(h_1)=O_E(h_2)
\ \Longrightarrow\ Q(h_1)=Q(h_2).
$$

Exactly when this holds, $Q=F\circ O_E$ for some $F$ on reachable observations. To define $F$, take the answer for any history producing the observation. The implication makes that choice immaterial. This identifies the information needed for a decision. Constructing a reliable, executable check for it remains a separate obligation.

When the implication fails, the two histories give a concrete specification for missing evidence. Augment $O_E$ with a log, metric, independent read or event stream and ask whether it separates them. A total count of successful submissions cannot identify which attempt committed. A record carrying $k$, $a_1$ and a durable commit position can distinguish the attempts if the position can be ordered relative to the retry.

### Acting under uncertainty and verifying the result

The harness and a [production guard](02-requirement-composition.md#how-much-must-a-guard-know) face the same question. Which answers or actions remain valid across all histories compatible with their observations? Apply it separately to each participant, at the time each must decide.

The harness can use the guard rule twice, once for a claim $Q$ and once for its negation. For a reachable observation $o$, $G_Q(o)$ establishes that every compatible history satisfies $Q$. The opposite verdict requires $G_{\neg Q}(o)$, establishing that every compatible history violates $Q$. If the histories disagree, both guards are false and the verdict is **unresolved**. In general,

$$
\neg G_Q(o)\ \not\Rightarrow\ G_{\neg Q}(o).
$$

This distinction prevents a missing acknowledgement from becoming evidence that a write failed. It also prevents a missing violation report from becoming a passing result.

Consider a service that guarantees repeated submissions of the same logical change $k$ produce one contribution. Assume the retry is due, the payload is unchanged and this guarantee still holds. Compare two histories after the first attempt.

| History | Application sees | Permitted recovery in both histories | Did the first attempt commit? |
| --- | --- | --- | --- |
| The request never arrived. | No acknowledgement | Retry with $k$. | No |
| The service committed the request and the reply was lost. | No acknowledgement | Retry with $k$. | Yes |

The application can act safely because the permitted actions overlap. The harness cannot answer the last column from the same observation because the required answers disagree. The independent commit stream can settle that question without changing the application's behaviour. If the harness lacks that evidence, the branch remains unresolved even when recovery succeeds.

Now remove the service guarantee. Suppose a retry after acceptance would duplicate the contribution, while abandoning an uncommitted request would lose it. A guard choosing only between retry and abandon cannot meet both obligations from silence alone. A status lookup available to the application could supply the missing distinction, or the service could restore safe replay. Adding a probe visible only to the tester would explain the failure and leave the production decision just as uncertain.

This yields two separate questions for each generated procedure. What information must the application have **before acting**? What evidence must the harness obtain **to judge the claim**? A later observation may answer the second long after the first decision fell due.

### Composing evidence

Suppose $O_E$ combines several observations $O_1,\ldots,O_n$ of the same history. The condition above has a useful equivalent form.

$$
\forall h_1,h_2\in H.\quad Q(h_1)\ne Q(h_2)
\ \Longrightarrow\ \exists j.\ O_j(h_1)\ne O_j(h_2).
$$

Different sources can distinguish different pairs of histories. Each additional probe needs to separate only the pairs still unresolved by the others. This relies on correlating observations from the same run, identities and interval. A commit from one attempt and a lost response from another can otherwise appear to establish a history that never happened.

For the lost response, three requirements do different work.

| Requirement | Evidence needed |
| --- | --- |
| Functional — a retry creates no second logical contribution. | Correlate attempts by $k$ and inspect contributions at the receiver. A claim about duplicate intermediate publications also needs publication history. |
| Operational — an unacknowledged change remains recoverable. | Observe the author's pending work, restart and retry through production channels while the result is uncertain. |
| Verification — the harness can attribute a commit to an attempt. | Establish the link from request identity to committed storage and from that commit to an independently readable record. |

One possible argument combines a proof that retries preserve $k$, fresh attempt identities observed on the wire, a service guarantee that each audit record corresponds to a committed write, and a stream read ordered against the retry. A log emitted before commit can survive a rollback. To infer *absence* of a commit, also establish that every commit is represented and the reader has consumed the complete interval. Exercise the observer on a known event and account for delays, filtering and dropped data.

Treat these links as checkable requirements in their own right. If a necessary probe is unavailable, the dependent product claim stays unresolved. If the system promises the probe, its absence can simultaneously violate that verification requirement. A discrepancy can also expose an invalid transition, such as accepting an acknowledgement for another change. [Trace the production guarantee](04-forge-orchestration.md#reviewing-the-reason-for-a-guard) before deciding whether a new guard is needed.

The same approach works when an external service exposes little state. Derive the observations needed for each claim, reuse existing guarantees, and add independent instrumentation where possible. Record any influence on timing or behaviour. Where two relevant histories remain indistinguishable, limit the conclusion to what their common observations establish.

## From a supplied path to a generated graph traversal

The simplest procedure is a supplied sequence with explicit branches. The next generalisation is to let the requirement determine the available operations at each node. The runner chooses the stimuli it controls. Results that depend on another participant determine which continuation it can actually follow. Specifying **request a resource** does not let the runner choose **the service accepted the request**.

For example, a graph can contain two paths from a pending change to a retry. One follows an explicit retryable rejection and the other follows acceptance with the response lost. To exercise both, supply two environments or schedules that can produce and distinguish those conditions. Replaying the same request twice in an uncontrolled environment provides no assurance of visiting both paths.

Keep three graphs distinct, as proposed in [Part 2](../testing-thesis-pt2.md#L328). The requirements define admissible and required behaviour. Source analysis can suggest connections worth examining. Execution contributes observed transitions with their actual inputs and effects. A missing edge in one graph is a question for investigation.

For a declared finite domain, construct legal prefixes and enumerate the required state–action pairs. Include branches that preserve the visible state, such as rejecting an invalid input. For unbounded parameters use justified partitions or explicitly sampled values. Add histories for obligations about repeated actions, restoration, cancellation and interleavings. Automatic path discovery, shrinking and optimisation can be added separately.

A useful adequacy question is which change would distinguish the checks. Replacing a pending identity on retry, publishing during a private save, or letting an old response overwrite a newer selection can all leave the last screen plausible. The decisive observation may be earlier in the trace or at another participant.

A run should identify the specification and target revisions, driver, supplied starting state, environment, ordered stimuli, bound identities, observations and outstanding obligations. Distinguish an observed contradiction from an unavailable capability, a failed setup and a branch that was never reached. A procedure can correctly handle several outcomes while covering only the one that occurred.

### From a feature test to a reusable history

Suppose a unit test exercises a callback that discards an obsolete response. The test constructs two private request objects and checks which cancellation helper ran. A reviewer can recover a more durable question from the test. What does the worker see if the first response arrives last?

Assume a selection requests details, a later selection supersedes the earlier one, and the service can complete requests out of order. Give A and B distinguishable details. The following path needs only the selection operation, control over completions and a read of the current selection and details.

| Event | Observation |
| --- | --- |
| Select A, then select B before A completes | B is selected. Both requests have been issued. |
| Deliver B's response | B is selected and its details are visible. |
| Deliver A's response | B is still selected and its details are unchanged. |

Checking only the selected key misses an implementation that leaves B highlighted while displaying A's details. Checking only the final display misses an implementation that waits for A before showing B's already available result. Observe the successful update as well as its preservation. If cancellation prevents the late delivery, record which event was actually exercised.

Suppose the worker chooses A, B and then A again. May a reply to the first A populate the second A? If the contract permits reuse of a valid cached value, a stricter rule needs independent justification. If only the latest request may populate the display, two different information gaps arise.

- **At the guard**, the selected key and reply key are both A for either reply. One reply must be accepted and the other ignored. Retain enough request identity to distinguish them at the update.
- **At the harness**, the highlighted key remains A even if the wrong reply wins. Supply distinguishable payloads, establish which reply arrived and observe the displayed details. This can expose a faulty update without inspecting the guard's internal representation.

The [review and integration process](04-forge-orchestration.md#what-survives-a-feature-branch) can preserve the concrete schedule in the regression harness and propose a law for all permitted schedules. A deterministic runner can impose the order directly. A live API run provides evidence for that order only when the trace shows it occurred.

## Running the same procedure in different environments

| Environment | Execution |
| --- | --- |
| Mathematical model | Reference functions and modelled effects |
| Deterministic test | Actual functions with controlled external responses |
| Local integration | Actual functions, databases and local services |
| Live API integration | Actual functions and deployed test services |
| Platform integration | Actual application and platform runtime |

These are useful combinations of independent choices. A headless caller can use a live API. A simulator can use controlled responses. A real database can coexist with a simulated clock. The model can supply the expected relation in every case.

For a procedure $T$ and a claim $Q$, first check that the environment can host the operations and sustain their resources. Then distinguish **control** over the chosen path from **observation** of its consequences.

$$
\begin{aligned}
\operatorname{ControlsRequired}(T)&\subseteq\operatorname{ControlsProvided}(E),\\
\operatorname{ObservationsRequired}(T,Q)&\subseteq\operatorname{ObservationsProvided}(E).
\end{aligned}
$$

An environment might drop a response on demand but supply no evidence of a preceding commit. Another might expose a complete commit and transport trace while offering no way to force the loss. The first can exercise recovery from silence. The second can verify the specific ordering if it occurs. A repeatable experiment on loss after commit needs both capabilities or equivalent evidence and control.

The capabilities need to be precise. A store that survives closing a client meets a different requirement from one that survives termination of the storage process. For a fixed sequence a conservative requirement is the union of the needs of its steps, together with any needs introduced by the composition. A data-dependent branch can require a capability only after its result is known. To promise coverage of every branch, account for all such capabilities in advance.

This is what makes the approach attractive for CI. A host capable of running the selected functions and providing the relevant resources can exercise a long application history without installing the full platform application. A mobile rendering claim still needs a suitable renderer. A receiver-side claim still needs an independent receiver. **Eligibility to run and sufficiency of evidence are separate questions.**

## A parallel with the earlier checkpoint scopes

The [original test scoping table](../../../../archive/OTHER-DEV-OPS-PROJECT.md#L98) arrived at a similar classification from the DevOps side. Read across its infrastructure, storage and API columns to recover the environment. The trigger and regime select a profile. Code scope and test scope select what to exercise.

| Earlier checkpoint | Closest interpretation of its proposed environment |
| --- | --- |
| Pre-commit, pre-push and pre-PR/MR | The same controlled local environment with different changed-code scopes. Stateful local emulation could extend it. |
| Promotion to test | Pre-populated storage and live third-party calls, with internal and platform services controlled |
| Promotion to staging | Internal services join the live boundary. Platform services remain controlled. |
| Promotion to production | A representative platform environment with all three service groups participating. Timing and performance enter the test scope. |

The correspondence is approximate. The original API column splits live integration by ownership. Its platform services are a different dimension from the client runtime in the five-row table. UI simulation remains independently selectable, and the mathematical model can accompany any checkpoint.

[AWS Emulator](https://aws.amazon.com/about-aws/whats-new/2026/11/aws-emulator-now-available/) makes stateful local simulation worth revisiting. Supported SDK requests can exercise a shared in-memory service state within a run. [Fidelity varies by behaviour](https://docs.aws.amazon.com/emulator/latest/userguide/fidelity.html), and [policy evaluation and account or Region separation have limits](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html). Which observations transfer to a deployed environment is a separate question for each requirement.
