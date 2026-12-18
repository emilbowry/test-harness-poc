import { z } from "zod"

const role = z.object({ project: z.string(), stage: z.int() })
const destination = role.extend({ workflow: z.string() })
const account = z.object({ subject: z.string(), initial: role, grants: z.array(role), entries: z.array(destination) })
const selection = z.object({ active: role.optional(), workflow: z.string().optional() })

export const handoffConsent = {
  name: "Handoff requiring consent",
  input: account.extend({ alert: destination, accept: z.boolean() }),
  output: z.object({ offered: role.optional(), before: selection, after: selection }),
}
export const overlappingHandoffs = {
  name: "Concurrent handoff navigation",
  input: account.extend({ first: destination, second: destination }),
  output: z.object({ pending: z.boolean(), beforeReturn: selection, afterReturn: selection }),
}
export const openedAlert = {
  name: "Handoff alert destination",
  input: destination.partial(),
  output: z.object({ accepted: destination.optional() }),
}

const vehicle = z.object({ id: z.string(), marking: z.string() })
const location = z.object({ view: z.string(), vehicle: z.string() })
const inspection = location.extend({ workflow: z.string() })
const fleet = z.object({
  project: z.string(), subject: z.string(), unit: vehicle, vehicles: z.array(vehicle),
  entries: z.array(inspection), side: z.string(), observed: z.string(),
})
export type Fleet = z.infer<typeof fleet>
export const scanUnit = {
  name: "Offline unit selection",
  input: fleet.extend({ choose: location }),
  output: z.object({ options: z.array(location), opened: z.string().optional() }),
}
const origin = fleet.extend({ current: inspection })
const request = z.object({ vehicle: z.string(), views: z.string() })
export const scanVehicle = {
  name: "Vehicle selection by scan", input: origin,
  output: z.object({ originalViews: z.string(), requests: z.array(request), loaded: request.optional() }),
}
export const busyScan = {
  name: "Scan during outstanding change", input: origin.extend({ operation: z.enum(["save", "signOff"]) }),
  output: z.object({ wasAvailable: z.boolean(), outstanding: z.boolean(), requests: z.array(request) }),
}
export const reopenedScan = {
  name: "Reopened capture", input: origin.extend({ previous: z.string() }),
  output: z.object({ stale: z.array(request), fresh: z.array(request) }),
}
