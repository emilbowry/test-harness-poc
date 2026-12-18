import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { work } from "../../contracts/work.mts"
import { answer, callable, pending } from "../../interfaces.mts"
import { directory, establishMixed, event, policy, tables } from "./directory.mts"

const rows = z.looseObject({
  datums: z.array(z.looseObject({ id: z.string(), createdBy: z.string(), witness: z.string().optional() })),
})
const checkout = z.object({ roleIndex: z.int().optional() })
const rejection = z.object({ statusCode: z.int() })

export default defineAdapter(work, async (input, load) => {
  const data = directory(input, load.accountFormat())
  establishMixed(input, load)
  const api = load()
  const subject = input.account.subject
  const storage = new Map<string, z.infer<typeof rows>>()
  type Step = z.infer<typeof work.output>[number]
  const results: Step[] = []
  let writes: Step["writes"] = []
  const handler = api.fn("receive")({
    tenantIssuer: tables.tenantIssuer,
    resolveProject: callable(api.fn("membership")(data, tables), "Worker authority"),
    accountDetails: callable(api.fn("profile")(data, tables), "Account details"),
    hot: {
      async readRows(project: string, workflow: string) {
        return storage.get(project + "/" + workflow) ?? { nodes: [], relations: [], datums: [], holdings: [],
          configurationId: "configuration", members: [subject] }
      },
      async sync(project: string, workflow: string, value: unknown, worker: unknown) {
        const packet = answer(rows, value, "Workflow write")
        const stage = load.accountFormat() === "role-set" && worker ? answer(checkout, worker, "Checkout").roleIndex ?? null : null
        storage.set(project + "/" + workflow, structuredClone(packet))
        for (const datum of packet.datums) {
          writes.push({ id: datum.id, author: datum.createdBy, witness: datum.witness ?? null, stage })
        }
        return { publication: { projectId: project, workflowId: workflow, rows: packet } }
      },
    },
    observation: { async admit() {} },
  })
  const submit = callable(api.fn("gateway")(callable(handler, "Work submission"), policy), "Gateway")
  for (const action of input.actions) {
    writes = []
    const { project } = input
    const body = {
      nodes: [{ node: project, meta_data: { views: [], severity: "low", location: "n/a" } }], relations: [],
      holdings: [{ node: project, datum: action.datum }],
      datums: [{ id: action.datum, createdAt: action.createdAt, createdBy: action.author,
        note: action.note, photos: [], delta: 0 }],
    }
    const request = event(subject, "/projects/" + project + "/workflows/" + action.workflow + "/sync",
      { pid: project, workflowId: action.workflow }, action.selected, body)
    const response = await pending(submit(request), "Work submission")
    const status = response === undefined ? null : answer(rejection, response, "Submission response").statusCode
    const stored = storage.get(project + "/" + action.workflow)?.datums.find(d => d.id === action.datum)
    const storedWitness = stored?.witness ?? null
    const stamp = storedWitness?.match(/^(.+) \((worker:[0-9]+)\)$/)
    const identity = stamp ? { email: stamp[1]!, role: stamp[2]! } : null
    results.push({ status, writes, storedWitness, identity })
  }
  return results
})
