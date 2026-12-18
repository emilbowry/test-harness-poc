import type { Workspace } from "../contracts/admin.mts"
import { administrator, membership, people, projects, tenantAccount, worker } from "./memberships.mts"

export function workspace(subject: string, grants: string[][]): Workspace {
  const memberships = grants.map((roles, i) => membership(subject, projects[i]!, roles))
  return {
    account: tenantAccount(subject, memberships), password: "Admin-9Aa!",
    projects: Object.fromEntries(projects.map(id => [id, "Site " + id.toUpperCase()])),
    roster: memberships, previous: null,
    stages: [{ index: 0, label: "Assess", cap: 4 }, { index: 2, label: "Repair", cap: 5 },
      { index: 10, label: "Verify", cap: 3 }],
  }
}

export function* mixedProjectMemberships() {
  for (const [i, subject] of people.entries()) {
    const admin = [administrator]
    const crew = [worker(i === 1 ? 10 : 2)]
    const mixed = [...admin, ...crew]
    for (const roles of [[admin, crew], [crew, admin], [mixed, crew], [crew, mixed, admin], [admin, crew, mixed, crew]]) {
      const data = workspace(subject, roles)
      for (const previous of [null, projects[roles.indexOf(crew)]!]) {
        const input = { ...data, previous }
        if (previous) input.account = { ...data.account, authority: {
          ...data.account.authority, memberships: data.account.authority.memberships.toReversed(),
        } }
        yield { input }
      }
    }
  }
}

export function* deniedAccounts() {
  for (const subject of people) for (const initial of ["forbidden", "empty", "worker"] as const) {
    yield { input: { ...workspace(subject, [[administrator], [worker(0)]]), initial } }
  }
}

export function* requestHistories() {
  for (const subject of people) for (const retry of ["none", "project", "discovery"] as const) {
    yield { input: { ...workspace(subject, [[administrator]]), retry } }
  }
}
