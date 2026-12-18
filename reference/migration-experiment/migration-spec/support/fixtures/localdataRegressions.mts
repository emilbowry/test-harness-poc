import type { z } from "zod"
import type {
  cabDispatchRestriction,
  capabilityReview,
  catalogueNominalMatch,
  publicationTargetInvalidation,
  rollbackCacheInvalidation,
  scopedClearSaved,
  scopedRemoveLocalCopy,
  utcInstantOrdering,
  visitBoundarySubmission,
  visitScopedClosure,
} from "../contracts/localdataRegressions.mts"

const base = {
  subject: "inspector-a",
  project: "fleet",
  unit: "depot-north",
  asset: "unit-101",
  view: "Inside",
  opening: "2026-08-16T06:00:00.000Z",
  previousOpening: "2026-08-15T06:00:00.000Z",
}

export function* visitBoundaryCases() {
  const cases: Array<{
    input: z.infer<typeof visitBoundarySubmission.input>
    expectedApplied: boolean
    expectedPromotedAfterAction: boolean
    expectedSignOff: "recorded" | "alreadyRecorded" | "unavailable"
    expectedPromotedAfterSignOff: boolean
  }> = [
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "draft-current",
        caseKind: "currentDraft",
        draftCreatedAt: "2026-08-16T06:05:00.000Z",
        draftAuthor: base.subject,
        actionCreatedAt: "2026-08-16T06:06:00.000Z",
        control: "complete",
      },
      expectedApplied: true,
      expectedPromotedAfterAction: true,
      expectedSignOff: "recorded",
      expectedPromotedAfterSignOff: true,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "draft-earlier",
        caseKind: "earlierDraft",
        draftCreatedAt: "2026-08-15T14:30:00.000Z",
        draftAuthor: base.subject,
        actionCreatedAt: "2026-08-16T06:06:00.000Z",
        control: "complete",
      },
      expectedApplied: false,
      expectedPromotedAfterAction: false,
      expectedSignOff: "unavailable",
      expectedPromotedAfterSignOff: false,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "draft-at-boundary",
        caseKind: "earlierDraft",
        draftCreatedAt: base.opening,
        draftAuthor: base.subject,
        actionCreatedAt: "2026-08-16T06:06:00.000Z",
        control: "complete",
      },
      expectedApplied: false,
      expectedPromotedAfterAction: false,
      expectedSignOff: "unavailable",
      expectedPromotedAfterSignOff: false,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "draft-other-author",
        caseKind: "foreignDraft",
        draftCreatedAt: "2026-08-16T06:05:00.000Z",
        draftAuthor: "inspector-b",
        actionCreatedAt: "2026-08-16T06:06:00.000Z",
        control: "complete",
      },
      expectedApplied: false,
      expectedPromotedAfterAction: false,
      expectedSignOff: "unavailable",
      expectedPromotedAfterSignOff: false,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "witnessed-at-boundary",
        caseKind: "boundaryAction",
        actionCreatedAt: base.opening,
        control: "pass",
      },
      expectedApplied: false,
      expectedPromotedAfterAction: false,
      expectedSignOff: "unavailable",
      expectedPromotedAfterSignOff: false,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "witnessed-before-boundary",
        caseKind: "beforeBoundaryAction",
        actionCreatedAt: "2026-08-16T05:59:59.999Z",
        control: "fail",
      },
      expectedApplied: false,
      expectedPromotedAfterAction: false,
      expectedSignOff: "unavailable",
      expectedPromotedAfterSignOff: false,
    },
    {
      input: {
        ...base,
        note: "Draft observation",
        item: "witnessed-after-boundary",
        caseKind: "afterBoundaryWitnessed",
        actionCreatedAt: "2026-08-16T06:00:00.001Z",
        control: "pass",
      },
      expectedApplied: true,
      expectedPromotedAfterAction: true,
      expectedSignOff: "recorded",
      expectedPromotedAfterSignOff: true,
    },
  ]
  for (const scenario of cases) yield scenario
}

export function* capabilityReviewCases() {
  const cases: Array<{
    input: z.infer<typeof capabilityReview.input>
    expectedIndividual: boolean
    expectedFilteredIds: string[]
    expectedInitialReady: boolean
    expectedAfterFirstReady: boolean
    expectedAfterFirstSignOff?: "recorded" | "alreadyRecorded" | "unavailable"
    expectedAfterAllReady: boolean
    expectedWithPrivateDraftReady: boolean
    expectedWithPrivateDraftSignOff?: "recorded" | "alreadyRecorded" | "unavailable"
    expectedAfterClearingDraftReady: boolean
    expectedFinalSignOff: "recorded" | "alreadyRecorded" | "unavailable"
  }> = [
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: "2026-08-16T08:00:00.000Z",
        roles: ["Intake", "Verify", "Archive"],
        capabilities: {
          Intake: { commit: true, propagate: true },
          Verify: { commit: true, propagate: true },
          Archive: { commit: true, propagate: false },
        },
        roleIndex: 1,
        dueItems: [
          { id: "snag-a", key: "seal-gasket", label: "Gasket" },
          { id: "snag-b", key: "seal-bracket", label: "Bracket" },
        ],
        filterLabel: "Gasket",
        verdictControl: "pass",
        reviewAt: "2026-08-16T08:10:00.000Z",
        draftAt: "2026-08-16T08:15:00.000Z",
      },
      expectedIndividual: true,
      expectedFilteredIds: ["snag-a"],
      expectedInitialReady: false,
      expectedAfterFirstReady: false,
      expectedAfterFirstSignOff: "unavailable",
      expectedAfterAllReady: true,
      expectedWithPrivateDraftReady: false,
      expectedWithPrivateDraftSignOff: "unavailable",
      expectedAfterClearingDraftReady: true,
      expectedFinalSignOff: "recorded",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: "2026-08-16T08:00:00.000Z",
        roles: ["Audit", "Repair"],
        capabilities: {
          Audit: { commit: true, propagate: true },
          Repair: { commit: true, propagate: false },
        },
        roleIndex: 0,
        dueItems: [
          { id: "snag-c", key: "seal-gasket", label: "Gasket" },
          { id: "snag-d", key: "seal-bracket", label: "Bracket" },
        ],
        filterLabel: "Gasket",
        verdictControl: "fail",
        reviewAt: "2026-08-16T08:10:00.000Z",
        draftAt: "2026-08-16T08:15:00.000Z",
      },
      expectedIndividual: true,
      expectedFilteredIds: ["snag-c"],
      expectedInitialReady: false,
      expectedAfterFirstReady: false,
      expectedAfterFirstSignOff: "unavailable",
      expectedAfterAllReady: true,
      expectedWithPrivateDraftReady: false,
      expectedWithPrivateDraftSignOff: "unavailable",
      expectedAfterClearingDraftReady: true,
      expectedFinalSignOff: "recorded",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: "2026-08-16T09:00:00.000Z",
        roles: ["Intake", "Verify", "Repair"],
        capabilities: {
          Intake: { commit: true, propagate: true },
          Verify: { commit: true, propagate: true },
          Repair: { commit: true, propagate: false },
        },
        roleIndex: 2,
        dueItems: [
          { id: "snag-r", key: "seal-gasket", label: "Gasket" },
        ],
        filterLabel: null,
        verdictControl: "complete",
        reviewAt: "2026-08-16T09:10:00.000Z",
        draftAt: "2026-08-16T09:15:00.000Z",
      },
      expectedIndividual: false,
      expectedFilteredIds: ["snag-r"],
      expectedInitialReady: false,
      expectedAfterFirstReady: true,
      expectedAfterAllReady: true,
      expectedWithPrivateDraftReady: true,
      expectedAfterClearingDraftReady: true,
      expectedFinalSignOff: "recorded",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: "2026-08-16T08:00:00.000Z",
        roles: ["Intake", "Verify", "Archive"],
        capabilities: {
          Intake: { commit: true, propagate: true },
          Verify: { commit: true, propagate: true },
          Archive: { commit: true, propagate: false },
        },
        roleIndex: 1,
        dueItems: [],
        filterLabel: null,
        verdictControl: "pass",
        reviewAt: "2026-08-16T08:10:00.000Z",
        draftAt: "2026-08-16T08:15:00.000Z",
      },
      expectedIndividual: false,
      expectedFilteredIds: [],
      expectedInitialReady: true,
      expectedAfterFirstReady: true,
      expectedAfterAllReady: true,
      expectedWithPrivateDraftReady: true,
      expectedAfterClearingDraftReady: true,
      expectedFinalSignOff: "recorded",
    },
  ]
  for (const scenario of cases) yield scenario
}

export function* cabDispatchCases() {
  const cases: z.infer<typeof cabDispatchRestriction.input>[] = [
    {
      subject: base.subject,
      project: base.project,
      unit: "consist-a",
      dispatchKind: "Carriage",
      siblings: ["car-1", "car-2", "car-3", "car-4"],
      cabArea: "Interior - Cab",
      nonCabArea: "Interior - Saloon",
      appendedSibling: "car-5",
      publicationId: "pub-cab-carriage-1",
    },
    {
      subject: base.subject,
      project: base.project,
      unit: "consist-b",
      dispatchKind: "MotorUnit",
      siblings: ["mu-10", "mu-20", "mu-30", "mu-40", "mu-50"],
      cabArea: "Exterior - Cab Front",
      nonCabArea: "Interior - Saloon",
      appendedSibling: "mu-60",
      publicationId: "pub-cab-motor-2",
    },
  ]
  for (const input of cases) yield { input }
}

export function* publicationInvalidationCases() {
  const dispatchKinds = ["Carriage", "Vehicle"] as const
  const changes = ["none", "publicationIdChanged", "siblingRemoved", "workflowAdvancedPhase"] as const
  for (const dispatchKind of dispatchKinds) {
    for (const change of changes) {
      const input: z.infer<typeof publicationTargetInvalidation.input> = {
        subject: base.subject,
        project: base.project,
        unit: "consist-1",
        dispatchKind,
        siblings: ["sib-1", "sib-2", "sib-3"],
        current: "sib-1",
        targetSibling: "sib-2",
        viewDimension: "Side",
        viewValue: "Inside",
        opening: base.opening,
        initialPublicationId: "pub-v1",
        change,
        nextPublicationId: "pub-v2",
      }
      yield { input, expectedAccepted: change === "none" }
    }
  }
}

export function* catalogueNominalCases() {
  const cases: Array<{
    input: z.infer<typeof catalogueNominalMatch.input>
    expectedDirectId: string | null
  }> = [
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: base.opening,
        siblings: [
          { id: "seal-a", kind: "Seal", nominalId: "shared-nom", label: "Shared Seal" },
          { id: "seal-b", kind: "Seal", nominalId: "shared-nom", label: "Shared Seal" },
        ],
        actualNodeId: "seal-b",
        actualNominalId: "shared-nom",
        createdAt: "2026-08-16T06:05:00.000Z",
      },
      expectedDirectId: "seal-b",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: base.opening,
        siblings: [
          { id: "cfg-gasket", kind: "Seal", nominalId: "nom-gasket", label: "Gasket" },
          { id: "cfg-clamp", kind: "Seal", nominalId: "nom-clamp", label: "Clamp" },
        ],
        actualNodeId: "gen-finding-1",
        actualNominalId: "nom-gasket",
        createdAt: "2026-08-16T06:05:00.000Z",
      },
      expectedDirectId: "cfg-gasket",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: base.opening,
        siblings: [
          { id: "cfg-named", kind: "Seal", nominalId: "nom-gasket", label: "Gasket" },
          { id: "cfg-unnamed", kind: "Seal", nominalId: null, label: "Unnamed Seal" },
        ],
        actualNodeId: "gen-finding-2",
        actualNominalId: null,
        createdAt: "2026-08-16T06:05:00.000Z",
      },
      expectedDirectId: "cfg-unnamed",
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: base.opening,
        siblings: [
          { id: "cfg-dup-1", kind: "Seal", nominalId: "dup-nom", label: "Dup 1" },
          { id: "cfg-dup-2", kind: "Seal", nominalId: "dup-nom", label: "Dup 2" },
        ],
        actualNodeId: "gen-finding-3",
        actualNominalId: "dup-nom",
        createdAt: "2026-08-16T06:05:00.000Z",
      },
      expectedDirectId: null,
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        opening: base.opening,
        siblings: [
          { id: "cfg-anon-1", kind: "Seal", nominalId: null, label: "Anon 1" },
          { id: "cfg-anon-2", kind: "Seal", nominalId: null, label: "Anon 2" },
        ],
        actualNodeId: "gen-finding-4",
        actualNominalId: null,
        createdAt: "2026-08-16T06:05:00.000Z",
      },
      expectedDirectId: null,
    },
  ]
  for (const scenario of cases) yield scenario
}

export function* utcInstantCases() {
  const cases: Array<{
    input: z.infer<typeof utcInstantOrdering.input>
    expectedApplied: boolean[]
    expectedBoundaryOrder: string[]
    expectedSubtreeAtCutoff: string[]
  }> = [
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        boundaries: [
          { id: "b-whole", createdAt: "2026-08-16T06:00:00Z", delta: 0 },
          { id: "b-frac", createdAt: "2026-08-16T06:00:00.500Z", delta: 0 },
        ],
        findingDatums: [
          { id: "f-zero-frac", createdAt: "2026-08-16T06:00:00.000Z", delta: 0 },
          { id: "f-quarter", createdAt: "2026-08-16T06:00:00.250Z", delta: 0 },
          { id: "f-later", createdAt: "2026-08-16T06:00:00.750Z", delta: 0 },
        ],
        cutoff: "2026-08-16T06:00:00Z",
        actionAttempts: [
          { createdAt: "2026-08-16T06:00:00Z" },
          { createdAt: "2026-08-16T06:00:00.5Z" },
          { createdAt: "2026-08-16T06:00:00.500000Z" },
          { createdAt: "2026-08-16T06:00:00.500001Z" },
        ],
      },
      expectedApplied: [false, false, false, true],
      expectedBoundaryOrder: ["b-frac", "b-whole"],
      expectedSubtreeAtCutoff: ["f-zero-frac"],
    },
    {
      input: {
        subject: base.subject,
        project: base.project,
        unit: base.unit,
        asset: base.asset,
        view: base.view,
        boundaries: [
          { id: "b-05", createdAt: "2026-08-16T06:00:00.05Z", delta: 0 },
          { id: "b-1", createdAt: "2026-08-16T06:00:00.1Z", delta: 0 },
          { id: "b-000", createdAt: "2026-08-16T06:00:00.000Z", delta: 0 },
        ],
        findingDatums: [
          { id: "f-whole", createdAt: "2026-08-16T06:00:00Z", delta: 0 },
          { id: "f-050", createdAt: "2026-08-16T06:00:00.050Z", delta: 0 },
          { id: "f-2", createdAt: "2026-08-16T06:00:00.2Z", delta: 0 },
        ],
        cutoff: "2026-08-16T06:00:00.05Z",
        actionAttempts: [
          { createdAt: "2026-08-16T06:00:00.100Z" },
          { createdAt: "2026-08-16T06:00:00.09Z" },
          { createdAt: "2026-08-16T06:00:00.100001Z" },
          { createdAt: "2026-08-16T06:00:01Z" },
        ],
      },
      expectedApplied: [false, false, true, true],
      expectedBoundaryOrder: ["b-1", "b-05", "b-000"],
      expectedSubtreeAtCutoff: ["f-050", "f-whole"],
    },
  ]
  for (const scenario of cases) yield scenario
}

export function* scopedClearSavedCases() {
  const input: z.infer<typeof scopedClearSaved.input> = {
    subject: base.subject,
    project: base.project,
    unit: base.unit,
    assetA: "pump-1",
    assetB: "pump-2",
    assetClosing: "pump-3",
    view: base.view,
    opening: base.opening,
    firstDraftAt: "2026-08-16T06:05:00.000Z",
    secondDraftAt: "2026-08-16T06:10:00.000Z",
    closedAt: "2026-08-16T07:00:00.000Z",
  }
  yield { input }
}

export function* scopedRemoveLocalCopyCases() {
  const input: z.infer<typeof scopedRemoveLocalCopy.input> = {
    subject: base.subject,
    project: base.project,
    unit: base.unit,
    reopenedAsset: "pump-1",
    closedAsset: "pump-2",
    view: base.view,
    firstOpening: "2026-08-15T06:00:00.000Z",
    secondOpening: "2026-08-16T06:00:00.000Z",
    draftAt: "2026-08-16T06:05:00.000Z",
    secondDraftAt: "2026-08-16T06:12:00.000Z",
  }
  yield { input }
}

export function* visitScopedClosureCases() {
  const baseTiming = {
    subject: base.subject,
    project: base.project,
    unit: base.unit,
    asset: base.asset,
    view: base.view,
    olderOpening: "2026-08-15T06:00:00Z",
    olderFindingAt: "2026-08-15T06:15:00.000Z",
    newerOpening: "2026-08-16T06:00:00.000Z",
    newerFindingAt: "2026-08-16T06:10:00.000Z",
    draftAt: "2026-08-16T06:15:00.000Z",
    protoAt: "2026-08-16T06:20:00.000Z",
  }
  const cases: z.infer<typeof visitScopedClosure.input>[] = [
    {
      ...baseTiming,
      scenario: "currentClosure",
      closureCompletedAt: "2026-08-16T07:00:00Z",
    },
    {
      ...baseTiming,
      scenario: "delayedOlderClosure",
      closureCompletedAt: "2026-08-15T09:00:00.000Z",
    },
  ]
  for (const input of cases) yield { input }
}

export function* rollbackCacheCases() {
  const input: z.infer<typeof rollbackCacheInvalidation.input> = {
    subject: base.subject,
    project: base.project,
    unit: base.unit,
    committedAsset: "pump-1",
    uncommittedAsset: "pump-2",
    view: base.view,
    opening: base.opening,
    committedItem: "item-committed",
    uncommittedLocalItem: "item-uncommitted-local",
    uncommittedObservedItem: "item-uncommitted-observed",
    committedAt: "2026-08-16T06:02:00.000Z",
    uncommittedLocalAt: "2026-08-16T06:05:00.000Z",
    uncommittedObservedAt: "2026-08-16T06:06:00.000Z",
  }
  yield { input }
}
