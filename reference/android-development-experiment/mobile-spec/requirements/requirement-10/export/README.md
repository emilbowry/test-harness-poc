# Current work export

These checks exercise the frozen worker’s local [reporting entry points](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/javascriptcore.ts) in Node using the [SQLite storage ports](../../requirement-7/relational/Ports.mjs). The [fixtures](Examples.fst) supply a retained catalogue, a different current publication, dispatch and view selections, concrete branches, contribution placements, photos, witness history and closure time. The binding derives content and workflow identities and sends private edits through Save. A real closure observation archives acquired work.

## Observations

| Operation | Cases | Observable result |
| --- | ---: | --- |
| `reportContent` | 47 | Unavailable work, a sibling preview or a report with a header and all ordered contributions. Each row exposes quantity, placement, severity, status, author, time, phase, text and available photos. |
| `listAndReport` | 8 | The unfiltered list, visible selection and report on one store. Selecting Grid 1 hides the earlier outlet from the list. The report retains both outlets. |
| `resumeExport` | 4 | Save a note, present an unsaved replacement with a photo or complete the note offline, export and exit. A new process reopens the volume and reads the editor and next delivery plan. No delivery is transmitted. |

The [model](Report.fst) resolves creation stages from the ordered root history and [pinned capabilities](../../requirement-6/policy/Policy.fst). Private and pending contributions use the current stage, including a pending delta of zero. The [examples](Examples.fst) exercise three and four distinct stage keys and include a visit to the fourth stage. Photos use a small set of known byte sequences with independently ordered content digests. The topology here has at most two levels below dispatch.

## Known differences

Under both pins the frozen worker loses witnessed creation stages after closure. It also misattributes a later contribution when root visits mix whole-second and fractional timestamps. All row fields remain in the output for both comparisons. See [chapter commentary](../COMMENTARY.md). All 35 laws in the three operations have independent deletion witnesses. The [constraints](Suite.fst) separate row content, ordering, private state, list selection and reopened state.

The [native navigation suite](../../requirement-3/navigation/README.md) separately inspects spreadsheet handoff. Concurrent snapshot isolation, persistence of native filter controls, PDFs and device sharing remain outside this local report suite.
