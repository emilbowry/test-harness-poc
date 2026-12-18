# Current work exports and administrative access review notes

The [reference](../../../../../forge/docs/internal/visaris/mobile-application/sources.md) at `c96c3a1919aede3645a0877c4ada42be2d0d758e` describes the iOS exporter. The [Android experiment](../../../../development/experimental/shared-swift-android/ANDROID-EXPERIMENT.md#1-three-tier-sharing-boundary) defers export. Its rollout scope does not alter the behavioural requirements for clients offering this operation.

## Source and scenario map

Numbers refer to lines of the [action inventory](../../../../../forge/docs/internal/visaris/mobile-application/coverage.md). The scenarios specify observations for future runs.

| Group | Reference and inventory lines | Independent scenarios |
| --- | --- | --- |
| 10.1 | [Activation and disconnected destinations](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#administrative-code-outside-the-worker-routes), [service administration](../../../../../forge/docs/internal/visaris/mobile-application/handover.md#leaving-the-cohort), 72, 348, 386–403, 548–550 | [AUTH-004](../../../test-spec/testing/01-sign-in/AUTH-004-administrator-only.md), [SET-001](../../../test-spec/testing/02-workspace-and-settings/SET-001-worker-destinations.md) |
| 10.2–10.3 | [Menu](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#finding-the-menu) and [snapshot](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#which-workflow-and-which-version), 182, 360–369 | [EXPORT-001](../../../test-spec/testing/13-current-work-export/EXPORT-001-offline-pdf.md), [EXPORT-003](../../../test-spec/testing/13-current-work-export/EXPORT-003-filter-scope.md) |
| 10.4–10.5 | [Item eligibility and ordering](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#which-contributions-and-in-what-order) and [attribution](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#header-attribution-and-fields), 370–376 | [EXPORT-001–003](../../../test-spec/testing/README.md#current-work-export) |
| 10.6.2–3 | [Spreadsheet](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#spreadsheet), 377–378 | [EXPORT-002](../../../test-spec/testing/13-current-work-export/EXPORT-002-workbook.md) |
| 10.6.1 and 10.6.4–8 | [PDF](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#pdf), 379–380 | [EXPORT-004](../../../test-spec/testing/13-current-work-export/EXPORT-004-empty-pdf.md), [EXPORT-006](../../../test-spec/testing/13-current-work-export/EXPORT-006-page-boundaries.md) |
| 10.7 | [Sharing and returning](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#sharing-and-returning), 381–385, 522 | [EXPORT-005](../../../test-spec/testing/13-current-work-export/EXPORT-005-cancel-retry.md) |

## Access boundaries

- [Account activation](../requirement-2/REQUIREMENT.md) determines the recovery route. Check the available destinations after fresh sign-in, a password challenge and cached restoration. The disconnected lists, cohort controls, report filters, photos and archive workbook have no worker entry point. Their layout imposes no shell requirement.
- Administrative action outside the client can still affect [handover](../requirement-6/REQUIREMENT.md). Removing the last member or evicting an occupied cohort can trigger ordinary settlement. Administrative closure forces the terminal stage even with no members. These are external inputs for worker observations.
- Distinguish the [single contribution report](../requirement-5/REQUIREMENT.md) from an iOS device export and the administrator's completion workbook. [FLOW-001](../../../test-spec/testing/15-mobile-handover/FLOW-001-inspection-to-archive.md) requires an independent administrator to inspect the completed report. An exported Current work sheet cannot establish that result.

## Preparing observations

- Use isolated synthetic notes and photographs. A file can disclose private drafts, work pending sync and other workers' submissions to a chosen recipient. Keep the destination local. Compare persisted work and outstanding actions before and after sharing. An activity completion alone gives no evidence of delivery.
- Separate target selection at the tap from snapshot creation at the subsequent read. Delay the read through a vehicle switch, then edit the original workflow after the read. Check the file's identity and contents independently. Apply the [quantity grouping](../requirement-4/REQUIREMENT.md) and [status precedence](../requirement-6/REQUIREMENT.md) before counting rows. A quantity of two with a single shared contribution can produce one row. Two contributions at one representative produce two rows.
- Inspect the files with independent readers. Check text, image association and page boundaries. Missing photo bytes cause omission. An available but undecodable photo can fail PDF preparation even when the workbook embeds its bytes. Exercise preparation failure, missing presenter, temporary write failure and system cancellation separately.
- The [build 2 walkthrough](../../../../../forge/docs/internal/visaris/mobile-application/outputs.md#exports-from-12731) opened a PDF preview and dismissed an iPad spreadsheet popover. It did not inspect the workbook, exercise external delivery or verify the distributed build.

## Decisions still open

- Inventory line 368 records an exception. Current and closed evidence can coexist under one workflow identifier. The reference exporter can include both from either view without a cycle column. Preserve the existing iOS path pending a decision on separation or disclosure. Keep these cases distinct from the sibling-vehicle exclusion in 10.3.4.
- Rule 10.5.10 preserves creation-stage attribution for witnessed evidence after closure. The [reference exporter](../../../../development/core/testing/libraries/data-model/applied/local-data/src/work-surface-presentation.ts#L948) can fall back to the initial role when live root deltas are absent. Observe the row's phase separately from the Closed header and Submitted status. A single-stage history cannot expose that difference. Equal timestamps lack a specified secondary order.
- A system cancellation returns a result. Task interruption can occur without one. Leaving through the return action requests cancellation, while a tab change retains the surface. Timeout, temporary file cleanup without a callback and late results after a replacement surface need separate decisions.

## Frozen differences at c96c3a19

The ordinary and renamed policies each reproduce two differences. After closure every submitted row shows the first stage. [observation.ts:155–181](../../../../development/core/testing/libraries/data-model/applied/local-data/src/relational/observation.ts#L155) removes the credit, [work-projection.ts:41–47](../../../../development/core/testing/libraries/data-model/applied/local-data/src/relational/work-projection.ts#L41) constructs the projection and [phase.ts:91–98](../../../../development/core/testing/libraries/data-model/applied/local-data/src/phase.ts#L91) selects the history. [phase.ts:264–271](../../../../development/core/testing/libraries/data-model/applied/local-data/src/phase.ts#L264) recomputes attribution from those rows at [work-surface-presentation.ts:948–950](../../../../development/core/testing/libraries/data-model/applied/local-data/src/work-surface-presentation.ts#L948). Separately a bare UTC second followed by a fractional instant selects stage zero instead of one through [phase.ts:170–173](../../../../development/core/testing/libraries/data-model/applied/local-data/src/phase.ts#L170). The observations include the phase on every row in both histories.
