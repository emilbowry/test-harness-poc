<trial-variables id="trial-variables">

# The variable definitions

[Experiment](README.md) · [Requirements](requirements.md) · [Tests](tests.md) · [Tree rule](../02-composition.md#tree-rule)

Read [requirement 10.1](requirements.md#payload) as an example. Its three references are `received`, `message` and `send-clean`. The parent binds an attempt. The event selects a request for that attempt. The subject is the message actually received. The action compares its decoded text with the value of [`clean`](requirements.md#clean) applied to the **submitted revision**. That revision can differ from the one currently on screen.

This is a closed interpretation of the trial document. Each table row beginning with a variable ID supplies the type or relation for that name. The other notation describes the values they share. All choices about this example belong to the trial.

<values id="values">

## The history supplied to a requirement

Use a sequence of externally ordered occurrences with distinct identities. A logical instant can contain several ordered events. Preserve that order. If independent observations leave it ambiguous, consider all compatible orders before deciding the claim.

| Value | Fields or interpretation |
| --- | --- |
| Form $f$ | A particular open instance on a particular target. |
| Revision $e$ | The form, an edit occurrence and the exact scalar sequence $x(e)$. Launch supplies an initial empty revision. Clearing and retyping the same string makes a new revision. |
| Interaction $p$ | Form, route, action and occurrence, including blocked attempts. |
| Submission $s$ | A fresh identity and the revision captured by a permitted Submit. |
| Attempt $a$ | Submission, initiating interaction and logical start time. Retry binds the same $s$ and a different $a$. |
| Reception $r$ | Independent receiver observation with destination, method, content type, body, replay key and exchange identity. |
| Result $z$ | Client-boundary delivery for an exchange, carrying bytes or a transport failure. An endpoint commitment and a client delivery are distinct events. |
| Presentation $v$ | Observation of the editor, visible status, controlled actions, their cues and accessibility information at a declared observation point. |

The reference state is calculated from the history of supplied interactions, environment events and scheduled observations. The observed client state is separate. For instance, use the submitted input and the length law to decide whether an attempt **is owed**, even when the actual button looks disabled.

The harness can name an attempt by its initiating interaction. It needs independent evidence to associate a reception or delivery with that attempt, such as an isolated exchange controlled by the fixture. The replay key is shared across retries. It cannot identify an individual attempt. An ambiguous match leaves the affected judgement unresolved.

</values>
<choices id="choices">

## Trial choices

The [benchmark](../../../../../test-cases.md) leaves choices open. These concrete values make counterexamples possible. Replacing one changes the affected tests without changing any of the five grammatical forms. They have no authority outside this experiment.

| Choice | Trial value |
| --- | --- |
| Text | Trim only U+0020 at the two edges, preserve the remaining scalars verbatim and allow $1$ through $5$ scalars after trimming. |
| Input and presentation | Support editing during a submission. Submit and Retry are separate actions. Retry is offered only for the same revision. A new Submit always means a new logical submission. |
| Routes | For this trial declare keyboard and pointer on the web and touch on each mobile client. Check the corresponding accessibility tree on each platform. The submission controls have button roles and names matching their actions. Add any further supported route to the same checks. |
| Receiver | A controlled local service named `fixture`. The agreed request is `POST /entries` to that service, `application/json`, with string field `text` and `Idempotency-Key` header. Compare decoded fields. |
| Delivery | Each accepted invocation has one reliable exchange unless specifically refused. Interruptions in this trial occur after reception. The receiver can accept a request and then lose its reply. Replay protection is enabled for the ledger experiment. |
| Outcome ownership | The first timely result resolves its attempt. Timeout resolves an attempt with no timely result. A later outcome cannot take ownership of the display. |
| Logical time | Start at time $t_0$. Expiry is $d=t_0+10$ logical ticks. A result is timely exactly when delivered to the client **before** $d$. Expiry wins a tie. |
| Actual time | For the physical budget only, use a warm, isolated, single-client run on a designated reference device with an immediate successful local service. Require a visible confirmation within $250$ ms of activation. This sample bound needs a nominated device and measured run to support any real claim. |
| Equality | Compare semantic values at corresponding observations. Exclude incidental IDs, localised wording, native pixels and unrelated headers. Compare identity relationships such as key reuse within each execution. |

<outcomes id="outcomes">

### Deciding the outcome

For each owed attempt inspect the first delivered result before $d$. Evaluate response bodies independently of the client. The alphabet below is deliberately closed for this experiment. An unclassified input outside it needs a decision.

| Controlled result | Outcome | Recovery policy |
| --- | --- | --- |
| HTTP `200` with JSON object `{"accepted":true}` | Success | Show the submitted clean text as confirmed. |
| HTTP `422` | Rejection | Show a validation error. No Retry for this result. |
| HTTP `503`, refusal or interruption | Recoverable | Show a recovery error. Retry depends on the current revision. |
| HTTP `200` with malformed JSON or any decoded value outside the success shape | Recoverable | Treat the payload as unusable. No confirmation. |
| No timely result | Recoverable at $d$ | Same recovery rule. Later deliveries are obsolete. |

A refusal is independently injected at connection setup. An interruption follows an actual reception. A successful acceptance whose acknowledgement is dropped belongs to the last row for the client. The receiver can already have recorded a contribution.

</outcomes>
<occupation id="occupation">

### Defining occupation without inspecting the button

Process each supplied action using the prefix immediately **before** its occurrence. A permitted action creates an owed attempt immediately. Its interval starts at that action, before another input, a render or an HTTP reception. A second action sees the updated reference interval even when the screen still shows the old frame.

Let $p_1(a)$ be the first scheduled presentation after activation. Require a pending indication there, even on instant success. Let $q(a)$ be the first scheduled presentation strictly after both $p_1(a)$ and resolution. The trial gives the harness a first presentation before expiry and a presentation at the deadline just after a timeout decision, within the same logical tick. A response just before expiry can complete at that same presentation with its earlier outcome.

$$
\begin{equation}
I(a)=[\operatorname{press}(a),q(a))
\end{equation}
$$

At presentation points inside $I(a)$ the expected state is pending. At $q(a)$ require the selected outcome and release the restriction for $a$. At other times the most recent presented state remains visible until a further presentation. A quiet frame before any input is also observable. The scheduled points come from the environment, independently of whether the client actually paints a change. A missing required change at an established point is a violation. An observer that cannot establish the point leaves the check unresolved.

This publication rule is stronger than eventual release. It lets us try a finite T5 test and exposes its extra assumption. Removing the bound leaves a progress obligation. No finite unsuccessful wait by itself refutes eventual release.

</occupation>
</choices>
<matches id="matches">

## Subjects and modifiers

Each modifier contributes the matches of its grammatical form. Bind the values shown below once per match. A child inherits the parent's values. A declaration can also refer to an exported family elsewhere in this document when its arguments are available.

| Variable ID | Subject or configuration |
| --- | --- |
| `form` | The form of the enclosing interaction, attempt, outcome or presentation. At the root of `controls`, range over open forms and their presentations. |
| `draft-value` | A candidate value for the [draft type](requirements.md#draft-text). |
| `sanitiser` | A standalone call with argument of type `draft-text` and raw return. |
| `message` | The actual receiver record selected by this event, including malformed records. |
| `endpoint` | The replay-protected receiver and its independent contribution ledger. |
| `others` | Every open form distinct from the interaction's form, paired with the same instance in the comparison execution. |
| `clients` | Realisations of the same interaction history on each supported target. |
| `export` | Configurations with a standalone sanitiser. Its argument is independent of form state. |
| `replay-service` | Configurations in which the service promises one commitment per accepted key. |
| `platforms` | React, Android and Swift configurations with common semantic actions and corresponding environment inputs. |
| `timed-run` | Each valid Submit under the physical measurement conditions above. |

| Variable ID | Match and values bound |
| --- | --- |
| `launch` | Each fresh form opening, binding $f$ and its initial revision. |
| `edit` | Each supplied edit, including an empty spelling, binding $f$ and the resulting revision $e$. |
| `press` | Each attempted Submit or Retry, including a keyboard or pointer or touch attempt against a disabled action. |
| `new-press` | The enclosing press is a permitted Submit. |
| `retry-press` | The enclosing press is a permitted Retry. |
| `start` | A press permitted by [the two availability laws](requirements.md#controls). Bind the owed $a,s,e,f$ even if the target fails to act. |
| `occupied` | Each interval $I(a)$, with its attempt and form. Separate adjacent attempts by identity. |
| `repeat-attempt` | A further Submit press on that form strictly after the opening press within $I(a)$. |
| `receipt` | Every observed submission request, including those with no obvious origin and those sent to a wrong destination. |
| `received` | Each reception attributed to the enclosing $a$. Attribution must be independent of whether its content is correct. |
| `accepted` | The selected outcome of $a$ is Success. |
| `rejected` | The selected outcome of $a$ is Rejection. |
| `transient` | The selected outcome of $a$ is Recoverable. |
| `silent` | There was no timely result for $a$. This also matches `transient`. |
| `failure` | A recoverable outcome at $q(a)$ with no edit since the captured revision. |
| `displayed` | Every new confirmation or change of confirmed submission on a form. Seek the current attempt independently of the text that happens to be shown. |
| `late` | Every result for an already resolved attempt, including a duplicate for the current attempt or a result for a superseded one. |
| `interaction` | A supplied edit or action on one instance. Match the same environment on the others with that interaction omitted. |

</matches>
<laws id="laws">

## Action invariants

Each action below supplies a relation on the bound values and the observations. An observation must still allow bad values. In particular, decoding a receiver record into an already valid request would discard precisely the violations we are looking for.

| Variable ID | Value, editor or interaction law |
| --- | --- |
| `alphabet` | All finite sequences of Unicode scalar values, including the empty sequence. |
| `strip` | $S(x)$ removes the maximal leading and trailing runs of U+0020. On an edit bind `clean(e)` to $S(x(e))$. On a standalone call require that exact return. |
| `gate` | The decision $b(e)$ is true exactly when the scalar count of `clean(e)` is in $[1,5]$. |
| `decision` | Establish the decision for this edit. The two children share $e$. A later decision cannot stand in for it. |
| `fresh-view` | At the first presentation the draft is empty and there is no pending, error or confirmation status. |
| `advertise` | For each supported route the visual cue and accessible role, name and enabled state convey the same expected availability. Submit remains identifiable when disabled. Unavailable Retry may be absent. Check effective operation through `admit`. |
| `submit-rule` | Submit is permitted exactly when $b(e)$ is true for the current revision and there is no occupying attempt. The initial empty revision is ineligible. |
| `retry-rule` | Retry is permitted exactly when no attempt occupies the form, the last completed attempt failed recoverably and its revision is still current. |
| `admit` | A permitted press starts one observable attempt. A blocked press starts none. Every start belongs to one such press. Inspect effects and subsequent behaviour at the external boundary. |
| `snapshot` | Bind a fresh $s$ to the form and its revision at the press. Name the first attempt by that press. |
| `replay-snapshot` | Bind the prior $s$ and its exact revision to a new attempt identified by the Retry press. |
| `show-pending` | At every scheduled presentation inside $I(a)$ show pending for $a$, excluding simultaneous success or failure. |
| `no-extra` | No extra request may be caused by a repeated activation, even after $I(a)$ ends. |
| `editable` | A supplied edit is accepted and the editor displays its exact spelling at the ensuing presentation. It leaves the snapshot of $a$ unchanged. |

| Variable ID | Request or outcome law |
| --- | --- |
| `source` | For every $r$ require exactly one earlier permitted press with an exchange attributable to that reception. |
| `deliver` | Count **all** receptions attributed to $a$ through the end of its exchange. Expect one for admitted delivery and zero for refusal. |
| `send-clean` | Require successful decoding and membership of the observed `text` in [`Payload(e)`](#payload-type) for the captured revision. A missing field or decoding failure violates this relation. |
| `metadata` | Compare the destination, method and content type with the receiver contract. |
| `key` | Each logical submission has one replay key. Two observed keys agree exactly when their logical submissions agree within the receiver's scope. |
| `publish` | At $q(a)$ show the selected terminal status of $a$. Preserve that status through idle presentations until a new relevant interaction. |
| `confirmed` | Show confirmation identifying the submitted clean spelling of $a$. |
| `rejected-view` | Show a validation error for $a$. |
| `error-view` | Show a recovery error for $a$. |
| `deadline` | When the attempt has no timely result, require the recovery transition at $d$, with pending before it. |
| `unlock` | At $q(a)$ remove this attempt's restriction. Other reasons for disabling an action still apply. |
| `current-text` | The editor at $q(a)$ contains the exact latest spelling, including edits after activation. |
| `retain` | The editor at recovery contains $x(e)$ for the submitted revision. Under `failure` this follows from `current-text`. |
| `prior-success` | For a new confirmation require an earlier matching timely successful delivery for the latest attempt of this form. |
| `prior-pending` | The same attempt has an earlier visible pending presentation. |
| `unchanged` | Across an obsolete delivery, the editor, status and actions agree with the continuation without that delivery, holding other events fixed. A scheduled update for a newer attempt can still occur. |

| Variable ID | Environment or comparison law |
| --- | --- |
| `commit-once` | At receiver settlement, the ledger has exactly one contribution for each accepted key, even if the request was accepted twice. |
| `unaffected` | Across the paired executions compare other forms' drafts, statuses, actions and outstanding exchanges at corresponding cuts. Include later completions of previously outstanding work. |
| `agree` | Compare the common view, availability, eligible decisions, request fields and outcome sequence at corresponding cuts. Rename fresh identities consistently. Judge each execution against its own laws as well. |
| `within-budget` | Subtract the externally timestamped activation from the first visible matching confirmation. Require an elapsed duration of at most $250$ ms under the trial conditions. |

<payload-type id="payload-type">

### A requirement that exports a dependent type

The [payload requirement](requirements.md#payload) exports the permitted field type for a given submitted revision. The existing [clean spelling](requirements.md#clean) determines its only admissible value.

$$
\begin{equation}
\operatorname{Payload}(e)=\{y:\operatorname{DraftText}\mid y=S(x(e))\}.
\end{equation}
$$

The revision is fixed by the press before inspecting the receiver. For each associated request require its decoded field to inhabit this type. If the checker could choose any revision after seeing the field, a constant payload could always be justified by inventing a matching input. Keep the raw observation unrestricted so the judge can represent missing fields and malformed bytes.

The [reverse derivation](reconciliation.md#missing-binding) shows how to recover this parameter when a weaker field type lets the wrong implementation through.

</payload-type>
</laws>
<dependencies id="dependencies">

## What the composition rule has to supply

The following dependencies explain why these definitions can be turned into tests without prescribing their order on the page.

| Reference | Provided statically | Bound by this history |
| --- | --- | --- |
| `gate → clean → strip` | A family mapping a revision to its trimmed spelling | The edit selected by `decide` |
| `send-clean → clean → strip` | The same family | The earlier revision captured by `start-new` or preserved by `start-retry` |
| `start → enable-submit, enable-retry` | Permission laws | The prefix before this press, including any prior occupation |
| `received → dispatch` | The enclosing attempt type | The exchange for that press and the actual receiver record |
| `prior-pending → authorise` | The required earlier presentation | The same current attempt as the confirmation |
| `unaffected → others` | A projection and a condition relating two histories | Instances held fixed when one interaction is removed |

There is an apparent cycle. Permission depends on occupation, which depends on earlier permitted presses. At step $i$ read the state obtained from the first $i-1$ events and only then incorporate the current event. This is induction on a finite prefix. A definition asking whether the current press is permitted **after** incorporating its own occupation would be circular.

The definitions distinguish an owed attempt from an observable exchange. A purely internal duplicate start with identical external behaviour cannot be counted by this harness. The extrinsic claim concerns distinguishable pending work, requests and results. Similarly, a fixture that cannot see other destinations cannot establish absence of every outbound request.

</dependencies>
</trial-variables>
