import type { Invitation } from "../contracts/invitation.mts"
import { workspace } from "./admin.mts"
import { administrator, people, projects, worker } from "./memberships.mts"

export function* invitations(action: Invitation["action"]) {
  for (const [index, subject] of people.entries()) {
    const account = workspace(subject, [[administrator], [administrator]])
    const selections = action === "empty" ? [[]] : [[administrator], [worker(2)], [worker(10), administrator, worker(2)]]
    for (const selection of selections) {
      if (action === "outage" && !selection.some(role => role.startsWith("worker:"))) continue
      if ((action === "cold" || action === "retained") && selection.some(role => role.startsWith("worker:"))) continue
      const email = "join-" + index + "@example.test"
      yield { input: { ...account, action, selection,
        email: action === "send" ? "  " + email + "  " : email, username: action === "retain-name" || action === "username" ? ["Aster.12", "Tulip_19", "Saffron-1"][index]! : "",
        project: projects[0]!, other: projects[1]!,
      } }
    }
  }
}

export function* unavailableRosters() {
  yield* invitations("cold")
  yield* invitations("retained")
}

export function* selectionLimits() {
  for (const { input } of invitations("limit")) {
    const stages = Array.from({ length: 17 }, (_, index) => ({ index, label: "Stage " + index, cap: 6 }))
    const roles = stages.map(s => worker(s.index))
    const selection = input.selection.includes(administrator) ? [administrator, ...roles.slice(0, 16)] : roles
    yield { input: { ...input, stages, selection } }
  }
}

export function* invalidAddresses() {
  for (const { input } of invitations("invalid")) {
    for (const email of ["", " ", "missing-domain@", "invalid.example", "invalid address@example.test"]) {
      yield { input: { ...input, email } }
    }
  }
}
