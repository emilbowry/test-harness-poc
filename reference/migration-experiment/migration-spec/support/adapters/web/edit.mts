import { z } from "zod"
import { edit, patch } from "../../contracts/edit.mts"
import { answer, Failure } from "../../interfaces.mts"
import { administration } from "./accounts.mts"
import { browserAdapter, signIn } from "./browser.mts"

const changes = z.object({ tag: z.literal("setRoles"), roles: z.array(z.string()),
  expectedRoles: z.array(z.string()).optional() })

export default browserAdapter(edit, (input, load) => {
  const writes: z.infer<typeof patch>[] = []
  const service = administration(load, input, ({ method, body, path }) => {
    if (method !== "PATCH") return
    const [, project, subject] = path.match(/^\/tenants\/([^/]+)\/memberships\/([^/]+)$/) ?? []
    if (!project || !subject) throw new Failure("Unexpected membership destination " + path)
    const request = answer(changes, body, "Role change")
    writes.push({ project, subject: decodeURIComponent(subject), roles: request.roles, original: request.expectedRoles })
    return Response.json({ membership: { tenant: project, subject, roles: request.roles } })
  })
  return { ...service, writes }
}, async (input, app, { writes }) => {
  const { page } = app
  await signIn(app, input.account.email, input.password)
  const row = page.getByTestId("account_user_row").filter({ hasText: input.target.subject + "@example.test" })
  await row.waitFor()
  const summary = row.locator("summary")
  if (await summary.isVisible()) await summary.click()
  await row.getByTestId("account_user_row_change_role").getByRole("button").click()
  const choice = page.locator('fieldset [role="checkbox"][name="' + input.toggle + '"]')
  await choice.waitFor()
  await app.shot("01-before")
  if (await choice.isEnabled()) await choice.click()
  const selected = await page.locator('fieldset [aria-checked="true"]:visible')
    .evaluateAll(checked => checked.map(c => c.getAttribute("name") ?? ""))
  await app.shot("02-after")
  const save = page.getByRole("button", { name: /^save roles$/i })
  const canSave = await save.isEnabled()
  if (canSave) {
    const sent = page.waitForResponse(response => response.request().method() === "PATCH")
    await Promise.all([sent, save.click()])
  }
  return { writes, canSave, selected }
})
