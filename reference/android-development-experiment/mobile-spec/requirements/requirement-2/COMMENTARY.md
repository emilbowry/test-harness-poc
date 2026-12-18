# Worker access and workspace review notes

Draft for human review against the [frozen mobile reference](../../../../../forge/docs/internal/visaris/mobile-application/sources.md) at `c96c3a1919aede3645a0877c4ada42be2d0d758e`. A source path describes the baseline behaviour. The numbered rules propose what the migration must preserve. These cases still need independent executable observations.

## Scope and sources

| Rules | Frozen behaviour | Independent scenarios |
| --- | --- | --- |
| 2.1–2.3 | [Restoration](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-the-app-restores), [credential submission](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-a-submission-does) | [AUTH-001–003 and AUTH-005](../../../test-spec/testing/01-sign-in/) |
| 2.4–2.5 | [Account lookup and authority](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#when-the-app-asks-for-the-account), [recovery](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#unable-to-open-your-workspace) | [AUTH-004](../../../test-spec/testing/01-sign-in/AUTH-004-administrator-only.md), [AUTH-007](../../../test-spec/testing/01-sign-in/AUTH-007-retry-workspace.md) |
| 2.6–2.7 | [Membership and roots](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#where-the-choices-come-from), [configuration lifetime](../../../../../forge/docs/internal/visaris/mobile-application/model.md#which-version-applies), [delivery](../../../../../forge/docs/internal/visaris/mobile-application/sync.md#which-configuration-opens) | [PUB-001–003](../../../test-spec/testing/14-published-configuration/) |
| 2.8–2.9 | [Worker tabs](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#worker-tabs), [Settings identity](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#user-project-and-membership) | [SET-001](../../../test-spec/testing/02-workspace-and-settings/SET-001-worker-destinations.md), [SET-002](../../../test-spec/testing/02-workspace-and-settings/SET-002-switch-projects.md) |
| 2.10–2.12 | [Clock and renewal](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#session-clock-and-foreground-checks), [sign-out](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#signing-out) | [AUTH-006](../../../test-spec/testing/01-sign-in/AUTH-006-session-deadline.md), [AUTH-008](../../../test-spec/testing/01-sign-in/AUTH-008-sign-out-local-work.md) |

[Requirement 1](../requirement-1/REQUIREMENT.md) owns the option and confirmation decisions, stored deadline choice and local expiry predicate, and construction of runtime configuration. Here those decisions affect access, work and requests. Requirement 3 owns changes to the visible work lists.

## Conditions for observing the rules

- Use controlled credentials, a controllable clock and disposable session storage. Distinguish a failed read from a readable empty record. Compare an expired cold launch with expiry during an open workspace. A suspended app may miss the scheduled check until foregrounding.
- Email submission accepts empty input. The challenge binds the username at the first password submit. Edit the displayed email before answering the challenge to distinguish it from a second login. Password policy and temporary password lifetime belong to the identity provider.
- A full password result supplies identity, access and refresh token strings. The local identity token reader needs three segments and a readable Base64URL payload with nonempty subject and numeric expiry. The service authorises its issuer, audience, purpose, subject and time. Simulate provider rejection separately from a transport failure or a refused API operation.
- The account route is authenticated `GET /me`. A successful remote result needs HTTP 200 and a decodable account. A tenant worker has at least one membership with a subject, tenant and nonnegative role index. A tenant with no memberships fails at the service. Cached authority may predate a grant change. A successful offline restoration cannot establish current service permission.
- A project root is the membership's tenant. The baseline checks distinct roots in sorted order, requesting missing deliveries with `GET /configuration/roots/{rootId}`, a single encoded path component, HTTP 200 and a 20-second request timeout. A usable cached default skips that startup request. Test a missing root alongside a working root, then a changed publication alongside an existing inspection. See [the project model](../../../../../forge/docs/internal/visaris/mobile-application/model.md#from-publication-to-the-device).
- For membership labels, prefer the semantic role name when present, otherwise its identifier. Ignore surrounding whitespace, blank and UUID-shaped labels. Compare names across role indices. A membership's position in the account is independent of its role index. Two roles in one tenant share local work. The local work store assumes a fixed issuer for subject and tenant.
- A sign-out returning to Email can still report failed deletion. Observe the record on the next launch and the global request separately. Use a second subject and return to the first to check that saved work remains private and recoverable.

## Decisions still open

- The baseline can consume the only restoration attempt before a failure to remove an expired record. Retry is offered even then. Agree how a second attempt should recover without an account.
- Fresh configuration can lose top-level role policy on the frozen client. Its fallback picks the first work configuration with the most roles. Confirm which source takes precedence when those names differ.
- The frozen app can discard an open editor. It can also apply competing membership results in completion order. Sections 2 and 9 propose keeping the last deliberate selection when an earlier request finishes late. Unsaved edits across a deliberate workspace change and stopping a request already sent remain separate questions.
- The reference uses Apple notification registration. Android delivery, registration and background timing require platform decisions. The refresh rules here start with an accepted publication.

## Credential visibility and empty memberships

[Login and password replacement](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#email-and-password), lines 58–60, cover secure entry and the equivalence of keyboard and button submission. A [successfully decoded empty worker list](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#first-choice-and-later-switches), line 225, reaches the defensive branch in 2.7.11. The [current account service](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-can-reach-a-workspace) instead rejects a tenant with no memberships. Rule 13.9.4 governs that service response. The user can still leave through recovery.

## Robustness probe: expired credentials for another owner

Three `authorize` fixtures (`other-expired/*`) substitute another owner's already-expired session record behind a live `SessionClient` actor before calling `bearerToken(for:)` for the originally restored account. Both `2.11.1` (saved account differs) and `2.11.2` (local session expired) apply and require refusing the token request without supplying a token or initiating renewal.

[SessionClient.swift:74–89](../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Session/SessionClient.swift#L74) refuses all three requests, checking local expiry before account ownership and clearing the expired record (`noStoredSession`) rather than retaining it (`accountMismatch`). Because substituting another owner's expired credentials behind a live session actor is not an established reachable account history and `2.11.1`–`2.11.2` do not specify error precedence or storage retention for an already-expired foreign record, these three cases are classified as refusal robustness probes accepting either refusal order rather than confirmed frozen product defects. Live unexpired foreign records (`other/*`) continue to require `accountMismatch` and preservation of the other worker's session.
