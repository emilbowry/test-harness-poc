import type { z } from "zod"
import type {
  credentialRenewalCoalescing,
  observationReconnect, retiredWorkspace, repairRequests,
  offlineWorkHistoryTransitions,
  rootConfigurationPolicy,
  sessionWindow, runtimeEndpoint,
  signOffConfirmationContext,
  workspaceSwitchRetention,
} from "../contracts/swiftRegressions.mts"

const WINDOW_MS = 48 * 3600 * 1000

export function* sessionWindows() {
  for (const sessionExpiresMs of [1_800_172_800_250, null]) {
    const idTokenExpiresMs = sessionExpiresMs === null ? 1_800_200_000_500 : sessionExpiresMs - WINDOW_MS + 3_600_000
    const deadline = sessionExpiresMs ?? idTokenExpiresMs
    const opening = deadline - WINDOW_MS
    const input: z.infer<typeof sessionWindow.input> = {
      idTokenExpiresMs, sessionExpiresMs,
      probesMs: [opening - 1, opening - 0.4, opening, deadline - 1, deadline - 0.6, deadline - 0.4, deadline],
    }
    yield { input, opening, deadline }
  }
}

export function* endpointAddresses() {
  const configuration = { poolId: "eu-west-2_StagedPool", clientId: "mobile-client" }
  for (const [address, endpoint] of [
    ["HTTPS://api.example.test///", "https://api.example.test"],
    ["HtTpS://api.example.test:8443/v1//", "https://api.example.test:8443/v1"],
    ["https://api.example.test/inspect", "https://api.example.test/inspect"],
    ["HTTPS://worker.example.invalid/api/", "https://worker.example.invalid/api"],
    ["http://api.example.test", null], ["https://", null], ["https:///path-only", null],
    ["ftp://worker.example.invalid", null], ["", null],
  ] as const) {
    const input: z.infer<typeof runtimeEndpoint.input> = { ...configuration, address }
    yield { input, endpoint }
  }
}

export function* renewalScenarios(): Generator<{
  input: z.infer<typeof credentialRenewalCoalescing.input>
}> {
  for (const [subject, callerCount, staleStatus] of [["worker-alpha", 3, 200], ["worker-beta", 4, 400]] as const) {
    const issue = (exp: number) => {
      const payload = JSON.stringify({
        sub: subject, aud: "mobile-client", exp,
        iss: "https://cognito-idp.eu-west-2.amazonaws.com/eu-west-2_Staged",
      })
      return "header." + Buffer.from(payload).toString("base64url") + ".signature"
    }
    yield { input: { subject, callerCount, staleStatus, renewedToken: issue(1_800_003_600),
      replacementToken: issue(1_800_007_200), replacementRefresh: "replacement-" + subject } }
  }
}

export function* rootPolicyPayloads() {
  const scope = JSON.stringify({
    entryId: "depot-north",
    workConfigurations: [],
    views: [],
    kinds: [],
    entities: [],
    semanticNames: [],
    constituentIndices: [],
    entryViewDomains: [],
  })
  const policy = JSON.stringify({
    roles: ["Inspection", "Repair"],
    capabilities: [
      ["Inspection", { commit: true, propagate: false }],
      ["Repair", { commit: true, propagate: true }],
    ],
    dispatchKind: "vehicle",
    workerAccountCaps: [["Inspection", 2]],
    photosPerWorkerPerEntity: 6,
  })
  const omittedJSON = `{"publicationId":"pub-101","configuration":${scope}}`
  const withPolicyJSON = `{"publicationId":"pub-101","configuration":${scope},"projectPolicy":${policy}}`
  const malformedValues = ["null", "[]", `"not-an-object"`, "42", "true"]

  for (const [payload, accepted] of [
    [omittedJSON, true], [withPolicyJSON, true],
    ...malformedValues.map(value => ['{"publicationId":"pub-101","configuration":' + scope + ',"projectPolicy":' + value + '}', false] as const),
  ] as const) {
    const input: z.infer<typeof rootConfigurationPolicy.input> = { payload }
    yield { input, accepted, expected: payload === withPolicyJSON ? JSON.parse(policy) as unknown : undefined }
  }
}

export function* signOffContexts(): Generator<{
  input: z.infer<typeof signOffConfirmationContext.input>
}> {
  yield {
    input: {
      project: "depot-west",
      workflow: "vehicle-101",
      otherWorkflow: "vehicle-202",
      actor: "inspector-one",
      otherActor: "inspector-two",
      configID: "e".repeat(64),
      otherConfigID: "b".repeat(64),
      openingID: "opening-first",
      otherOpeningID: "opening-second",
      openedAt: "2026-10-01T08:00:00.000Z",
      draftCreatedAt: "2026-10-01T08:15:00.000Z",
      secondDraftCreatedAt: "2026-10-01T08:20:00.000Z",
    },
  }
}

export function* historyOfflineCases(): Generator<{
  input: z.infer<typeof offlineWorkHistoryTransitions.input>
}> {
  yield {
    input: {
      subject: "worker-history",
      project: "depot-south",
      offlineWorkflow: "wf-local-active",
      onlineWorkflow: "wf-remote-offer",
      completedLocalWorkflow: "wf-local-closed",
      completedOnlineWorkflow: "wf-remote-completed",
    },
  }
}

const observationAccount = { subject: "worker-observe", projectA: "depot-alpha" }

export function* observationReconnectCases(): Generator<{ input: z.infer<typeof observationReconnect.input> }> {
  yield { input: observationAccount }
}
export function* replacementCases(): Generator<{ input: z.infer<typeof retiredWorkspace.input> }> {
  yield { input: { ...observationAccount, projectB: "depot-beta" } }
}
export function* outstandingRequests(): Generator<{ input: z.infer<typeof repairRequests.input> }> {
  yield { input: { ...observationAccount, repairWorkflow: "wf-repair", missingNode: "node-gap-1",
    viewingWorkflow: "wf-viewing", nextWorkflow: "wf-next" } }
}

export function* workspaceSwitchCases(): Generator<{
  input: z.infer<typeof workspaceSwitchRetention.input>
}> {
  yield {
    input: {
      subject: "worker-switch",
      projectA: "project-north",
      projectB: "project-south",
      node: "north-1",
    },
  }
}
