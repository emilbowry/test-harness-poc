import type { RequestCase } from "../contracts/transport.mts"
import { projects, worker } from "./memberships.mts"

export function* apiRequests() {
  const project = projects[0]!
  const base = "https://api.example.test/v1"
  const tenant = "/tenants/" + project + "/memberships"
  const work = "/projects/" + project + "/workflows"
  const routes = [
    { destination: tenant, scoped: true }, { destination: work, scoped: true },
    { destination: base + tenant + "?cursor=2", scoped: true },
    { destination: base + work + "?page=1", scoped: true },
    ...["/me", "/feedback", "/configuration/roots/" + project, "/operations/work",
      "https://other.example.test/v1" + tenant, "https://api.example.test/v2" + work]
      .map(destination => ({ destination, scoped: false })),
  ]
  for (const shell of ["operations", "admin"] as const) for (const { destination, scoped } of routes) {
    for (const authenticated of [true, false]) for (const challenge of authenticated ? [false, true] : [false]) {
      for (const priorRole of [null, worker(1)]) {
        const input: RequestCase = { shell, base, destination, authenticated, challenge, priorRole }
        yield { input, scoped, url: destination.startsWith("/") ? base + destination : destination }
      }
    }
  }
}
