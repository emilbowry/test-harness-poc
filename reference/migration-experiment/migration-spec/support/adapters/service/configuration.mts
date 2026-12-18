import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import { configurationAccess } from "../../contracts/directory.mts"
import { answer, callable, pending } from "../../interfaces.mts"
import { directory, establishMixed, event, policy, response, tables } from "./directory.mts"

const delivery = z.object({ configuration: z.object({ entryId: z.string() }) })

export default defineAdapter(configurationAccess, async (input, load) => {
  const data = directory(input, load.accountFormat())
  establishMixed(input, load)
  const api = load()
  const { project } = input
  const publicationId = "a".repeat(64)
  const configuration = {
    configuration_id: publicationId, views: [], kinds: ["Project"], workConfigurations: {},
    semanticNames: { Project: "Project", [project]: project },
    entities: [
      { id: "type", category: "type", kind: "Project", children: [] },
      { id: project, category: "term", kind: "Project", typeId: "type", nominal_id: project, children: [] },
    ],
  }
  const download = api.fn("download")({
    authorizeRoot: callable(api.fn("authority")(data, tables), "Configuration authority"),
    store: { async readCurrent() { return { head: { publicationId }, candidate: { configuration } } } },
  })
  const gateway = callable(api.fn("gateway")(callable(download, "Root download"), policy), "Gateway")
  const request = event(input.account.subject, "/configuration/roots/" + project, { rootId: project })
  const result = answer(response, await pending(gateway(request), "Download"), "Response")
  const decoded = delivery.safeParse(JSON.parse(result.body))
  return { status: result.statusCode, root: decoded.success ? decoded.data.configuration.entryId : null }
})
