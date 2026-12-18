<requirements>

# Submission under the trial assumptions

<requirement id="decide" variable_1="edit" variable_2="form" variable_3="decision">

- **1.** When a worker edits a draft, the submission form shall determine whether the edited draft is eligible for submission.

<requirement id="classify" variable_1="form" variable_2="gate">

- **1.1.** The submission form shall classify this draft as eligible exactly when the trimmed spelling of this edit contains one to five Unicode scalar values.

</requirement>
<requirement id="clean" variable_1="form" variable_2="strip">

- **1.2.** The submission form shall remove only the leading and trailing U+0020 spaces from the supplied text.

</requirement>
</requirement>
<requirement id="pending" variable_1="occupied" variable_2="form" variable_3="show-pending">

- **2.** While an attempt occupies the form, the submission form shall show that attempt as pending at each presentation.

<requirement id="repeat" variable_1="repeat-attempt" variable_2="form" variable_3="no-extra">

- **2.1.** When the worker attempts to activate Submit again, the submission form shall issue no additional request in response to that attempt.

</requirement>
<requirement id="allow-edit" variable_1="form" variable_2="editable">

- **2.2.** The submission form shall allow the worker to edit the draft.

</requirement>
</requirement>
<requirement id="recover" variable_1="failure" variable_2="form" variable_3="retain">

- **3.** If a submission fails with a retryable error before any further edit, the submission form shall retain the exact draft spelling supplied for that submission.

</requirement>
<requirement id="standalone" variable_1="export" variable_2="sanitiser" variable_3="strip">

- **4.** Where a standalone sanitiser is provided, the standalone sanitiser shall remove only the leading and trailing U+0020 spaces from the supplied text.

</requirement>
<requirement id="draft-text" variable_1="draft-value" variable_2="alphabet">

- **5.** The draft text shall consist of a finite sequence of Unicode scalar values, including the empty sequence.

</requirement>
<requirement id="initial" variable_1="launch" variable_2="form" variable_3="fresh-view">

- **6.** When a worker opens a new form, the submission form shall present an empty draft with no submission status.

</requirement>
<requirement id="controls" variable_1="form" variable_2="advertise">

- **7.** The submission form shall present the availability of its submission actions consistently through every supported interaction route.

<requirement id="enable-submit" variable_1="form" variable_2="submit-rule">

- **7.1.** The submission form shall make Submit available exactly when the current draft is eligible and no attempt occupies the form.

</requirement>
<requirement id="enable-retry" variable_1="form" variable_2="retry-rule">

- **7.2.** The submission form shall make Retry available exactly when the latest attempt has a retryable failure on the current draft revision and no attempt occupies the form.

</requirement>
</requirement>
<requirement id="activate" variable_1="press" variable_2="form" variable_3="admit">

- **8.** When a worker attempts a submission action, the submission form shall start exactly one attempt for an available action and none for an unavailable action.

<requirement id="start-new" variable_1="new-press" variable_2="form" variable_3="snapshot">

- **8.1.** If the permitted action is Submit, the submission form shall start a fresh submission of the current draft revision.

</requirement>
<requirement id="start-retry" variable_1="retry-press" variable_2="form" variable_3="replay-snapshot">

- **8.2.** If the permitted action is Retry, the submission form shall start a new attempt for the same submission and draft revision.

</requirement>
</requirement>
<requirement id="origin" variable_1="receipt" variable_2="message" variable_3="source">

- **9.** When the receiver obtains a submission request, the received request shall correspond to exactly one earlier permitted activation.

</requirement>
<requirement id="dispatch" variable_1="start" variable_2="form" variable_3="deliver">

- **10.** When a worker invokes an available submission action, the submission form shall deliver exactly one request to the receiver if the transport admits delivery and none if the connection is refused.

<requirement id="payload" variable_1="received" variable_2="message" variable_3="send-clean">

- **10.1.** When the receiver obtains this attempt’s request, the received request shall carry the trimmed text of the submitted revision.

</requirement>
<requirement id="envelope" variable_1="received" variable_2="message" variable_3="metadata">

- **10.2.** When the receiver obtains this attempt’s request, the received request shall use the agreed destination, method and content type.

</requirement>
<requirement id="correlate" variable_1="received" variable_2="message" variable_3="key">

- **10.3.** When the receiver obtains this attempt’s request, the received request shall carry the stable key of its logical submission.

</requirement>
</requirement>
<requirement id="settle" variable_1="start" variable_2="form" variable_3="publish">

- **11.** When a worker invokes an available submission action, the submission form shall display the outcome selected by the first timely result or the expiry of that attempt.

<requirement id="confirm" variable_1="accepted" variable_2="form" variable_3="confirmed">

- **11.1.** If the attempt succeeds, the submission form shall display confirmation for its submitted text.

</requirement>
<requirement id="reject" variable_1="rejected" variable_2="form" variable_3="rejected-view">

- **11.2.** If the service rejects the draft, the submission form shall show a validation error.

</requirement>
<requirement id="recoverable" variable_1="transient" variable_2="form" variable_3="error-view">

- **11.3.** If the attempt has a retryable outcome, the submission form shall show a recovery error.

</requirement>
<requirement id="expire" variable_1="silent" variable_2="form" variable_3="deadline">

- **11.4.** If no result arrives before the logical deadline, the submission form shall enter recovery at that deadline.

</requirement>
<requirement id="release" variable_1="form" variable_2="unlock">

- **11.5.** The submission form shall release this attempt’s restriction on submission at the completion checkpoint.

</requirement>
<requirement id="preserve" variable_1="form" variable_2="current-text">

- **11.6.** The submission form shall preserve the latest draft revision through completion.

</requirement>
</requirement>
<requirement id="authorise" variable_1="displayed" variable_2="form" variable_3="prior-success">

- **12.** When a confirmation appears, the submission form shall have received a timely successful acknowledgement for the current attempt.

<requirement id="precedence" variable_1="form" variable_2="prior-pending">

- **12.1.** The submission form shall have visibly indicated that attempt as pending before the confirmation.

</requirement>
</requirement>
<requirement id="obsolete" variable_1="late" variable_2="form" variable_3="unchanged">

- **13.** When an outcome arrives for an already resolved attempt, the submission form shall preserve the current draft, status and available actions.

</requirement>
<requirement id="deduplicate" variable_1="replay-service" variable_2="endpoint" variable_3="commit-once">

- **14.** Where the service supports replay protection, the receiver shall record exactly one contribution per distinct accepted submission key.

</requirement>
<requirement id="isolate" variable_1="interaction" variable_2="others" variable_3="unaffected">

- **15.** When a worker interacts with one form, the other open forms shall behave as they would without that interaction.

</requirement>
<requirement id="portable" variable_1="platforms" variable_2="clients" variable_3="agree">

- **16.** Where several clients support the same interaction, the supported clients shall agree on the common observations under equivalent histories.

</requirement>
<requirement id="performance" variable_1="timed-run" variable_2="form" variable_3="within-budget">

- **17.** Where the reference performance conditions hold, the submission form shall display confirmation within the agreed time from activation.

</requirement>
</requirements>
