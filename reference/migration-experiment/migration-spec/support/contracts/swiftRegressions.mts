import { z } from "zod"

export const sessionWindow = {
  name: "Local session window",
  input: z.object({
    idTokenExpiresMs: z.number(),
    sessionExpiresMs: z.number().nullable(),
    probesMs: z.array(z.number()).nonempty(),
  }),
  output: z.array(z.boolean()),
}

export const runtimeEndpoint = {
  name: "Runtime API endpoint",
  input: z.object({ poolId: z.string(), clientId: z.string(), address: z.string() }),
  output: z.string().nullable(),
}

export const credentialRenewalCoalescing = {
  name: "Coalesced and non-stale credential renewal",
  input: z.object({
    subject: z.string().min(1),
    callerCount: z.int().min(2),
    staleStatus: z.int(),
    renewedToken: z.string().min(1),
    replacementToken: z.string().min(1),
    replacementRefresh: z.string().min(1),
  }),
  output: z.object({
    coalescedRefreshCalls: z.int().nonnegative(),
    coalescedTokens: z.array(z.string()),
    replacedRefreshToken: z.string().optional(),
    replacedCurrentToken: z.string(),
    credentialsEmptyAfterSignOut: z.boolean(),
    bearerRejectedAfterSignOut: z.boolean(),
  }),
}

export const rootConfigurationPolicy = {
  name: "Scoped root configuration project policy",
  input: z.object({ payload: z.string().min(1) }),
  output: z.object({
    accepted: z.boolean(),
    decoded: z.json().optional(),
    encoded: z.string().optional(),
  }),
}

export const signOffConfirmationContext = {
  name: "Context-bound sign-off confirmation",
  input: z.object({
    project: z.string().min(1),
    workflow: z.string().min(1),
    otherWorkflow: z.string().min(1),
    actor: z.string().min(1),
    otherActor: z.string().min(1),
    configID: z.string().length(64),
    otherConfigID: z.string().length(64),
    openingID: z.string().min(1),
    otherOpeningID: z.string().min(1),
    openedAt: z.string().min(1),
    draftCreatedAt: z.string().min(1),
    secondDraftCreatedAt: z.string().min(1),
  }),
  output: z.object({
    rejectedContexts: z.array(z.boolean()).length(5),
    rejectedDifferentDraftPresence: z.boolean(),
    rejectedDifferentOpening: z.boolean(),
    rejectedMissingToken: z.boolean(),
    newSignOffSucceeded: z.boolean(),
    recordedBoundaryDatum: z.string().optional(),
    existingSignOffSucceeded: z.boolean(),
    existingBoundaryDatum: z.string().optional(),
    revokedOnOpeningChange: z.boolean(),
    revokedOnDraftRemoval: z.boolean(),
    revokedOnEarlierDraft: z.boolean(),
    revokedSignOffCalls: z.int().nonnegative(),
  }),
}

export const offlineWorkHistoryTransitions = {
  name: "Offline Work History filtering and stale cancellation",
  input: z.object({
    subject: z.string().min(1),
    project: z.string().min(1),
    offlineWorkflow: z.string().min(1),
    onlineWorkflow: z.string().min(1),
    completedLocalWorkflow: z.string().min(1),
    completedOnlineWorkflow: z.string().min(1),
  }),
  output: z.object({
    onlineVisibleOfflineIDs: z.array(z.string()),
    onlineVisibleOnlineIDs: z.array(z.string()),
    onlineVisibleCompletedIDs: z.array(z.string()),
    afterDisconnectOfflineIDs: z.array(z.string()),
    afterDisconnectOnlineIDs: z.array(z.string()),
    afterDisconnectCompletedIDs: z.array(z.string()),
    afterStaleReadOnlineIDs: z.array(z.string()),
    afterStaleReadCompletedIDs: z.array(z.string()),
    currentOpenWorkflow: z.string().optional(),
    staleOpenChangedSelection: z.boolean(),
    surfaceWorkflowAfterStaleOpen: z.string().optional(),
  }),
}

const observationAccount = z.object({ subject: z.string().min(1), projectA: z.string().min(1) })

export const observationReconnect = {
  name: "Observation retry backoff",
  input: observationAccount,
  output: z.object({
    backoffDelaysSeconds: z.array(z.number().nonnegative()).length(4),
    reconciledCommits: z.int().nonnegative(),
  }),
}

export const retiredWorkspace = {
  name: "Retired workspace callbacks",
  input: observationAccount.extend({ projectB: z.string().min(1) }),
  output: z.object({
    retiredOperationExecuted: z.boolean(),
    visibleProject: z.string().optional(),
    lateCallbackIgnored: z.boolean(),
    retiredInterestIgnored: z.boolean(),
  }),
}

export const repairRequests = {
  name: "Outstanding observation requests",
  input: observationAccount.extend({
    repairWorkflow: z.string().min(1),
    missingNode: z.string().min(1),
    viewingWorkflow: z.string().min(1),
    nextWorkflow: z.string().min(1),
  }),
  output: z.object({
    initialLeaseRequests: z.array(z.string()),
    repairLeaseRequests: z.array(z.string()),
    supersedingLeaseViewing: z.array(z.string()),
    supersedingLeaseRequests: z.array(z.string()),
    afterCompletionViewing: z.array(z.string()),
    afterCompletionRequests: z.array(z.string()),
  }),
}

export const workspaceSwitchRetention = {
  name: "Workspace switch retention and local work reuse",
  input: z.object({
    subject: z.string().min(1),
    projectA: z.string().min(1),
    projectB: z.string().min(1),
    node: z.string().min(1),
  }),
  output: z.object({
    suspendedDeliveryDuringSwitch: z.boolean(),
    duringSwitchVisibleProject: z.string().optional(),
    firstProject: z.string(),
    secondProject: z.string(),
    returnedProject: z.string(),
    firstLease: z.string().min(1),
    secondLease: z.string().min(1),
    returnedLease: z.string().min(1),
    firstProjectPending: z.array(z.string()),
    secondProjectPending: z.array(z.string()),
    returnedProjectPending: z.array(z.string()),
  }),
}
