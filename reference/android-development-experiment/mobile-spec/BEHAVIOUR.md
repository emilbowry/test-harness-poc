# What the mobile specification observes

Start with an authorised worker, a pinned inspection and a history of actions the worker can perform. Name the result that would distinguish a wrong app from a correct one. Check it where it matters, on the screen, in a reopened inspection, in a file, at a service boundary or on another worker's device. Use a controlled clock, connection or operating system event where the history needs one. Record which observations were actually made.

## Complete and the witness

[Saved and locally completed data](../../../forge/docs/internal/visaris/data-model/workflow/datums-notes-and-holdings.md) precede [shared convergence](../../../forge/docs/internal/visaris/data-model/workflow/convergence-and-guarantees.md). For an authorised worker with an enabled action, an unchanged visit and working storage, Complete succeeds locally even offline. Fail is a separate review verdict. There is no business branch in which a valid Complete randomly fails.

| History | Result that distinguishes the behaviours |
| --- | --- |
| Save a finding, restart offline, then reconnect | The author can resume the saved evidence. A peer still sees no contribution from that Save. Neither the draft nor a photograph used solely by it is offered for upload. |
| Complete that draft offline, then restart | The original evidence is pending under the same identity. It is no longer an editable draft. With no other draft the row reads Pending Sync. |
| Complete a due established repair | Its outgoing delta is zero. It still needs a witness. An absent delta on a private draft creates no such obligation. |
| Sign off locally while the upload is pending | Sign Off disappears. No departure is sent, including between upload attempts. A successful upload response alone changes neither fact. |
| Admit the upload, delay the author's observation, retry | A peer can see the contribution while the author still sees Pending Sync. Repeating the same identity cannot add evidence or advance the finding twice. |
| Observe the matching witness and all paths | The author sees the service's effective result. With no other pending work the outstanding departure becomes deliverable for the same opening and membership. A witness for a different submission cannot release it. |
| Reopen the same stage on a later visit | Prior responses and sign-off cannot satisfy the new visit. A previously passed finding already ahead of the stage creates no new obligation. |

[Handover](../../../forge/docs/internal/visaris/mobile-application/handover.md) distinguishes a local sign-off from departure. The gate covers the device's known pending work for that author and opening. It makes no promise about undiscovered work on another device. A separately observed membership change can remove decisions while Save remains possible. Check the actions then available. Do not invent a mid-action loss of authority just to exercise a guard.

The service admits new work strictly after its opening. The frozen sender includes equality and drops earlier times. A synthetic old draft or equal timestamp exposes this compatibility risk. Establish a supported history before claiming a worker can reach it. Keep clock skew outside the normal journey. A controlled storage fault tests recovery of the last saved evidence. It supplies no extra workflow verdict and imposes no particular number or ordering of local writes.

## Other discriminating histories

- Switch Options off after changing all four preferences. The project, completed-work and costs choices cease to apply. The online history preference still applies while hidden. Reveal the switches again.
- Leave one membership, open another, then return to the original membership before an old result arrives. Check the selected vehicle, evidence and permissions. Merely comparing account names misses this case.
- Select a quantity group, change a filter, confirm a batch and reopen. Check both visible and hidden findings and preserve the evidence on every linked placement.
- Start a report, enter an oversized bug field, then switch to General feedback. The field is hidden but still sent by the contract. Block the invalid report. On a valid retry inspect the actual transmitted text and images.
- Rotate during a decision or confirmation. Check the selected work, accessible controls and number of decisions after return. A screen capture alone cannot establish that an action happened once.

## Evidence boundaries

A public operation can establish a decision for its supplied inputs. A worker journey also establishes that the app supplies the right inputs and acts on that decision. Keep these claims distinct. A protocol identifier, timestamp, status, digest or verdict matters when changing it changes interoperability, identity, ordering or a worker's result. Match the domain meaning across platforms.

Use unit tests and [experiment diagnostics](devices/offline/README.md) for internal layout, listener counts, cancellation calls, sheet measurements, bridge crossings and database details. None establishes a worker outcome on its own. A proposed improvement over the frozen build needs an explicit reference discrepancy. Missing evidence remains unverified. Live comparisons start only after both new apps are written.

