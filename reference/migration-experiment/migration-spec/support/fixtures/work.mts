import type { Submission } from "../contracts/work.mts"
import { authorities, mixedAuthorities } from "./directory.mts"
import { administrator, membership, people, projects, tenantAccount, worker } from "./memberships.mts"

function proposal(index: number, author: string, selected: string[]): Submission {
  return { author, selected, workflow: "inspection-" + index, datum: "entry-" + index,
    createdAt: new Date(Date.UTC(2025, 6, index + 1)).toISOString(), note: "inspection note " + index }
}

export function* workerRequests() {
  for (const { input: { account, project, selection, previous }, grant } of authorities()) {
    const actions = [proposal(0, account.subject, selection)]
    yield { grant, input: { account, previous, project, actions } }
  }
}

export function* mixedWorkerRequests() {
  for (const { input: { account, project, selection, previous }, grant } of mixedAuthorities()) {
    const actions = [proposal(0, account.subject, selection)]
    yield { grant, input: { account, previous, project, actions } }
  }
}

export function* duplicateSelections() {
  for (const { input, grant } of authorities()) {
    if (input.selection.length !== 0) continue
    const held = grant.roles.filter(role => role.startsWith("worker:"))
    if (!held.length) continue
    const first = held[0]!
    for (const selected of [[first, first], [first, administrator], [administrator, first],
      [first, held[1] ?? worker(8)], [first, first, first]]) {
      const { account, previous, project } = input
      yield { input: { account, previous, project, actions: [proposal(0, account.subject, selected)] } }
    }
  }
}

export function* authorship() {
  for (const [index, subject] of people.entries()) {
    const project = projects[index]!
    const selection = [worker(index)]
    const grant = membership(subject, project, selection)
    const account = tenantAccount(subject, [grant])
    for (const author of [people[(index + 1) % people.length]!, subject]) {
      yield { input: { account, project, previous: [grant], actions: [proposal(index, author, selection)] } }
    }
  }
}

export function* roleHistories(replay: boolean) {
  for (const [index, subject] of people.entries()) {
    const project = projects[index]!
    const stages = [worker(index), worker(10)]
    const grant = membership(subject, project, [administrator, ...stages])
    const account = tenantAccount(subject, [grant])
    for (const order of [stages, stages.toReversed()]) {
      const actions = order.map((selected, step) => proposal(replay ? 0 : step, subject, [selected]))
      yield { input: { account, project, previous: [grant], actions } }
    }
  }
}
