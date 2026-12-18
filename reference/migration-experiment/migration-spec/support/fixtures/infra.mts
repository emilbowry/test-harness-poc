import type { Deployment } from "../contracts/infra.mts"

export function* idlePlans() {
  for (const stage of ["testing", "staging"]) {
    yield { input: { stage, minimum: null, keepWarm: null } satisfies Deployment }
    yield { input: { stage, minimum: 0, keepWarm: false } satisfies Deployment }
  }
  yield { input: { stage: "dev", minimum: 0, keepWarm: false } satisfies Deployment }
}

export function* plans() {
  yield* idlePlans()
  yield { input: { stage: "production", minimum: 1, keepWarm: true } satisfies Deployment }
}

export function* lifecyclePlans() {
  for (const { input } of plans()) {
    const changes = ["cache", "lease", "cached"].flatMap(id =>
      [null, "open", "renew", "retire"].flatMap(signal => [true, false].map(deleted => ({ id, signal, deleted }))))
    yield { input: { ...input, changes } }
  }
}

// The routes named by the requirement, independent of the deployed API.
export const observedRoutes = [
  ["GET", "/projects/{pid}/workflow-observation"],
  ["POST", "/projects/{pid}/workflow-observation"],
  ["PUT", "/projects/{pid}/workflow-observation"],
  ["PUT", "/projects/{pid}/work-photos"],
] as const
