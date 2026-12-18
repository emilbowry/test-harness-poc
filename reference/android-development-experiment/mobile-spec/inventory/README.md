# Mobile behaviour inventory

[coverage.tsv](coverage.tsv) indexes the 461 source observations for iOS. Use its `id` to link a reference to a requirement or run record. A single row can describe a sequence, several effects or part of a larger obligation. Every mapping here is a **proposal**. A row's `unbound` status means the index makes no assertion about conformance, even if a related requirement has an executable suite. Record accepted links and run results separately.

The baseline uses product commit `c96c3a1919aede3645a0877c4ada42be2d0d758e`. The [coverage source](../../../../forge/docs/internal/visaris/mobile-application/coverage.md) comes from documentation commit `fc68f731b6934942cae10c3507d0df7dec53cb1b`. The validator pins the exact file by SHA-256. Source lines and chapter links are relative to that revision. The chapter and normalised action name form the key. Keep this index frozen if the next reference renames or moves an action and map any changed keys explicitly.

## Read a row

- `line` locates the condition, authority, code owner and linked captures in the original table. `chapter` names the detailed reference and anchor. `action` preserves the original label.
- `candidate_groups` names one or more requirement areas to review. A shared topic does not establish that a requirement covers the entire row.
- `scope` identifies the proposed review context. There are 361 worker entries, 24 access and sign-in entries, 7 service entries, 1 administrative service action, 27 inactive routes, 13 iOS-specific entries and 28 iOS export entries. The iOS, export, administration and inactive entries preserve the baseline without assigning Android work.
- `boundaries` identifies where to observe the behaviour. `core` covers mobile decisions and effects, `localdata` covers workflow logic, projections and persistence, `native` covers shell behaviour and OS integration, and `service` covers a remote outcome. `ios` denotes an iOS-specific check. `none` marks a disconnected route. Multiple boundaries require separate consideration. For example, a worker may initiate an action whose decisive result is visible only at the service.
- `build2_media` gives the image or recording formats linked from 170 rows of the Simulator build 2 reference. A link supports only the state shown. `none` records the absence of a media link in that row.
- `build12_code` reproduces the common value across all six device and appearance combinations. The release has 430 uncaptured entries (`U`), 27 disconnected entries (`X`) and 4 service entries without a mobile presentation (`S`). These original evidence codes and the proposed review scopes serve different purposes.

## Candidate groups

| Group | Subject |
| --- | --- |
| 1.1 | Settings options and sign-out confirmation |
| 1.2 | Session expiry and deadline selection |
| 1.3 | Runtime configuration validation |
| 2 | Account, authentication and workspace |
| 3 | Wizard, Work History and selection |
| 4 | Work Surface and vehicle interactions |
| 5 | Contributions and photos |
| 6 | Decisions, sign-off and handover |
| 7 | Synchronisation, configuration delivery and storage |
| 8 | Support and feedback |
| 9 | Presentation, accessibility and native integrations |
| 10 | Reporting, export and administration |

**Runtime configuration** has no dedicated inventory action for its validator. Group 1.3 draws directly from [startup configuration](../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-the-app-restores) and [the build record](../../../../forge/docs/internal/visaris/mobile-application/sources.md#what-identifies-the-source). Project downloads and pinned workflow configurations are separate operations.

## Verify the inventory

Run from the mobile-spec root.

```sh
nix develop . -c python3 scripts/inventory.py
```

Outside the workspace, supply the pinned file with `--source /path/to/coverage.md`. The command checks source integrity, distinct IDs, exact assignment of every source row, recognised proposal fields, media and release counts, and byte agreement with the checked-in index. It reads only the reference table. It does not inspect the media or run product tests.

Edit [proposals.tsv](proposals.tsv) to revise a proposed classification. Ranges are inclusive source line numbers. Use `--write` to regenerate the index and review the resulting diff. Manual changes to the generated TSV will fail the default check.
