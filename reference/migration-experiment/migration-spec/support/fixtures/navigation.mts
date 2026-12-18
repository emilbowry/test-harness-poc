import type { Fleet } from "../contracts/navigation.mts"

function* destinations() {
  for (const [project, stage] of [["east", 0], ["west", 2]] as const) {
    yield { project, stage, workflow: "job-" + project + "-" + stage }
  }
}

export function* decisions() {
  for (const alert of destinations()) {
    for (const initial of [{ project: alert.project, stage: 1 }, { project: "depot", stage: alert.stage }]) {
      const grants = [initial, { project: alert.project, stage: alert.stage }]
      const entries = [{ ...initial, workflow: "previous-shift" }, { ...alert, workflow: "same-stage" }, alert]
      for (const accept of [false, true]) {
        yield { input: { subject: "operator-" + alert.project, initial, grants, entries, alert, accept } }
      }
    }
  }
}

export function* overlaps() {
  for (const target of destinations()) {
    const initial = { project: target.project, stage: target.stage }
    const entries = [target, { ...initial, workflow: "parallel-" + target.workflow }] as const
    for (const [first, second] of [entries, [entries[1], entries[0]] as const]) {
      yield { input: { subject: "route-" + target.project, initial, grants: [initial], entries: [...entries], first, second } }
    }
  }
}

export function* alerts() {
  for (const { project, stage, workflow } of destinations()) {
    yield { input: { project, workflow, stage }, complete: true }
    yield { input: { workflow, stage }, complete: false }
    yield { input: { project, workflow }, complete: false }
    yield { input: { project, stage }, complete: false }
    yield { input: { project: "", workflow, stage }, complete: false }
    yield { input: { project, workflow: "   ", stage }, complete: false }
  }
}

function* fleets(): Generator<Fleet> {
  for (const reverse of [false, true]) {
    const vehicles = [
      { id: "lead", marking: "C41" }, { id: "centre", marking: "C86" }, { id: "rear", marking: "C03" },
    ]
    const first = { view: "Interior - Cab", vehicle: vehicles[0]!.id, workflow: "job-a" }
    const entries = [first, ...vehicles.map(({ id }, n) =>
      ({ view: "Interior - Saloon", vehicle: id, workflow: "job-s" + n }))]
    yield { project: "line-285", subject: "crew-57", side: "Inside", unit: { id: "set-7", marking: "02145" },
      vehicles, entries: reverse ? entries.toReversed() : entries, observed: reverse ? "02 145" : "02145" }
  }
}

export function* unitSelections() {
  for (const fleet of fleets()) for (const { view, vehicle } of fleet.entries) {
    yield { input: { ...fleet, choose: { view, vehicle } } }
  }
}

function* journeys() {
  const [fleet] = fleets()
  if (!fleet) return
  for (const current of fleet.entries) {
    // A middle vehicle is unavailable on cab-only inspections.
    for (const target of fleet.vehicles) {
      if (target.id === current.vehicle || (current.view === "Interior - Cab" && target.id === "centre")) continue
      yield { input: { ...fleet, current, observed: target.marking }, target: target.id }
    }
  }
}

export function* siblingScans() { yield* journeys() }

export function* interruptedChanges() {
  for (const { input } of journeys()) {
    if (input.current.vehicle !== "lead" || input.observed !== "C03") continue
    for (const operation of ["save", "signOff"] as const) yield { input: { ...input, operation } }
  }
}

export function* recaptures() {
  for (const { input, target } of journeys()) {
    if (input.current.view !== "Interior - Saloon") continue
    const previous = input.vehicles.find(v => v.id !== input.current.vehicle && v.id !== target)!
    yield { input: { ...input, previous: previous.marking }, target }
  }
}
