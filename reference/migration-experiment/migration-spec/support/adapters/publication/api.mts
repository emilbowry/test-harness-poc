import type { Operations } from "../../production.mts"
import { event } from "../service/directory.mts"
import { route } from "../service/route.mts"

export function api(load: Operations, project: string, configuration?: { configuration_id: string },
  files = new Map<string, Uint8Array>()) {
  const ops = load()
  const send = route(ops.fn("gateway"), ops.fn("handler")({
    authorize: async () => {},
    configuration: { read: async (id: string) => id === configuration?.configuration_id ? configuration : null },
    now: () => new Date(),
    objects: {
      getIfPresent: async (key: string) => files.get(key) ?? null,
      keysUnder: async (prefix: string) => [...files.keys()].filter(key => key.startsWith(prefix)),
      putIfUnchanged: async ({ key, bytes }: { key: string, bytes: Uint8Array }, tag: string | null) => {
        if (tag !== null || files.has(key)) return false
        files.set(key, Uint8Array.from(bytes))
        return true
      },
      presignGet: async ({ key }: { key: string }) => "https://media.example.test/" + key,
    },
  }))
  const base = "/projects/" + project + "/"
  const params = { pid: project }
  return {
    files,
    put: (picture: string, digest: string) => send({
      ...event("author", base + "inspection-template-reference-media/" + digest, { ...params, digest },
        ["worker:0"], undefined, "PUT"), isBase64Encoded: true, body: picture,
    }),
    publish: (submission: unknown) => send(event("author", base + "inspection-templates", params, ["worker:0"], submission)),
    read: (scope: unknown, versionId?: string) => send({
      ...event("reader", base + "inspection-templates", params, ["worker:0"]),
      queryStringParameters: { scope: JSON.stringify(scope), ...versionId !== undefined && { versionId } },
    }),
  }
}
