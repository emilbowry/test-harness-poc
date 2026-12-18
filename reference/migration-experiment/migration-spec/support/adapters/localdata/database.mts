import { createHash } from "node:crypto"
import { DatabaseSync } from "node:sqlite"
import { z } from "zod"
import { answer } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"

const batch = z.object({ statements: z.array(z.object({
  sql: z.string(), parameters: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
})) })
const texts = z.array(z.string())
const documents = z.array(z.object({ configurationId: z.string(), payload: z.string() }))

// The application owns the schema, queries, transactions requested by the
// library and all state transitions. The adapter supplies its native ports.
export function database<T>(subject: string, load: Operations, run: (api: ReturnType<Operations>) => T): T {
  const db = new DatabaseSync(":memory:")
  const files = new Map<string, string>()
  const media = new Map<string, string>()
  let cached: string | null = null
  const ports = {
    localAccountSubject: subject,
    sqliteBatch(request: unknown) {
      const { statements } = answer(batch, request, "SQLite batch")
      db.exec("BEGIN")
      try {
        const results = statements.map(({ sql, parameters }) => {
          const statement = db.prepare(sql)
          statement.setAllowUnknownNamedParameters(true)
          return { rows: statement.all(parameters) }
        })
        db.exec("COMMIT")
        return { results }
      } catch (error) {
        db.exec("ROLLBACK")
        throw error
      }
    },
    objectPut: (bytes: unknown) => answer(texts, bytes, "Photographs").map(value => {
      const key = createHash("sha256").update(Buffer.from(value, "base64")).digest("hex")
      media.set(key, value)
      return key
    }),
    objectGet: (ids: unknown) => answer(texts, ids, "Photo keys").map(id => media.get(id) ?? null),
    objectContains: (ids: unknown) => answer(texts, ids, "Photo keys").map(id => media.has(id)),
    configurationDocumentsPut: (values: unknown) => answer(documents, values, "Configurations").map(doc => {
      files.set(doc.configurationId, doc.payload)
      return doc.configurationId
    }),
    configurationDocumentsGet: (ids: unknown) => answer(texts, ids, "Configuration keys").map(id => files.get(id) ?? null),
    cachedConfigurationDocumentGet: () => cached,
    cachedConfigurationDocumentPut: (source: string) => { cached = source; return source },
  }
  const previous = new Map(Object.keys(ports).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  Object.assign(globalThis, ports)
  try {
    const api = load(true)
    api.fn("prepare")()
    return run(api)
  } finally {
    for (const name of Object.keys(ports)) {
      const prior = previous.get(name)
      if (prior) Object.defineProperty(globalThis, name, prior)
      else Reflect.deleteProperty(globalThis, name)
    }
    db.close()
  }
}
