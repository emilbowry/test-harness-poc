import { z } from "zod"
import { grant, type Grant, type User } from "../contracts/memberships.mts"
import { answer } from "../interfaces.mts"
import type { Operations } from "../production.mts"

export type Format = ReturnType<Operations["accountFormat"]>

const singleGrant = z.discriminatedUnion("kind", [
  z.object({ subject: z.string(), tenant: z.string(), kind: z.literal("worker"), roleIndex: z.int().nonnegative() }),
  z.object({ subject: z.string(), tenant: z.string(), kind: z.literal("administrator") }),
])

export function decodeGrant(format: Format, raw: unknown): Grant {
  if (format === "role-set") return answer(grant, raw, "Project grants")
  const single = answer(singleGrant, raw, "Membership")
  return { tenant: single.tenant, subject: single.subject,
    roles: [single.kind === "worker" ? "worker:" + single.roleIndex : "administrator"] }
}

export function roleType(role: string) {
  return role === "administrator" ? "administrator" : "worker"
}

// Never project away a required grant to make a single-role account fit.
// If the interface cannot encode it, deliver the complete grant to the client.
export function encodeGrant(format: Format, membership: Grant) {
  if (format === "role-set" || membership.roles.length !== 1) return membership
  const [role] = membership.roles
  const kind = roleType(role!)
  return { tenant: membership.tenant, subject: membership.subject, kind,
    ...kind === "worker" && { roleIndex: Number(role!.split(":")[1]) } }
}

export function accountWire(format: Format, user: User) {
  const grants = user.authority.memberships
  const kinds = new Set(grants.flatMap(m => m.roles.map(roleType)))
  if (format === "role-set" || kinds.size > 1 || grants.some(m => m.roles.length !== 1)) return user
  const kind = [...kinds][0] ?? "worker"
  return { ...user, authority: { kind, memberships: grants.map(g => encodeGrant(format, g)) } }
}
