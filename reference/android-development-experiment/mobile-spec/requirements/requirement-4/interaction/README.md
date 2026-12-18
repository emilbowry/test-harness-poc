# Work Surface, editor and local ownership

The suite links 57 leaves to 79 generated Swift checks. Each operation has an F* witness, a uniqueness proof and a proof that the enabled clauses suffice for the full observation. Deletion probes exercise the clauses independently.

| Operation | Histories | Observation |
| --- | ---: | --- |
| [Vehicle selection](Movement.fst) | 13 | The header, ordered context, selector, mode and issue after every action, including duplicate, cancelled, superseded and revisited requests. |
| [Editor fields](Draft.fst) | 8 | Save and Add Breakdown availability for four editor authorities with costs enabled and disabled. |
| [Editing](Draft.fst) | 29 | New rows, retained draft text, confirmation, emitted writes, errors, dismissal and a fresh read of saved evidence. |
| [Sign-off](SignOff.fst) | 3 | Availability, review message, sheet and requests at the sign-off port, including a tap during a held vehicle change. |
| [Local scope](Scope.fst) | 4 | Private notes visible after changing role, tenant, subject or issuer, then after returning to the original membership. |
| [Row actions](Rows.fst) | 9 | Controls, shortcut eligibility, node and decision at the write port, held and failed actions, and updated controls. |
| [Clear](Clearing.fst) | 4 | The original prompt, Keep, confirm, closure before confirm, and fresh reads of remaining notes, rows and pins after removing a linked pair. |
| [Refresh](Refresh.fst) | 9 | Current and superseded reads, warning retention, successful retry and record disappearance with an editor or sign-off confirmation open. |

The [Swift observer](Bindings.swift) runs the production reducers and their effects. An asynchronous gate places each vehicle reply at its requested point in the history. A delayed mode choice can reach the reducer after the selector disappears. This checks the reducer boundary and makes no assertion that a hidden control accepts a physical tap.

The editor opens an existing private contribution in a scratch database using a generated publication, a wizard selection and observed work. Each edited form explicitly keeps, dismisses or confirms the discard prompt before any subsequent save. The binding wraps the client's write ports and reads the resulting editor contents using a new local client. The injected failure occurs at the write port. [Amount](Amount.fst) classifies Unicode whitespace and signed decimal, overflowing and non-finite input. For valid amounts it computes the expected binary64 representation using integer arithmetic. The histories exercise one linked occurrence. Propagation to other occurrences needs the [writes suite](../../requirement-7/writes/README.md).

[Preparation](prepare.py) makes seven existing client fields assignable in the disposable archive. The host supplies an external binding for the list's pending deletion request and exposes its existing request handler. Production operation bodies stay intact. Keep dismisses the binding without invoking the destructive closure. Confirmation calls the original closure and executes the real local deletion. The clear histories inspect quantity before the action and reopen the database afterwards.

Row decisions use controlled command and projection ports. Shortcut eligibility comes from the action model. A delayed repository read can finish after its subscriber cancels. The tests observe a new read and the visible rows and warning after each completion. The missing-record histories start at the closure signal. They do not test detection of that condition or system gesture dispatch.

A [fixture key](KeyStore.swift) replaces device key storage. The checks use neither a live service nor a simulator. Device rendering of alerts, keyboard input and physical gestures are outside the observed boundary.

The frozen application differs on 17 histories. Two delayed choices replace the previous mode. Two whitespace-only names and four negative amounts persist. Eight non-finite or overflowing inputs reach the write port before failing. The issuer change exposes the original private note. See [the chapter commentary](../COMMENTARY.md) and [the legacy target](CONFIG.pkl) for the baseline.
