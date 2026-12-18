import { administrator, membership, mixedAccounts, people, projects, tenantAccount, worker } from "./memberships.mts"
import type { Grant } from "../contracts/memberships.mts"

export function* currentGrants() {
  for (const { input: account, multi } of mixedAccounts()) {
    yield { input: { account, previous: account.authority.memberships }, multi }
  }
}

function transition(subject: string, previous: Grant[], current: Grant[]) {
  return { input: { account: tenantAccount(subject, current), previous } }
}

export function* newGrants() {
  for (const [i, subject] of people.entries()) for (const role of [worker(i), administrator]) {
    const existing = membership(subject, projects[i]!, [role])
    const added = membership(subject, projects[i + 1]!, [role === administrator ? administrator : worker(10)])
    yield transition(subject, [existing], [added, existing])
    yield transition(subject, [], [added])
  }
}

export function* withdrawnGrants() {
  for (const [i, subject] of people.entries()) {
    const before = membership(subject, projects[i]!, [worker(i)])
    const retained = membership(subject, projects[i + 1]!, [worker(2)])
    yield transition(subject, [before], [])
    yield transition(subject, [before, retained], [retained])
    yield transition(subject, [before], [{ ...before, roles: [worker(10)] }])
  }
}

export function* authorities() {
  for (const [i, subject] of people.entries()) {
    for (const roles of [[worker(0), worker(10)], [worker(2), worker(0)], [administrator, administrator]]) {
      const grants = roles.map((role, offset) => membership(subject, projects[i + offset]!, [role]))
      const account = tenantAccount(subject, grants)
      for (const grant of grants) {
        for (const selection of [[], [administrator], [worker(0)], [worker(2)], [worker(10)], [worker(8)]]) {
          yield { input: { account, previous: grants, project: grant.tenant, selection }, grant }
        }
      }
    }
  }
}

export function* mixedAuthorities() {
  for (const [i, subject] of people.entries()) {
    const local = membership(subject, projects[i]!, [administrator, worker(i), worker(10)])
    const other = membership(subject, projects[i + 1]!, [worker(5)])
    const account = tenantAccount(subject, [local, other])
    for (const grant of [local, other]) {
      for (const selection of [[], [administrator], [worker(i)], [worker(10)], [worker(5)]]) {
        yield { input: { account, previous: [local, other], project: grant.tenant, selection }, grant }
      }
    }
  }
}

export function* rootRequests() {
  for (const [i, subject] of people.entries()) {
    const project = projects[i]!
    const prior = membership(subject, project, [worker(2)])
    for (const roles of [[], [administrator], [worker(0)], [worker(i + 1)],
      [worker(0), worker(10)], [administrator, worker(i), worker(10)]]) {
      const other = membership(subject, projects[i + 1]!, [roles.includes(administrator) ? administrator : worker(10)])
      const current = roles.length ? [other, membership(subject, project, roles)] : [other]
      const account = tenantAccount(subject, current)
      for (const previous of [current, [other, prior]]) yield { input: { account, project, previous } }
    }
  }
}

export function* allocations() {
  for (const [i, subject] of people.entries()) {
    const project = projects[i]!
    const grant = membership(subject, project, [administrator])
    const account = tenantAccount(subject, [grant])
    for (const stage of [0, 2]) for (const pageSize of [1, 2]) {
      for (const cap of [1, 2, 3]) for (const occupied of [[], [5], [4, 8], [3, 5, 7], [0, 1], [1], [0, 6], [0, 2], [2, 1]]) {
        yield { input: { account, previous: [grant], project, stage, cap, occupied,
          applicant: "candidate-" + i, pageSize } }
      }
    }
  }
}

export function* atCapacity() {
  for (const scenario of allocations()) if (scenario.input.occupied.length >= scenario.input.cap) yield scenario
}

export function* withSpace() {
  for (const scenario of allocations()) if (scenario.input.occupied.length < scenario.input.cap) yield scenario
}
