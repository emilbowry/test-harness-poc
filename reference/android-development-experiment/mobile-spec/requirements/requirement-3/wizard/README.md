# Catalogue selection and Work History

The three [operations](Suite.fst) exercise the frozen client's public catalogue and history interfaces. Each independent input starts a fresh client with SQLite and document storage. Its subsequent actions and observations share that client. The 78 inputs cover 42 distinct [requirements](../REQUIREMENT.md). All 45 clauses have an independent deletion witness.

| Operation | Cases | Clauses | Observed behaviour |
| --- | ---: | ---: | --- |
| [wizard](Catalogue.fst) | 34 | 18 | Stage order, automatic choices, progress, available options, selections and checkout target at each projected step |
| [history](Availability.fst) | 39 | 26 | Ordered snapshots of section, locality, terminal status, labels, phase, remediation, opening witness and timestamp, plus wizard availability, badges and destination |
| [historyOrder](HistoryOrder.fst) | 5 | 1 | Local then remote ordering within sections across six workflow identifiers, overlapping observations and distinct arrival orders |

The catalogue model supplies the entry term, ordered levels, branching membership, view dimensions and restrictions, semantic labels and publication. Histories combine picks, backtracking, new publications, refresh and restart. Examples span two to four levels and include a five-pick path, two identically labelled destinations, an explicit final choice even when unique, and the documented Area restriction on end vehicles. The [binding](Bindings.mjs) independently frames the target path and ordered views to compare workflow identities. It preserves the client's returned order.

The history operations supply concrete opening records and worker positions in an [ordered policy](../../requirement-6/policy/Policy.fst). [Pins](Pins.fst) vary role count, names, order and capabilities. Numeric zero remains an active opening. Archived openings have no credit. The [chronology model](../../requirement-6/history/Chronology.fst) compares whole seconds, milliseconds and nanoseconds by instant. Mixed-precision cases here exercise rendered history metadata. The phase and subtree SQL readers have separate coverage.

Local admissions and remote observations use the public acquisition and observation interfaces. Contribution snapshots arrive as separate observations. The single-workflow operation uses one fixed dispatch hierarchy. The ordering operation independently checks the ascending identifier precondition before delivering the generated arrival sequence. The [navigation suite](../navigation/) covers the later application-level completed preference and Closed grouping. These checks end before checkout execution, authentication, transport and device UI.
