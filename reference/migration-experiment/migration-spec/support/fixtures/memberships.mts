import type { Grant, User } from "../contracts/memberships.mts"

export const people = ["operator-29", "manager-103", "account-708"]
export const projects = ["hawthorn", "oak", "elm", "redwood"]
export const administrator = "administrator"
export const worker = (index: number) => "worker:" + index

export function membership(subject: string, tenant: string, roles: string[]): Grant {
  return { subject, tenant, roles }
}
export function tenantAccount(subject: string, memberships: Grant[]): User {
  const email = subject + "@example.test"
  return { issuer: "tenant", subject, email, displayName: email, authority: { kind: "tenant", memberships } }
}

export function* validGrants() {
  for (const [i, subject] of people.entries()) {
    const tenant = projects[i]!
    for (let n = 1; n <= 16; n++) {
      const workers = Array.from({ length: n }, (_, k) => worker(k === 0 ? 0 : k * (i + 1)))
      for (const group of [workers, [administrator, ...workers.slice(1)]]) {
        for (const roles of [group, group.toReversed(), [...group.slice(2), ...group.slice(0, 2)]]) {
          yield { input: membership(subject, tenant, roles) }
        }
      }
    }
  }
}

export function* grantSizes() {
  yield* validGrants()
  for (const subject of people) {
    const workers = Array.from({ length: 17 }, (_, i) => worker(i))
    for (const roles of [[], workers, [...workers, administrator], [administrator, ...workers.slice(1)],
      [administrator, administrator], [worker(3), worker(3)], [worker(1), administrator, worker(1)],
      [...workers.slice(0, 15), worker(2)]]) {
      yield { input: membership(subject, projects[0]!, roles) }
    }
  }
}

export function* stageSpellings() {
  for (const stage of ["0", "1", "17", String(Number.MAX_SAFE_INTEGER), "", "00", "01", "-0",
    "-1", "+1", " 1", "1 ", "1.0", "1e2", "0x10", "1.5", "NaN", "Infinity", "１",
    String(Number.MAX_SAFE_INTEGER + 1), "9007199254740993"]) {
    yield { input: membership(people[0]!, projects[0]!, ["worker:" + stage]), stage }
  }
}

export function* mixedAccounts() {
  for (const [i, subject] of people.entries()) {
    const multi = membership(subject, projects[i]!, [worker(10), administrator, worker(i)])
    const other = membership(subject, projects[i + 1]!, [worker(1)])
    for (const grants of [[multi], [multi, other], [other, multi]]) {
      yield { input: tenantAccount(subject, grants), multi }
    }
  }
}
