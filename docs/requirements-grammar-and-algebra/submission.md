<requirements>

# Submission

<requirement id="decide" variable_1="edit" variable_2="form" variable_3="decision">

- **1.** When a worker edits a draft, the submission form shall determine whether the edited draft is eligible for submission.

<requirement id="classify" variable_1="form" variable_2="gate">

- **1.1.** The submission form shall classify this draft as eligible exactly when the trimmed spelling of this edit contains one to five Unicode scalar values.

</requirement>
<requirement id="clean" variable_1="form" variable_2="strip">

- **1.2.** The submission form shall remove only the leading and trailing U+0020 spaces from the supplied text.

</requirement>
</requirement>
<requirement id="pending" variable_1="waiting" variable_2="form" variable_3="show-pending">

- **2.** While a submission is awaiting a reply, the submission form shall indicate that this submission is pending.

<requirement id="repeat" variable_1="repeat-attempt" variable_2="form" variable_3="no-extra">

- **2.1.** When the worker attempts to activate Submit again, the submission form shall issue no additional request in response to that attempt.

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
</requirements>
