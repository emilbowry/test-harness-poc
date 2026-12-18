import type { Workspace } from "../../contracts/admin.mts"
import type { Report } from "../../contracts/reportdata.mts"
import type { Operations } from "../../production.mts"
import { administration } from "../web/accounts.mts"
import { signIn, type BrowserSession } from "../web/browser.mts"
import { reportApi } from "../reportdata/api.mts"

export async function visit(input: Workspace, app: BrowserSession, path: string) {
  await signIn(app, input.account.email, input.password)
  await app.page.getByTestId("create-account-button").waitFor()
  await app.open(path)
}
export function reports(input: Workspace & { report: Report }, load: Operations) {
  const api = reportApi(load, input.report)
  return { ...administration(load, input, request => api.respond(request)), cycles: api.cycles }
}
