# One form, five generation rules

This is the earlier XML experiment. The [tagged Markdown experiment](README.md#tagged-markdown) uses the new grammar and its own source requirements. In particular, the XML example explicitly combines count and content in `OnePost`. The short Markdown example only forbids extra requests caused by a repeat. The larger Markdown trial gives dispatch and payload their own laws.

The experiment asks how far we can get by fixing the interpretation of the **hierarchy** and the five **modifiers**, then putting the application's invariants in its six kinds of **variable**. The [working example](requirements/submission.xml) exercises all five forms. The [live implementation](engine/native/README.md) uses the larger tagged trial. The XML plan remains a separate model experiment.

## What the hierarchy generates

Walk the tree in document order. Give each child the path of enclosing requirements, the identity of the child itself and the definitions it explicitly uses. A shape definition contributes a type and its invariants to consumers. A behavioural requirement contributes its own batch of experiments. Check the parent even if it has children. Keep siblings independent unless a reference establishes a dependency.

A parent trigger describes when the parent's action is due. A child can explicitly reuse that event by ID. Otherwise it supplies its own modifier, defaulting to Basic. No sequence of production calls follows from sibling order. Where a future domain needs an inherited assumption beyond the enclosing identities, give that assumption a variable and specify how it is bound.

In this example the form is declared under `enable`. Its child `draft` refers to that form. A neighbouring requirement `recover` references both the form and the child's preservation action. All three see the same type. The child can check a draft before any edit event. Recovery has to reach an actual retryable failure.

## What the modifiers generate

The [generator](engine/test-generation/Generate.fst) is polymorphic in all four prefix variable types, the supplied operation and the witness type. It has no vocabulary for HTTP, text or UI controls. Each row below is a proposed rule for generating an experiment from an applicable witness.

| Modifier | Schedule per witness | Where the action is checked |
| --- | --- | --- |
| Basic | Establish the scoped instance. | In that instance. |
| When event | Record the prior context, then cause or await the event in the same fixture. | At the specified consequence of that occurrence. |
| While state | Enter the state, exercise a continuation while it holds, then leave it, retaining one history. | At entry and during the state. |
| If condition | Produce separate histories for the true and false branches. | In the true branch. |
| Where feature | Select separate environments with and without the feature. | In the enabled environment. |

A boundary probe asks whether the expected context occurred. A false condition supplies no authority to assert the opposite action. For example, the requirement to retain the draft after a retryable failure leaves the successful submission's clearing policy open.

The [judge](engine/judge/Judge.fst) returns `Outside` for an established inactive point. If the intended context cannot be established or active evidence is missing it returns `Unresolved`. Only a reached, active obligation with adequate evidence can pass or fail. Record unavailable environments and missed paths. A scheduled feature-off case cannot establish that such a configuration exists.

These are finite sampling rules. A While invariant over every instant still needs a suitable trace or proof. Some states have no reachable exit. Some events cannot be forced. A variable must declare those limits, or a missing capability remains open. The pilot uses reachable examples with exit and both alternatives. The rules alone do not give an exhaustive generator for arbitrary histories.

## What belongs to the variables

| Variable | Supplies | Example |
| --- | --- | --- |
| Object | Identity, representation, domain, available operations and observable resources | The form uses the entry type defined by three separate requirements. |
| Event | A stimulus or event source and evidence of the occurrence | Establish an edit with the intended spelling. |
| State | An entry path, a way of staying in the state and evidence of exit | Hold the first HTTP response, attempt Submit again, then release it. |
| Condition | A predicate and ways of obtaining relevant branch witnesses | Deliver a retryable response or a successful response. |
| Feature | A capability and the environments that realise each configuration | Select a build with or without the independent sanitiser export. |
| Action | The observable relation, the evidence it needs and when it falls due | Compare the displayed draft to the original input, or received text to the trimmed value. |

[Variables.fst](engine/variables/Variables.fst) supplies one small vocabulary. The raw text domain includes invalid entries. The provisional normalisation strips only U+0020 at either end, preserving interior spaces, NBSP, BOM and tabs. Validate one to five Unicode scalar values **after** trimming. The example bound is data. The pilot grammar accepts maxima from 1 to 256 to bound materialised samples.

The 13 candidates include the empty input, spaces only, padded and unpadded values at the limit, a non-BMP scalar and a combining sequence. Nine can be submitted at the example bound. The same `OriginalDraft` action therefore produces different experiments under two modifiers without any special case for either requirement ID.

| Requirement | Modifier | Inputs | Runs per input | Planned runs |
| --- | --- | ---: | ---: | ---: |
| enable | When | 13 | 1 | 13 |
| draft | Basic | 13 | 1 | 13 |
| reject-duplicate | While | 9 | 1 | 9 |
| recover | If | 9 | 2 | 18 |
| sanitise | Where | 13 | 2 | 26 |
| **Total** | | | | **79** |

These are planned histories including boundary probes. [Example.fst](checks/Example.fst) checks the per-clause counts, scope, reuse and schedule shapes. No client contributed evidence to them.

## The execution boundary

The clients in [React](targets/react), [Jetpack Compose](targets/android) and [SwiftUI](targets/swift) each implement the same screen independently. The [live run](engine/native/README.md) uses F* for procedure selection, process and device I/O, observation and judgement. The platform-specific invocation and UI bindings live beside the clients. There are no generated per-case native test files.

The native bridge has one job. For a bound export, marshal its input, invoke the actual function and return its native result or a call error. A void return is a legitimate result. A generated export should compile against the real signature. A missing symbol or a mismatched signature is a binding/build failure.

```text
F* plan ──────── input ───▶ executor ──▶ exported operation
        ◀─────── result ────────────────┘

F* runner ──▶ fixture lifetime, UI driver, clock, endpoint, observers
          ◀── raw evidence tied to this instance, step and interval
F* judge  ──▶ verdict for each active obligation
```

A schedule names harness operations. The executor never accepts a schedule, an assertion, a request to inspect the screen or a command to release a response. The harness can operate a separate platform driver when the question concerns actual interaction. A direct call to the submission function cannot establish that a button was reachable.

For `" a "`, a While experiment would work as follows.

1. The harness launches one clean client, starts a local HTTP receiver and begins recording. It enters the draft through the UI, verifies the entry and activates Submit.
2. Hold the actual first request. Establish that it belongs to this run and that the client is pending. Read the transmitted text at the receiver. The active action requires exactly one body containing `"a"`.
3. Attempt activation again through the driver while the response is held. Establish the attempt independently of the button's advertised availability. Check the accumulated request history again, including the first request.
4. Release the response and establish exit. Close the recording interval only with adequate evidence that relevant deliveries have drained. A missing request log or an arbitrary sleep cannot establish absence of a second request.

For the If experiment, use a fresh client and deliver a retryable failure. Observe the restored draft through a separate UI probe. The raw spelling must survive. A second run takes the success branch. The recovery clause makes no assertion there. A later confirmation requirement can use that very branch.

## Smallest useful platform trial

1. Bind the pure sanitiser on one client and check the real return. Then exercise the connected form against the offline endpoint. Use a single endpoint contract and prevent access to deployed services during the trial.
2. Introduce one fault at a time. Change the length unit, validate the raw spelling, transmit the untrimmed value, permit a duplicate request or restore the trimmed draft. Require each claimed detection to name the first distinguishing observation. Check visual or accessibility cues separately from actual activation. Leave geometry open until measured.
3. Repeat the same checks on the other two clients. Record the specification revision, client revision, requirement and variable IDs, supplied witness, actual schedule, observations and verdict. A watchdog limits execution. A product deadline needs its own requirement.
4. Freeze the generator and platform bindings. Recombine existing variables in a new clause, for example preserving the raw spelling while a request is pending. The test succeeds as a generation experiment if the new clause alone produces the intended schedule, observation and distinguishing witness. If a new invariant needs new information, record exactly which variable or observer is missing.

One harder follow-up compares two independent drafts with identical trimmed text. It requires equal wire text and distinct restored drafts. This tests whether the variable vocabulary can supply paired histories and correlate their observations. The current single-draft witness cannot establish that relational claim on its own.

Keep general natural-language inference, live-service compliance, automatic exploration of arbitrary interleavings, delivery orchestration and coverage infrastructure outside this experiment.
