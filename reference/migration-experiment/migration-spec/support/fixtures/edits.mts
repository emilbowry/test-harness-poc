import { administrator, membership, people, projects, worker } from "./memberships.mts"
import { workspace } from "./admin.mts"

function editor(subject: string, targetId: string, stage: number, occupied: number) {
  const target = membership(targetId, projects[0]!, [administrator, worker(stage)])
  const data = workspace(subject, [subject === targetId ? target.roles : [administrator]])
  if (subject !== targetId) data.roster.push(target)
  for (const s of data.stages) if (s.index === stage) s.cap = 1
  for (let n = 1; n < occupied; n++) data.roster.push(membership("extra-" + n, target.tenant, [worker(stage)]))
  return { ...data, target }
}

export function* retainedSeats() {
  for (const [index, subject] of people.entries()) for (const occupied of [1, 2]) {
    for (const stage of [0, 2, 10]) {
      const other = people[(index + 1) % people.length]!
      yield { input: { ...editor(subject, other, stage, occupied), toggle: administrator } }
    }
  }
}

export function* selfEdits() {
  for (const subject of people) for (const toggle of [administrator, worker(2), worker(10)]) {
    const data = editor(subject, subject, 2, 1)
    data.roster.push(membership("another-admin", data.target.tenant, [administrator]))
    yield { input: { ...data, toggle } }
  }
}

export function* lastAdministrator() {
  for (const [index, subject] of people.entries()) {
    // Discovery precedes a change in authority. The newer roster is decisive.
    const data = editor(subject, people[(index + 1) % people.length]!, 0, 1)
    data.roster = data.roster.filter(row => row.subject !== subject)
    yield { input: { ...data, toggle: administrator } }
  }
}

export function* confirmedEdits() {
  yield* retainedSeats()
  for (const subject of people) for (const toggle of [worker(0), worker(2), worker(10)]) {
    yield { input: { ...editor(subject, "member-5", 0, 1), toggle } }
  }
}

export function* unavailableSeats() {
  for (const subject of people) for (const cap of [0, 1, 2]) {
    const data = editor(subject, "member-9", 0, 1)
    const stage = data.stages[1]!
    stage.cap = cap
    for (let i = 0; i < cap; i++) {
      data.roster.push(membership("occupied-" + i, data.target.tenant, [worker(stage.index)]))
    }
    yield { input: { ...data, toggle: worker(stage.index) } }
  }
}
