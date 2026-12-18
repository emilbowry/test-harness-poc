import { z } from "zod"

const signOffStatus = z.enum(["recorded", "alreadyRecorded", "unavailable"])

export const visitBoundarySubmission = {
  name: "Apply or reject visit-boundary evidence actions",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    asset: z.string(),
    view: z.string(),
    opening: z.string(),
    previousOpening: z.string(),
    item: z.string(),
    note: z.string(),
    caseKind: z.enum([
      "currentDraft",
      "earlierDraft",
      "foreignDraft",
      "boundaryAction",
      "beforeBoundaryAction",
      "afterBoundaryWitnessed",
    ]),
    draftCreatedAt: z.string().optional(),
    draftAuthor: z.string().optional(),
    actionCreatedAt: z.string(),
    control: z.enum(["complete", "pass", "fail"]),
  }),
  output: z.object({
    savedDraft: z.object({ createdBy: z.string(), note: z.string().nullish() }).optional(),
    actionApplied: z.boolean(),
    promotedAfterAction: z.boolean(),
    signOffStatus,
    promotedAfterSignOff: z.boolean(),
  }),
}

export const capabilityReview = {
  name: "Evaluate capability-driven opening-scoped sign-off review",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    asset: z.string(),
    view: z.string(),
    opening: z.string(),
    roles: z.array(z.string()).nonempty(),
    capabilities: z.record(z.string(), z.object({
      commit: z.boolean(),
      propagate: z.boolean(),
    })),
    roleIndex: z.int().nonnegative(),
    dueItems: z.array(z.object({
      id: z.string(),
      label: z.string(),
      key: z.string(),
    })),
    filterLabel: z.string().nullable(),
    verdictControl: z.enum(["pass", "fail", "complete"]),
    reviewAt: z.string(),
    draftAt: z.string(),
  }),
  output: z.object({
    filteredItemIds: z.array(z.string()),
    initialRequiresIndividual: z.boolean(),
    initialReady: z.boolean(),
    afterFirstReady: z.boolean(),
    afterFirstSignOff: signOffStatus.optional(),
    afterAllReady: z.boolean(),
    withPrivateDraftReady: z.boolean(),
    withPrivateDraftSignOff: signOffStatus.optional(),
    afterClearingDraftReady: z.boolean(),
    finalSignOff: signOffStatus,
  }),
}

export const cabDispatchRestriction = {
  name: "Restrict cab wizard choices and recheck non-Vehicle dispatch siblings",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    dispatchKind: z.string(),
    siblings: z.array(z.string()).min(3),
    cabArea: z.enum(["Interior - Cab", "Exterior - Cab Front"]),
    nonCabArea: z.string(),
    appendedSibling: z.string(),
    publicationId: z.string(),
  }),
  output: z.object({
    cabOptions: z.array(z.string()),
    nonCabOptions: z.array(z.string()),
    unchangedJoinAccepted: z.boolean(),
    unchangedWorkflowExists: z.boolean(),
    reorderedJoinAccepted: z.boolean(),
    reorderedWorkflowExists: z.boolean(),
  }),
}

export const publicationTargetInvalidation = {
  name: "Invalidate stale vehicle initialisation target on publication or workflow change",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    dispatchKind: z.string(),
    siblings: z.array(z.string()).min(3),
    current: z.string(),
    targetSibling: z.string(),
    viewDimension: z.string(),
    viewValue: z.string(),
    opening: z.string(),
    initialPublicationId: z.string(),
    change: z.enum(["none", "publicationIdChanged", "siblingRemoved", "workflowAdvancedPhase"]),
    nextPublicationId: z.string(),
  }),
  output: z.object({
    hadJoinTarget: z.boolean(),
    joinAccepted: z.boolean(),
    workflowOpened: z.boolean(),
  }),
}

export const catalogueNominalMatch = {
  name: "Resolve generated finding nodes by unique nominal identity",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    asset: z.string(),
    view: z.string(),
    opening: z.string(),
    siblings: z.array(z.object({
      id: z.string(),
      kind: z.string(),
      nominalId: z.string().nullable(),
      label: z.string(),
    })).nonempty(),
    actualNodeId: z.string(),
    actualNominalId: z.string().nullable(),
    createdAt: z.string(),
  }),
  output: z.object({
    directMatchId: z.string().nullable(),
    editorResolved: z.boolean(),
    editorSelectedCatalogueId: z.string().nullable(),
    surfaceLineageValues: z.array(z.string()),
  }),
}

export const utcInstantOrdering = {
  name: "Order mixed-precision UTC instants and evaluate opening cutoffs",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    asset: z.string(),
    view: z.string(),
    boundaries: z.array(z.object({
      id: z.string(),
      createdAt: z.string(),
      delta: z.int(),
    })).nonempty(),
    findingDatums: z.array(z.object({
      id: z.string(),
      createdAt: z.string(),
      delta: z.int(),
    })).nonempty(),
    cutoff: z.string(),
    actionAttempts: z.array(z.object({
      createdAt: z.string(),
    })).nonempty(),
  }),
  output: z.object({
    orderedBoundaries: z.array(z.object({
      datum: z.string(),
      createdAt: z.string(),
    })),
    subtreeAtCutoff: z.array(z.string()),
    storedCreatedAts: z.record(z.string(), z.string()),
    actionResults: z.array(z.boolean()),
  }),
}

export const scopedClearSaved = {
  name: "Bind Clear Saved confirmation token to exact saved holdings and view",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    assetA: z.string(),
    assetB: z.string(),
    assetClosing: z.string(),
    view: z.string(),
    opening: z.string(),
    firstDraftAt: z.string(),
    secondDraftAt: z.string(),
    closedAt: z.string(),
  }),
  output: z.object({
    initialTokenPresent: z.boolean(),
    crossWorkflowClearBlocked: z.boolean(),
    wrongHistoryViewBlocked: z.boolean(),
    staleAfterAddBlocked: z.boolean(),
    freshClearRemovedDrafts: z.boolean(),
    activeWorkflowPreservedAfterClear: z.boolean(),
    closedCopyPreservedAfterStaleClear: z.boolean(),
    closedCopyPreservedAfterUntokenedClearSaved: z.boolean(),
  }),
}

export const scopedRemoveLocalCopy = {
  name: "Bind Remove Local Copy confirmation token to closed-history holdings",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    reopenedAsset: z.string(),
    closedAsset: z.string(),
    view: z.string(),
    firstOpening: z.string(),
    secondOpening: z.string(),
    draftAt: z.string(),
    secondDraftAt: z.string(),
  }),
  output: z.object({
    historySeparatesViews: z.boolean(),
    removingClosedHistoryPreservesDrafts: z.boolean(),
    closedHistoryClearedOnReopened: z.boolean(),
    staleTerminalTokenRejected: z.boolean(),
    freshTerminalTokenRemovedCopy: z.boolean(),
  }),
}

export const visitScopedClosure = {
  name: "Apply visit-scoped closure cleanup without affecting newer visits",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    asset: z.string(),
    view: z.string(),
    scenario: z.enum(["currentClosure", "delayedOlderClosure"]),
    olderOpening: z.string(),
    olderFindingAt: z.string(),
    newerOpening: z.string(),
    newerFindingAt: z.string(),
    draftAt: z.string(),
    protoAt: z.string(),
    closureCompletedAt: z.string(),
  }),
  output: z.object({
    membersAfter: z.array(z.string()),
    placeholderPresent: z.boolean(),
    olderBoundaryClosed: z.boolean(),
    olderFindingClosed: z.boolean(),
    newerBoundaryClosed: z.boolean(),
    newerFindingClosed: z.boolean(),
    draftPresent: z.boolean(),
    protoPresent: z.boolean(),
  }),
}

export const rollbackCacheInvalidation = {
  name: "Invalidate derived LocalData caches after compound transaction rollback",
  input: z.object({
    subject: z.string(),
    project: z.string(),
    unit: z.string(),
    committedAsset: z.string(),
    uncommittedAsset: z.string(),
    view: z.string(),
    opening: z.string(),
    committedItem: z.string(),
    uncommittedLocalItem: z.string(),
    uncommittedObservedItem: z.string(),
    committedAt: z.string(),
    uncommittedLocalAt: z.string(),
    uncommittedObservedAt: z.string(),
  }),
  output: z.object({
    duringTransactionWorkItems: z.array(z.string()),
    duringTransactionWizardOptions: z.array(z.string()),
    duringTransactionObserveChanged: z.boolean(),
    afterRollbackWorkItems: z.array(z.string()),
    afterRollbackWizardOptions: z.array(z.string()),
    replayObserveChanged: z.boolean(),
    afterReplayWorkItems: z.array(z.string()),
  }),
}
