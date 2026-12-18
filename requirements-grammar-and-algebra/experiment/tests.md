<trial-tests id="trial-tests">

# Hand-derived test definitions

[Experiment](README.md) · [Requirements](requirements.md) · [Variables](variables.md) · [Original cases](../../../../../test-cases.md)

Each row instantiates a requirement over a chosen input or history. The **laws** column names the principal requirements by stable ID. Include their enclosing matches, the definitions of their inputs and every other applicable obligation. The **check** column specifies the distinguishing observation for that row. The **counterexample** column describes a result the judge should reject.

**Bold IDs** identify the original PoC selection. No row assumes the corresponding native test has run.

The [reverse derivation](reconciliation.md#discoveries) records additional probes and an open requirement discovered by perturbing these histories. Keep that list separate so the original benchmark remains an independent check.

<notation id="notation">

## Reading a definition

A definition has five parts. Fix the environment, construct the stimulus, identify the applicable requirements, collect independent observations and apply the laws to those observations. An action in the history is something to try. A required observation belongs in the judge. If a forced schedule fails to occur, report which precondition is missing. Never manufacture a receipt, pending state or confirmation to keep a test moving.

| Operation | Meaning |
| --- | --- |
| `Call(x)` | Invoke the standalone sanitiser and retain the actual return. A call error fails its return obligation. |
| `Edit(x)` | Supply that spelling and take the next presentation. A deletion or clear is a distinct edit. |
| `Send(a)`, `Retry(a)` | Attempt that action by a supported route. Name the expected exchange $a$ for later observations. Neither operation implicitly waits for a render. |
| `Begin(x,a)` | `Edit(x) → Send(a)` on a fresh form unless a continuing form is specified. |
| `Hold(a)` | Withhold the result, record the first pending checkpoint and collect the receiver record independently. The events can occur in either order. |
| `Open(x,a)` | `Begin(x,a) → Hold(a)`. The default transport admits delivery. |
| `End(a,z)` | Deliver result $z$ on $a$ before expiry and observe the completion checkpoint. If the first presentation has yet to occur, record it too. |
| `Due(a)` | Supply no timely result. Advance logical time to expiry, observing just before and at the deadline. |
| `Probe` | Repeat the same prefix in separate fixtures for the visual, accessibility and effective interaction checks below. |
| `Close` | After the named checks, release any still-held ordinary reply with success and collect the log through completion and an idle presentation. Preserve deliberately dropped or refused outcomes. |

The [trial choices](variables.md#choices) fix the endpoint and outcome alphabet. `OK` is a successful acknowledgement, `Reject` is HTTP `422` and `Fail` is HTTP `503`. In every case the harness controls the environment. The executor need only take an input and return the raw result or call error.

Unless stated otherwise, start with a fresh instance, available fixtures and complete observation of the named channels. End every row with `Close`. Record intermediate observations **when specified**, including those before a reply is released. Check request counts over the whole named interval. A finite quiet interval establishes absence there only.

| Observation | Decision procedure |
| --- | --- |
| `Text(a)` | Decode the body independently at the receiver, select the text field and compare exact scalar sequences. An absent or malformed field fails. |
| `Count` | Count actual receptions, including duplicates and unattributed traffic. Specify the exchange when counting a subset. A broken observer cannot certify zero. |
| `Pending(a)` | The pending indication is visible for this submission and excludes confirmation or error. |
| `Confirmed(a,x)` | A new confirmation following the successful acknowledgement for $a$ displays clean text $x$. Require the identity and order as well as the text. |
| `Recovery(a)` | The pending restriction has ended, a recovery error is shown and Retry is available if the revision has not changed. |
| `Available(action)` | At the checkpoint compare the cue, role, accessible name and enabled state. Exercise each supported keyboard, pointer or touch route in a fresh replay. An available action starts its expected exchange. An unavailable one causes none. |
| `Same` | Compare the named projections at corresponding observations. Resolve fresh identities consistently within each run before comparing. |

An unsuccessful attempt to use a broken **product** control can refute availability. An incapable driver leaves that observation unresolved. When a requested cause is established but a required response is missing at its stipulated checkpoint, the check fails even if that prevents a later step.

</notation>
<transformation id="transformation">

## Transformation

[Standalone law](requirements.md#standalone) · [Trim family](requirements.md#clean)

For D1–D11 vary the left edge, interior and right edge of a scalar sequence. Use the literals below as independent witnesses. For D12–D14 quantify over the indicated domains, then sample any finite subset for execution. Keep the supplied witness as a minimum example. Check each actual return against `strip` as well as the named relation.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| **D1** | `standalone` | `Call("hello")` | `"hello"` | `"hell"` |
| **D2** | `standalone` | `Call(" hello")` | `"hello"` | Leading space remains |
| **D3** | `standalone` | `Call("hello ")` | `"hello"` | Trailing space remains |
| **D4** | `standalone` | `Call("  hello  ")` | `"hello"` | `" hello "` after a single pass |
| **D5** | `standalone` | `Call("   ")` | `""` | A space remains |
| **D6** | `standalone`, `draft-text` | `Call("")` | `""` | Rejecting empty input |
| **D7** | `standalone` | `Call("a  b")` | `"a  b"` | `"a b"` |
| **D8** | `standalone` | `Call("a\tb")` | `"a\tb"` | `"a b"` |
| **D9** | `standalone` | `Call("\u00A0a\u00A0")` | `"\u00A0a\u00A0"` | `"a"` |
| **D10** | `standalone` | `Call("a😀b")` | `"a😀b"` | A replacement character |
| **D11** | `standalone` | `Call("&<>\"")` | `"&<>\""` | HTML entities appear |
| **D12** | `standalone` | For any draft $x$, bind `y = Call(x)`, then `z = Call(y)`. Try `"  a  "` | $z=y$ | Second pass removes another space |
| **D13** | `standalone` | Generate $x$ with no U+0020 at either edge, including empty. Try `"a  b"` | `Call(x) = x` | Internal spaces collapse |
| **D14** | `standalone` | For any $x$ and nonnegative $n,m$, call on $x$ and on $x$ padded by $n,m$ spaces. Try `"a"` with $2,1$ | Returns agree | Padded version alone changes |

The algebraic cases use closure of the domain under $S$ and uniqueness of the clean representative. A constant implementation can satisfy D12 and D14. Its concrete output still has to satisfy the original relation.

</transformation>
<validation id="validation">

## Validation

[Edit scope](requirements.md#decide) · [Length](requirements.md#classify) · [Transformation](requirements.md#clean)

For every row perform `Edit(x)` while unrestricted. Check the exact value supplied, the transformed value where the export exists and the eligibility decision. Repeat on each target. If only the UI is available, [the Submit rule](requirements.md#enable-submit) links an idle form's availability to the decision. That establishes the composed behaviour at this boundary. It cannot identify which private operation is faulty.

| Case | Laws | Input $x$ | Check after trimming | Counterexample |
| --- | --- | --- | --- | --- |
| V1 | `classify`, `clean` | `""` | $0$, ineligible | Zero is allowed |
| V2 | `classify`, `clean` | `"a"` | $1$, eligible | Lower bound is exclusive |
| V3 | `classify`, `clean` | `"abcde"` | $5$, eligible | Upper bound is exclusive |
| V4 | `classify`, `clean` | `"abcdef"` | $6$, ineligible | Overlong draft accepted |
| V5 | `classify`, `clean` | `"   "` | $0$, ineligible | Raw count permits submission |
| V6 | `classify`, `clean` | `"  abcde  "` | $5$, eligible | Raw count prevents submission |
| **V7** | `classify`, `clean` | `"abcd😀"` | $5$, eligible | UTF-16 counts $6$ |
| **V8** | `classify`, `clean` | `"abcde\u0301"` | $6$, ineligible | Grapheme counting or composition gives $5$ |
| **V9** | `classify`, `clean` | `"abcdé"` | $5$, eligible | Decomposition gives $6$ |

</validation>
<ui id="ui">

## Instantaneous interface

[Presentation](requirements.md#controls) · [Actual activation](requirements.md#activate)

Apply `Probe` to every row. Use separate replays so the keyboard test cannot change the state seen by a later touch test. For a disabled action use a genuine attempted interaction, including an alternative route if supported. For an available action connect the attempted interaction to a real exchange. Inspect the specified view before the probe changes it.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| **U1** | `initial`, `controls` | Open a fresh form | Editor empty, no status, Submit unavailable | Restored stale draft |
| **U2** | `enable-submit`, `activate`, `dispatch` | `Edit("a")` | Submit available | Action appears enabled but discards activation |
| **U3** | `enable-submit`, `activate` | `Edit("abcdef")` | Submit unavailable | Keyboard bypasses disabled button |
| **U4** | `pending`, `controls`, `repeat` | `Open("a",a)` | `Pending(a)`, Submit unavailable | Only the visual cue changes |
| **U5** | `confirm`, `authorise` | `Open("a",a) → End(a,OK)` | `Confirmed(a,"a")` | Success clears status without a confirmation |
| **U6** | `recoverable`, `enable-retry`, `start-retry` | `Open("a",a) → End(a,Fail)` | `Recovery(a)` and a usable Retry | Inert Retry link |

</ui>
<histories id="histories">

## Interaction histories

[Submissions](requirements.md#activate) · [Completion](requirements.md#settle)

Keep a single target instance through each history. At every `Hold` check pending and the corresponding request. Repeated names denote the same bound value. Distinct attempt letters name distinct exchanges.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| **H1** | `decide`, `classify`, `enable-submit` | Enter `"hello"`, append `"o"`, delete that character, clear | Submit available, unavailable, available, unavailable at the successive edits | Disabled state survives deletion |
| H2 | `pending`, `payload`, `confirm` | `Open("  hi  ",a) → End(a,OK)` | First inspect pending, then read `Text(a)="hi"` from the log, then acknowledge and check `Confirmed(a,"hi")` | Confirms before acknowledgement |
| **H3** | `recover`, `enable-retry`, `start-retry`, `payload`, `confirm` | `Open("  hi  ",a) → End(a,Fail) → Retry(b) → Hold(b) → End(b,OK)` | At failure `Recovery(a)` with `"  hi  "` intact. Both fields `"hi"`, same submission, `Confirmed(b,"hi")` | Editor restored from cleaned text |
| H4 | `recoverable`, `enable-retry`, `start-retry`, `confirm` | `Open("a",a) → End(a,Fail) → Retry(b) → Hold(b) → End(b,Fail) → Retry(c) → Hold(c) → End(c,OK)` | Retry usable after both failures, three attempts of one submission, confirmation for $c$ | Retry works only once |
| H5 | `start-new`, `correlate`, `payload`, `authorise`, `confirm` | `Open("A",a) → End(a,OK) → Edit("B") → Send(b) → Hold(b) → End(b,OK)` | Different keys, fields `"A"` then `"B"`, pending for $b$ then a fresh `Confirmed(b,"B")` | Reusing the first success |

</histories>
<effects id="effects">

## External effects

[Origin](requirements.md#origin) · [Dispatch](requirements.md#dispatch)

Collect receiver records independently of the call's return. Where absence across all destinations is claimed, include an independent outbound traffic observer. Require full coverage of the chosen interval. E1 and E8 are finite challenges to universal prohibitions.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| E1 | `origin` | `Edit("hello")`, observe two idle turns without submitting | `Count = 0` through the final idle turn | Typing posts the draft |
| **E2** | `enable-submit`, `activate`, `origin` | `Edit("   ")`, attempt Submit on every route in separate replays | No attempt or reception through closure | Hidden Enter handler sends raw spaces |
| **E3** | `activate`, `dispatch`, `origin` | `Open("hi",a) → End(a,OK)` | Exactly one reception, attributed to $a$ | Two identical requests |
| **E4** | `dispatch`, `payload`, `clean` | `Open("  hi  ",a)` | `Text(a)="hi"` | Receiver gets `"  hi  "` |
| **E5** | `payload`, `clean` | `Open("&<>\"",a)` | Receiver decodes `"&<>\""` exactly | Extra escaping survives decoding |
| E6 | `dispatch`, `envelope` | `Open("hi",a)` | At `fixture` observe `POST /entries` and `application/json` | Valid body at a different path |
| E7 | `start-retry`, `dispatch`, `correlate`, `payload` | `Open(" a ",a) → End(a,Fail) → Retry(b) → Hold(b) → End(b,OK)` | Exactly two receptions, distinct attempts, same key and text `"a"` | Automatic third attempt |
| E8 | `origin`, `dispatch` | `Open("a",a) → End(a,OK)`, keep idle for two further turns | Count stays at one through closure | Background resubmission after success |

</effects>
<concurrency id="concurrency">

## Concurrency and scheduling

[Occupation](variables.md#occupation) · [Late results](requirements.md#obsolete) · [Replay](requirements.md#deduplicate)

A scheduled outcome is a stimulus. Establish the relevant order in the evidence. A failed attempt to deliver an obsolete response does not exercise its handling.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| **C1** | `activate`, `enable-submit`, `repeat`, `dispatch` | `Begin("a",a)`, press Submit again before the first render, then `Hold(a) → End(a,OK)` | Evidence of both inputs before the render. Exactly one reception through closure | Lock begins at render and two requests escape |
| C2 | `pending`, `repeat`, `dispatch` | `Open("a",a)`, repeat Submit after reception while reply withheld, then `End(a,OK)` | First request observed before repeat. No additional reception through closure | Second exchange while visibly pending |
| **C3** | `expire`, `start-retry`, `confirm`, `obsolete` | `Open("a",a) → Due(a) → Retry(b) → Hold(b) → End(b,OK)`, then deliver `Fail` on $a$ | Verify timeout, distinct attempts, confirmation for $b$, actual late delivery, unchanged confirmation and draft at next presentation | A's error replaces B's success |
| C4 | `allow-edit`, `start-new`, `payload`, `preserve`, `confirm` | `Open("A",a) → Edit("B") → End(a,OK)` | Editor shows `"B"` before and after completion. Request and confirmation concern `"A"` | Old completion rolls back the editor |
| C5 | `start-retry`, `correlate`, `deduplicate` | `Open("a",a)`, record acceptance but drop acknowledgement, `Due(a) → Retry(b) → Hold(b)`, accept again, `End(b,OK)` | Two receptions with the same key, one ledger contribution and a confirmation for $b$ | Fresh retry key commits twice |

</concurrency>
<failures id="failures">

## Failure classification

[Outcome partition](variables.md#outcomes) · [Publication](requirements.md#settle)

Start with `Open(" a ",a)` except where specified. Verify the bytes or transport event actually supplied. Check the raw editor remains `" a "`, the pending restriction ends, and each unsuccessful completion excludes a confirmation. Inspect Retry using the current revision. Use the independent logical clock, with $d$ denoting expiry.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| F1 | `settle`, `confirm` | `End(a,OK)` | `Confirmed(a,"a")`, no Retry | Success treated as error |
| F2 | `reject`, `preserve`, `enable-retry` | `End(a,Reject)` | Validation error, original draft, no Retry | Rejection offered as a transient fault |
| F3 | `recoverable`, `enable-retry` | `End(a,Fail)` | `Recovery(a)` | Server failure removes Retry |
| F4 | `dispatch`, `recoverable`, `release` | `Begin(" a ",a)` with connection refused. Observe first and completion presentations | Refusal, no reception, `Recovery(a)` | Permanent spinner after refusal |
| F5 | `recoverable`, `release` | Break the connection after reception and before a complete response | One reception, `Recovery(a)` | Pending restriction survives interruption |
| F6 | `expire`, `recoverable` | `Due(a)` | Pending before $d$, `Recovery(a)` at $d$ | Silence leaves the form pending forever |
| **F7** | `settle`, `recoverable` | Deliver HTTP `200` with the single byte `{` | `Recovery(a)`, no confirmation | Any HTTP success confirms |
| F8 | `settle`, `recoverable`, `authorise` | Deliver HTTP `200` with `{"ok":true}` | No confirmation, `Recovery(a)` | Any decoded object confirms |
| F9 | `settle`, `confirm` | Deliver `OK` at $d-1$ | Success owns the result even if the next presentation is at $d$ | Deadline overrides an earlier delivery |
| F10 | `expire`, `obsolete` | `Due(a)`, deliver `OK` at $d+1$ | Recovery remains after the late delivery | Late success replaces timeout |

The two neighbours leave the tie undecided. Add a probe at exactly $d$ under the chosen expiry rule. This is a further witness of `expire`, outside the numbered benchmark.

</failures>
<relationships id="relationships">

## Related executions

[Comparison laws](variables.md#laws) · [Derivation of R1](README.md#paired)

The first two cases are consequences of individual laws. The last two use an explicit comparison context. Match the stated environment and vary only the named input or intervention.

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| **R1** | `clean`, `payload`, `recover` | For each of `" hello"` and `"hello "` in separate fresh fixtures, `Open(x,a) → End(a,Fail)` without edits | Both received values equal `"hello"`. Each editor equals its own raw input, hence the editors differ | Both editors restore the identical wire value |
| **R2** | `start-new`, `envelope`, `payload`, `dispatch` | Compare `Open("hello",a)` with a fresh run of `Edit("wrong") → Edit("") → Edit("hello") → Send(b) → Hold(b)` | Same destination, method, content type, decoded text and counts. Fresh key values may differ | Stale draft is sent in the second run |
| R3 | `isolate`, `pending`, `confirm` | Open forms A and B, enter `"a"` and `"b"` respectively. Compare submitting A with omitting that action. Repeat with B's reply already held, then complete B in both runs | Same editor, status, actions and pending exchanges on B at matched cuts. B's own completion still succeeds | Submitting A cancels B's exchange |
| R4 | `portable`, `controls`, `payload`, `recover`, `confirm` | Replay V7, V8 and the H3 history independently on React, Android and Swift with matched outcomes | Judge each target first. Compare the common projections including per-attempt status, request text and control availability | All three count UTF-16 units and agree on the wrong verdict |

</relationships>
<time-tests id="time-tests">

## Temporal behaviour

[Publication points](variables.md#occupation) · [Ordering laws](requirements.md#authorise) · [Physical timing](requirements.md#performance)

| Case | Laws | Construct | Check | Counterexample |
| --- | --- | --- | --- | --- |
| T1 | `pending`, `precedence` | `Begin("a",a)`, return success immediately before the first presentation, then inspect both presentations | Visible `Pending(a)` strictly precedes `Confirmed(a,"a")` | Fast reply skips the pending frame |
| **T2** | `authorise`, `confirm` | `Open("a",a)`, withhold success through two more presentations, then `End(a,OK)` | No confirmation before actual delivery. Every confirmation has an earlier matching success | Optimistic confirmation while response is still held |
| T3 | `pending`, `expire` | `Open("a",a)`, keep silent through `Due(a)` and record each scheduled presentation before $d$ | Pending throughout the covered points. A gap in presentation capture leaves that interval unresolved | One intermediate frame drops pending |
| **T4** | `expire`, `release`, `enable-retry` | `Open("a",a)`, leave silent at $d-1,d,d+1$ | Pending at $d-1$, recovery first visible at $d$ and retained at $d+1$ | Timeout occurs a tick early or late |
| T5 | `release`, `enable-submit`, `activate` | Complete `Open("a",a)` with each outcome class while the draft remains valid. Probe Submit after completion | Restriction released at $q(a)$ under the trial bound. A fresh activation starts a distinct attempt | Pending lock survives completion |
| T6 | `performance` | Under the physical trial conditions capture activation and visible confirmation of `"a"` with the same monotonic clock | Duration at most $250$ ms. Include the rendering interval. If measurement uncertainty spans the bound, leave unresolved | Return occurs at $40$ ms and visibility at $270$ ms |

For T5, observing a release supplies a witness for eventual release. Missing the chosen checkpoint refutes the stronger trial rule. A late release may still satisfy the original unbounded claim. For T6 the logical ticks in T4 provide no timing evidence.

</time-tests>
</trial-tests>
