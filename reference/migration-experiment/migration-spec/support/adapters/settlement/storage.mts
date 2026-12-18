import type { Operations } from "../../production.mts"
import type { Setup } from "../../contracts/settlement.mts"
import { instance } from "../service/runtime.mts"

type Put = { key: string, bytes: Uint8Array }
export function storage(load: Operations, input: Setup) {
  const files = new Map<string, { bytes: Uint8Array, etag: string }>()
  let version = 0
  const put = async ({ key, bytes }: Put) => {
    files.set(key, { bytes: Uint8Array.from(bytes), etag: String(++version) })
  }
  const objects = {
    put, getIfPresent: async (key: string) => files.get(key)?.bytes ?? null,
    contains: async (key: string) => files.has(key),
    getWithTagIfPresent: async (key: string) => files.get(key) ?? null,
    keysUnder: async (prefix: string) => [...files.keys()].filter(key => key.startsWith(prefix)),
    putIfUnchanged: async (request: Put, tag: string | null) => {
      if ((files.get(request.key)?.etag ?? null) !== tag) return false
      await put(request)
      return true
    },
  }
  const api = load()
  const reopen = () => {
    const archive = instance(api.value("archives"), objects, async () => input.stages.length)
    return { archive, cold: instance(api.value("cold"), archive) }
  }
  const roles = input.stages.map((_, index) => "role-" + index)
  const names = Object.fromEntries(roles.map((role, i) => [role, input.stages[i]]))
  const configuration = async () => ({
    roles, semanticNames: { ...names, [input.asset]: input.label },
    dispatchKind: "Unit", entities: [
      { id: "unit", category: "type", kind: "Unit", children: [] },
      { id: input.asset, nominal_id: input.asset, category: "term", typeId: "unit", children: [] },
    ],
  })
  return { ...reopen(), reopen, configuration,
    hotBuffer: { drained: async () => false },
    observation: { publish: async () => {}, admit: async () => {} } }
}
export const node = (name: string) => ({ node: name, meta_data: { severity: "low", location: "n/a", views: [] } })
export const datum = (id: string, createdAt: string, delta: number, createdBy: string) => ({
  id, createdAt, delta, createdBy, note: null, witness: createdBy + "@example.test", photos: [],
})
