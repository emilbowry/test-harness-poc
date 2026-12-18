# Installation registration, notifications and project defaults

The 43 generated Swift checks link 19 leaves across [background delivery](../REQUIREMENT.md) and [project defaults](../../requirement-2/REQUIREMENT.md). Each operation has an F* witness and a proof that the enabled clauses determine the complete observation. All 43 match the frozen host application.

## Registration

[Registration](Registration.fst) supplies 13 ordered histories of activation, token changes, failures, acknowledgement, restart and notification probes. A held response can arrive after a replacement token or account switch. A second registration can begin with more than one usable sequence value left. In this case the tests probe both the previous and the replacement sequence after renewal. Restart creates a new coordinator over the same installation store.

The [observer](Bindings.swift) uses the shipping installation client with a private, intercept-all URL session. It records account authorisation, installation identity, token and environment in request order. Sequences must increase and stay within the interoperable limit. Gaps are permitted. Probes observe which roots the coordinator actually requests. All identities, tokens and publications are synthetic.

## Notifications

[Notifications](Notifications.fst) covers 20 histories. Two authorised roots independently yield a changed publication, an unchanged publication or failure. Additional cases exercise stale or missing registration, owner mismatch, unreadable installation state and cancellation during either download. Both roots remain authorised during cancellation. The tests compare the reported outcome, roots fetched and each cache delivery's issuer, subject, root, entry and publication identifier. Root order is immaterial.

## Defaults

[Defaults](Defaults.fst) checks 10 activation histories with warm or missing defaults, owner and root differences, either sibling failing, wrong entry, empty publication identifier and a download finishing after deactivation. The controlled cache port uses the production owner storage key. The [local work isolation tests](../../requirement-4/interaction/Scope.fst) separately exercise a real scratch database.

## Evidence limits

These are coordinator and service checks. They cover the failed registration callback in 9.4.1 and decoded notifications in 9.4.8. Device token acquisition, unsupported environment handling, malformed notification decoding, system registration and deadlines, actual process death and visible alerts or navigation need separate evidence. The default checks stop at accepted cache deliveries. They do not exercise device persistence or opening a later inspection.
