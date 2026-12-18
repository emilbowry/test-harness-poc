# Availability and status for one finding

[Availability.fst](Availability.fst) relates authority, opening identity, status, evidence and available controls. [Suite.fst](Suite.fst) provides the inputs, postconditions and independent clause probes. Run `./checkpoint --suite availability` from the specification root.

## Local transitions

The 28 histories each run twice. [Bindings.mjs](Bindings.mjs) acquires one workflow, prepares local drafts or a sign-off through production calls, observes it, performs the supplied command, then observes the same database again. The memory path projects direct holdings. The file path closes and reopens SQLite before each read and uses the relational phase queries. These 56 observations include membership changes, private saves, completion, verdicts, observed witnesses, returns after failure, archived history and four-role policies.

The verdict travels in the submitted contribution. Its effective credit can change during observation. In the neutralised failure case the verdict stays Fail while the credit changes from −1 to 0. The checks also read child evidence, worker identity, time, witness, row labels, pins, decisions, filter availability, counts and sign-off visibility.

## Opening time and response

Sixteen selection checks compare witnessed holdings at or before the opening. Ten further checks require a response strictly after it. The independent time model orders instants in nanoseconds. Inputs include bare UTC seconds, three decimal places and nine decimal places, including equivalent instants with different representations.

At testing revision `c96c3a19` four file-backed selection cases diverge. The direct path passes each counterpart. [SQLite phase selection](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/phase.ts#L135) compares timestamp text and [sorts roots by that text](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/phase.ts#L171). The [direct comparator](../../../../../development/core/testing/libraries/data-model/core/ontology/src/phase.ts#L5) removes the UTC suffix and trailing fractional zeros.

| Reopened case | Observed effect |
| --- | --- |
| `bare` | Later fractions of the same second are included. |
| `mixed-roots` | A bare whole second outranks the later half second. |
| `nanosecond` | A three-digit half second outranks a time one nanosecond later. |
| `equal-precision` | A bare second and the equivalent shorter half second are omitted. |

The legacy exception covers exactly these observed differences. The input timestamps reach the local acquisition boundary. This evidence does not establish which device or service versions emit each spelling. No live service, device storage, screen rendering or remote acknowledgement timing is exercised.
