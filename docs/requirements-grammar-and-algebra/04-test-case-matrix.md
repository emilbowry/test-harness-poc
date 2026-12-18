<case-matrix id="case-matrix">

# 4. What can the grammar express?

[Overview](README.md) · [Grammar](01-grammar.md) · [Composition](02-composition.md) · [Generation](03-generation.md) · [Worked requirements](submission.md) · [Original cases](../../../../test-cases.md)

Can we express the distinction a case is designed to expose? If so, have we actually required it? Can we construct the two situations and tell their observations apart?

This table records the starting assessment for [the small example](submission.md). The [subsequent experiment](experiment/README.md) gives explicit candidate laws for the open rows. Compare any ID here with the same ID in the [hand-derived test definitions](experiment/tests.md). The [trial choices](experiment/variables.md#choices) are provisional.

Consider **C1** and **C2**. The worked example forbids an extra request while a reply is outstanding. Two activations can arrive before that interval starts. The same grammar can constrain both histories, but the written requirement only settles the second. Giving the sibling requirements an order would settle neither.

<status id="status">

## Reading and updating the table

One row corresponds to one ID in [the benchmark](../../../../test-cases.md). **Bold IDs** mark the experiments selected there for the PoC. Keep those IDs fixed as the requirements change. The status compares the claim with [the worked document](submission.md) and its [variable definitions](01-grammar.md#vocabulary). It describes a design assessment. No row reports a generated or executed test.

| Status | What would justify it |
| --- | --- |
| Direct | Instantiating a written requirement settles the claim under its stated preconditions. |
| Derived | The claim follows by combining or reapplying written laws. Record the derivation. |
| Partial | A relevant part follows. The row names the further relationship still needed. |
| Add | The benchmark supplies a definite constraint that can be written using the existing forms. The example omits it. |
| Decide | The form can pose the question. Choosing the correct observation requires a policy, parameter or environmental contract. |
| Gap | Even with the intended policy and variables defined, we cannot express the distinction. Retain the two histories the language conflates. |

The **form and constraint** column gives a candidate interpretation in the [tree rule](02-composition.md#tree-rule). Basic, When, While, If and Where denote the five existing forms. A nested clause shares the enclosing bindings. Pairing, counting, ordering and projection are operations on typed values or histories. None is an extra sentence prefix.

The last two columns separate a way to construct witnesses from the evidence needed to judge them. A proposal to inject a fault, deliver an obsolete reply or observe a rendered frame still needs a capable environment. An unavailable observation leaves the verdict unresolved.

| Scope | Direct | Derived | Partial | Add | Decide | Gap | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| All cases | $21$ | $3$ | $8$ | $18$ | $17$ | $0$ | $67$ |
| PoC selection | $14$ | $3$ | $6$ | $9$ | $4$ | $0$ | $36$ |

[D · Transformation](#transformation) · [V · Validation](#validation) · [U · UI](#ui) · [H · Histories](#histories) · [E · Effects](#effects) · [C · Concurrency](#concurrency) · [F · Failures](#failures) · [R · Relationships](#relationships) · [T · Time](#time)

</status>
<transformation id="transformation">

## Data transformation

[Source experiments](../../../../test-cases.md#1-data-transformation) · [Standalone requirement](submission.md#standalone) · [Derivation of the three laws](03-generation.md#canonicalisation)

Here $S$ removes maximal runs of U+0020 at the two ends. Compare scalar sequences exactly. The Where clause selects configurations that provide the standalone operation. A length limit on submission would be an unjustified limit on these inputs.

| Case | Status | Form and constraint | Construct | Observe |
| --- | --- | --- | --- | --- |
| **D1** | Direct | Where export, `strip` preserves clean text | `"hello"` | `"hello"` |
| **D2** | Direct | Where export, remove the prefix | `" hello"` | `"hello"` |
| **D3** | Direct | Where export, remove the suffix | `"hello "` | `"hello"` |
| **D4** | Direct | Where export, remove both maximal runs | `"  hello  "` | `"hello"` |
| **D5** | Direct | Where export, the interior may be empty | `"   "` | `""` |
| **D6** | Direct | Where export, `draft-text` includes empty | `""` | `""` |
| **D7** | Direct | Where export, preserve internal runs | `"a  b"` | Both spaces remain |
| **D8** | Direct | Where export, preserve a tab | `"a\tb"` | The tab remains |
| **D9** | Direct | Where export, only U+0020 qualifies | `"\u00A0a\u00A0"` | Both non-breaking spaces remain |
| **D10** | Direct | Where export, preserve each scalar | `"a😀b"` | The original sequence |
| **D11** | Direct | Where export, preserve punctuation | `"&<>\""` | Identical text without output encoding |
| **D12** | Derived | Where export, $S(S(x))=S(x)$ | Call again with the actual first result | Equality of the two returns |
| **D13** | Derived | Where export, clean inputs are fixed points | Generate $x$ with neither edge a space, including empty | Return equals $x$ |
| **D14** | Derived | Where export, equal interiors give equal results | Vary left and right padding independently on the same $x$ | Equal returns for padded and original inputs |

</transformation>
<validation id="validation">

## Validation and cross-platform consistency

[Source experiments](../../../../test-cases.md#2-validation-and-cross-platform-consistency) · [Decision](submission.md#decide) · [Length rule](submission.md#classify) · [Spelling](submission.md#clean)

Each row instantiates When `edit` with the two Basic children. The decision counts scalars in $S(x)$, inclusive from $1$ to $5$. Repeat each spelling on each target. Establish the value actually supplied to the decision. A disabled control under an unrelated restriction cannot establish ineligibility.

| Case | Status | Form and constraint | Construct | Observe |
| --- | --- | --- | --- | --- |
| V1 | Direct | When edited, below minimum | `""` | Ineligible |
| V2 | Direct | When edited, at minimum | `"a"` | Eligible |
| V3 | Direct | When edited, at maximum | `"abcde"` | Eligible |
| V4 | Direct | When edited, above maximum | `"abcdef"` | Ineligible |
| V5 | Direct | When edited, trimming empties a nonempty draft | `"   "` | Ineligible |
| V6 | Direct | When edited, count the trimmed value | `"  abcde  "` | Eligible |
| **V7** | Direct | When edited, one supplementary scalar counts once | `"abcd😀"` | Eligible, distinguishing UTF-16 counting |
| **V8** | Direct | When edited, a combining mark counts separately | `"abcde\u0301"` | Ineligible, distinguishing grapheme counting |
| **V9** | Direct | When edited, preserve the precomposed spelling | `"abcdé"` | Eligible. Compare with V8 before any normalisation |

</validation>
<ui id="ui">

## Instantaneous UI behaviour

[Source experiments](../../../../test-cases.md#3-instantaneous-ui-behaviour) · [Pending indication](submission.md#pending) · [Repeated activation](submission.md#repeat)

Availability needs a defined set of supported input routes. For each route compare the visible cue, the accessibility role, name and enabled state, the attempted interaction and its consequence. A control can appear enabled and discard the event. A disabled-looking control can still send a request.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| **U1** | Add | When launched, constrain the initial view | Start a fresh instance before edits | Empty entry and disabled Submit |
| **U2** | Partial | If eligible and unrestricted, require availability | Enter a valid draft on an idle form | `gate` decides eligibility. Add enabled presentation and a working activation |
| **U3** | Partial | If ineligible, require unavailability | Enter empty and overlong drafts | Add disabled cues and blocked routes to the negative decision |
| **U4** | Partial | While waiting, require pending and unavailable Submit | Withhold the reply | `pending` and `repeat` constrain the cue and extra requests. Add unavailable controls across routes |
| **U5** | Add | When success is acknowledged, require confirmation | Complete the current attempt | Its confirmation becomes visible |
| **U6** | Add | If retryable, require error and recovery action | Supply a retryable failure | Error visible and Retry operable. Retaining text alone allows both to be absent |

</ui>
<histories id="histories">

## Interaction histories

[Source experiments](../../../../test-cases.md#4-state-transitions-and-interaction-histories) · [Recovery](submission.md#recover)

Bind a single form across each history. The order in the construction column selects an experiment. A product obligation needs an explicit relationship between the corresponding events or states.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| **H1** | Partial | When edited, bind a fresh decision for each occurrence | Enter `"hello"`, append `"o"`, delete it, clear | Decisions alternate yes, no, yes, no. Add the U2 and U3 link to the control |
| H2 | Partial | When submitted, relate that attempt to pending, delivery and success | Submit `"  hi  "`, hold then acknowledge | Pending is covered. Add reception of `"hi"` and matching confirmation |
| **H3** | Partial | If retryable, retain the draft. When retried, bind a new attempt | Fail `"  hi  "` without editing, retry, succeed | `recover` preserves the original spaces. Add Retry, a second payload `"hi"` and confirmation |
| H4 | Add | If retryable, require recovery for every such outcome | Fail twice, retry after each failure, then succeed | Retry remains usable both times and the final attempt confirms |
| H5 | Add | When submitted, bind a fresh submission and its own result | Complete A, enter B, complete B | B's request uses B and B gets a new confirmation tied to B |

</histories>
<effects id="effects">

## External effects

[Source experiments](../../../../test-cases.md#5-external-effects)

Count requests at an independent receiver. Absence and exact counts require a complete observation interval with a justified end. Define the point at which an attempt is counted. Losing a reply can leave a perfectly good reception in the receiver's record.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| E1 | Add | While editing before submission, require zero requests | Enter valid text and wait before activating | Empty receiver record up to submission |
| **E2** | Add | When activation is attempted, If ineligible require zero requests | Attempt submission of an invalid spelling | No attributable request through the observation boundary |
| **E3** | Add | When a valid submission starts, require exactly one reception in the normal environment | Submit once with reliable delivery | One matching request and no duplicates |
| **E4** | Add | When submitted, equate the received field with $S(x)$ | Submit `"  hi  "` | Receiver decodes `"hi"`. Eligibility alone leaves the payload open |
| **E5** | Add | When submitted, preserve the intended scalar sequence through encoding | Send the D11 spelling | Independently decoded field equals the intended value |
| E6 | Decide | When submitting, constrain request metadata | Capture a real request at the boundary | Specify endpoint, method and content type, then compare all three |
| E7 | Decide | When retried, group attempts by logical submission | Fail once then retry | Specify retry count and payload policy. Compare every reception with its attempt |
| E8 | Add | While idle after success, exclude new submissions | Leave the confirmed form untouched | No new reception over the covered interval. An unbounded claim needs stronger evidence |

</effects>
<concurrency id="concurrency">

## Concurrency and scheduling

[Source experiments](../../../../test-cases.md#6-concurrency-and-scheduling) · [Obsolete reply analysis](03-generation.md#late-failure) · [Ordering by identity](02-composition.md#orders)

Use distinct identities for a logical submission, each attempt, each input occurrence and each render. A test that fails to realise a required order leaves that schedule unexercised.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| **C1** | Add | When the same valid intent is activated twice before the next render, require a single request | Establish both activations precede that render | Confirm the schedule and count one reception. The second activation can precede `waiting` |
| C2 | Direct | While `waiting`, When `repeat-attempt`, apply `no-extra` | Start from a received request, withhold its reply, activate again, then release | No additional request attributable to the repeat. Existence of the first is a precondition here |
| **C3** | Decide | When a superseded attempt fails, preserve the current attempt's confirmed status if the latest owns it | Time out A, retry B, confirm B, deliver A's failure | Define ownership and supersession. Establish actual late delivery and compare B's status across it |
| C4 | Decide | While pending, When edited, distinguish submitted and current revisions | Submit A, edit to B, complete A | Specify whether editing is allowed and which revisions supply the editor and confirmation |
| C5 | Decide | If an acknowledgement is lost, relate retries by submission identity | Accept, drop the reply, retry | Define replay guarantees. Count HTTP attempts and committed contributions independently |

</concurrency>
<failures id="failures">

## Failure classification

[Source experiments](../../../../test-cases.md#7-failure-classification)

A fault can be constructible before an expected reaction is known. For example, malformed bytes and a well-formed value with a missing field exercise different boundaries. Select the outcome using evidence from the environment. Classifying an error as retryable because the client showed Retry would make the test circular.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| F1 | Add | When success arrives for the current attempt, require confirmation | Return a conforming success | Matching confirmation |
| F2 | Decide | If rejected by validation, constrain the error and editor | Supply a validation rejection | Define the message and which draft survives |
| F3 | Decide | If a server error occurs, classify retryability | Supply a server error | Define the recovery offered for that class |
| F4 | Decide | If connection fails before acceptance, classify the failure | Refuse the connection | Define the required recovery action |
| F5 | Decide | When an established connection breaks, constrain pending status | Interrupt the exchange at a known point | Define the state and when the pending restriction must end |
| F6 | Decide | While awaiting a reply, identify the timeout event | Keep the endpoint silent and advance logical time | Set the clock origin, deadline and required response |
| **F7** | Decide | If decoding fails, constrain the outcome | Return malformed bytes and establish delivery | Define the response to unreadable data, including whether retry is offered |
| F8 | Add | If a decoded response violates the required shape, exclude confirmation | Deliver a well-formed value outside the response type | No false confirmation for that attempt. Supply the response type to generate a counterexample |
| F9 | Decide | If the reply precedes the deadline, select the applicable branch | Deliver at the last representable instant before expiry | Define which arrival event counts and the permitted outcome |
| F10 | Decide | If the deadline precedes the reply, apply the late policy | Deliver at the first representable instant after expiry | Define late handling and verify which event won |

</failures>
<relationships id="relationships">

## Relationships between executions

[Source experiments](../../../../test-cases.md#8-relationships-between-independent-executions) · [Deriving R1](03-generation.md#paired-drafts)

The subject can be a typed pair or family of histories. Declare the inputs that must agree, the variation allowed and the projection to compare. R3 instead needs two participants in one shared environment so that interference remains possible.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| **R1** | Partial | Basic over a pair, substitute the transmission and retention laws | Independently submit `" hello"` and `"hello "`, then fail both without edits | `recover` fixes each original. Add E4 to establish equal received text |
| **R2** | Decide | Basic over paired histories with the same final draft and environment | Compare direct entry with `"wrong"`, clear, then the same entry | Choose the request fields required to agree. E4 would settle the text field alone |
| R3 | Add | When A submits, preserve B's unrelated state and pending work | Use two live instances and vary A's submission | Compare B with its evolution under the same external events without A's action |
| R4 | Decide | Where supported, compare each platform's projection of the same history | Replay on React, Android and Swift under matched conditions | Define common observations and allowed variation. Also check each against its individual laws |

</relationships>
<time id="time">

## Temporal behaviour

[Source experiments](../../../../test-cases.md#9-temporal-behaviour) · [Precedence and progress](02-composition.md#required-history)

Order, duration and progress have different evidence needs. An event log may settle order. A controllable logical clock can separate deadline cases. A physical budget requires a measured environment.

| Case | Status | Form and constraint | Construct | Observe or supply |
| --- | --- | --- | --- | --- |
| T1 | Add | When confirming, require a strictly earlier visible pending state for that attempt | Arrange a very fast success as well as a held reply | Ordered observations of rendered states. A pending flag alone is insufficient |
| **T2** | Add | When confirming, require a strictly earlier successful acknowledgement for that attempt | Withhold success and then release it | Correlate receipt and display. An old success cannot justify a new confirmation |
| T3 | Partial | While the reply is outstanding, require pending through the specified interval | Withhold the reply and observe across the interval | `pending` supplies the cue. Define the timeout boundary and justify coverage between samples |
| **T4** | Decide | When the logical deadline is reached without a reply, require recovery | Advance to just before, at and past the deadline | Supply the deadline, tie rule and recovery state. Observe the actual transition |
| T5 | Add | When an attempt completes, require eventual release of its restriction | Finish a request and track that restriction | Witness release. A finite wait alone cannot refute unbounded progress |
| T6 | Decide | Where the measurement environment holds, bound elapsed time | Run with controlled workload and a physical clock | Specify start, end, budget and environment. Measure externally across those points |

</time>
<change id="change">

## How to move a row

- **Adding one law can move several rows.** A candidate for E4 uses three references. This fragment is hypothetical and sits outside the worked requirements.

    ```markdown
    <requirement id="transmit" variable_1="valid-submit" variable_2="form" variable_3="send-clean">

    - **6.** When a worker submits an eligible draft over a reliable connection, the submission form shall deliver one or more requests to the receiver, each carrying the trimmed spelling of that draft.

    </requirement>
    ```

    Let `valid-submit` bind the submitted revision and its form under reliable delivery. Let `send-clean` require a reception for that submission whose decoded text equals `clean(e)` for the edit supplying that revision. If several receptions are possible, require that equality for each. The references still fit in the opening tag. The typed definition supplies the binding from the submission to the edit.

    Under these assumptions E4 becomes Direct. R1 becomes Derived for retryable failures without intervening edits. Substituting $S(x)=S(y)$ gives equality of the received fields. Applying `recover` separately preserves two distinct originals. E3 stays open because two identical receptions would satisfy this content law.

- **C3 needs a decision about status ownership.** Two histories agree through B's confirmation and the delivery of A's obsolete failure. One keeps B confirmed and the other shows A's error. If the latest attempt owns the status, the following candidate distinguishes them.

    ```markdown
    <requirement id="keep-confirmation" variable_1="obsolete-failure" variable_2="form" variable_3="preserve-confirmation">

    - **7.** When a failure arrives for an earlier attempt after the current retry has been confirmed, the submission form shall preserve the confirmation for that retry.

    </requirement>
    ```

    `obsolete-failure` binds the failure, earlier attempt A, current retry B and their common submission. A and B must be distinct. The event belongs to A and follows B's confirmation. `form` selects the instance handling that submission. `preserve-confirmation` compares B's displayed status immediately before and after handling the failure, holding unrelated events fixed.

    The event can carry several values within one variable. Defining which attempt is current requires a policy independent of the displayed status. C3 chooses a timeout followed by a successful retry as one way to reach this situation. The harness still has to establish that the late failure reached the client.

- **A genuine grammar gap needs a counterexample.** Keep a pair of histories with different required verdicts, identify the missing binding or relation and show why the existing forms cannot carry it. An opaque variable meaning “passes case C3” supplies no such derivation. So far these cases give no reason to infer behaviour from sibling order.

</change>
</case-matrix>
