# Scope and evidence

[Advanced Options](../../../../../../forge/docs/internal/visaris/mobile-application/settings.md#advanced-options) and [Sign Out](../../../../../../forge/docs/internal/visaris/mobile-application/settings.md#sign-out) describe the workspace at `c96c3a19`. Each interaction history starts with a fresh workspace. Its response gives the resulting choices, prompt and progress indicators, the effective preferences (including dispatch completion scope) and the parent sign-out request emitted by the last action. The input called `canaryChanged` denotes the worker's Options switch.

## Observable behaviour

- [SET-003](../../../../test-spec/testing/02-workspace-and-settings/SET-003-advanced-options.md) supplies a reset cycle. Start with all three optional choices enabled and online completed work disabled. Switch Options off and on. The three choices remain off. The online preference stays off. The model proves the cycle for either online value.
- [AUTH-008](../../../../test-spec/testing/01-sign-in/AUTH-008-sign-out-local-work.md) motivates cancellation and confirmation. Dismissing the prompt restores the idle button. Confirming closes the prompt, shows progress and requests sign-out once. The parent handles retries, session removal and ownership of retained work.
- Effective project and completed-work preferences contribute to [SET-004](../../../../test-spec/testing/02-workspace-and-settings/SET-004-project-step.md) and [SET-008](../../../../test-spec/testing/02-workspace-and-settings/SET-008-browse-completed-work.md). Rendering the wizard and enforcing role eligibility are separate responsibilities.

## Extent of the guarantee

[SettingsPane](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/SettingsPane.swift) offers a change to each visible toggle. A toggle flips its selected value. The four subordinate switches appear only when Options is on. The modal confirmation offers confirmation or dismissal. While sign-out is in progress the sign-out button is disabled and preference changes remain available. The model assumes the view delivers only these interactions. UI parity checks must establish the actual availability of each control.

Options on gives 16 preference combinations. Options off gives two, distinguished by the online preference retained through a reset. Each combination can be idle, confirming or signing out. For each of these 54 views, the generator builds an interaction history and appends each available action. This yields 100 transitions from idle, 36 from confirmation and 82 during sign-out, plus one initial observation.

The F* `history` refinement requires each action to be offered after its prefix. The generation controls check that the 54 views are distinct, include the initial view and are closed under the offered actions. `lemma_conforms` supplies a consistent witness and `lemma_unique` fixes the resulting observation for each decision. The Swift bindings replay each history in chronological order from initialisation. The model assumes deterministic responses at the same observable view and makes no cross-launch persistence claim.
