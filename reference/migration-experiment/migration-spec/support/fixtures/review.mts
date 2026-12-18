import type { Setup } from "../contracts/review.mts"

function* histories(): Generator<Setup> {
  for (const project of ["dispatch", "works"]) {
    const make = (day: string) => ({ project, workflow: "valve-" + project, completedAt: "2026-10-" + day + "T10:00:00.000Z",
      finding: "seal-" + day, datum: "inspection-" + day })
    yield { past: make("08"), current: make("09"), reviewers: ["audit-" + project, "safety-" + project],
      now: "2026-10-11T12:33:00.000Z" }
  }
}
export function* repetitions() {
  for (const state of histories()) for (const status of ["In Review", "QA Approved", "Follow-Up Needed"]) {
    yield { input: { ...state, status } }
  }
}
export function* statusChanges() {
  const states = ["Unreviewed", "In Review", "Follow-Up Needed", "QA Approved"]
  for (const setup of histories()) for (const original of states) for (const change of states) {
    if (original === change) continue
    for (const includeVersion of [true, false]) yield { input: { ...setup, original, change, includeVersion } }
  }
}

export function* writers() {
  for (const state of histories()) for (const first of [null, "In Review"]) {
    const changes: [string, string] = ["QA Approved", "Follow-Up Needed"]
    yield { input: { ...state, changes, first } }
    yield { input: { ...state, changes: [changes[1], changes[0]] as [string, string], first } }
  }
}
export function* placements() {
  for (const state of histories()) {
    for (const node of [state.past.finding, state.current.finding]) {
      for (const datumId of [state.past.datum, state.current.datum, "dispatch-note"]) {
        yield { input: { ...state, text: "Recheck the gasket " + node, pin: { node, datumId } } }
      }
    }
  }
}
export function* searches() {
  for (const state of histories()) for (const hasCurrent of [false, true]) {
    const { past } = state
    for (const requested of [past, { ...past, project: "elsewhere" }, { ...past, workflow: "other-inspection" },
      { ...past, completedAt: "2026-10-08T10:00:00.001Z" }]) {
      yield { input: { ...state, requested, hasCurrent } }
    }
  }
}
