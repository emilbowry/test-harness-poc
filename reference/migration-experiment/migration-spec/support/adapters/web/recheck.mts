import { recheck } from "../../contracts/admin.mts"
import { accountWire } from "../wire.mts"
import { administration, createButton, deniedPanel, scoped } from "./accounts.mts"
import { browserAdapter, signIn } from "./browser.mts"

export default browserAdapter(recheck, (input, load) => {
  const account = { granted: false, reads: 0 }
  const service = administration(load, input, ({ path }) => {
    if (path !== "/me") return
    account.reads++
    if (account.granted) return
    if (input.initial === "forbidden") return Response.json({}, { status: 403 })
    const memberships = input.initial === "empty" ? [] : input.account.authority.memberships.slice(1)
    return Response.json(accountWire(load.accountFormat(), { ...input.account, authority: { kind: "tenant", memberships } }))
  })
  return { ...service, account }
}, async (input, app, { requests, signIns, account }) => {
  const { page } = app
  await signIn(app, input.account.email, input.password)
  await page.locator(deniedPanel).waitFor()
  const denied = !await page.locator(createButton).isVisible() && !scoped(requests).length
  await app.shot("01-denied")
  const before = account.reads
  account.granted = true
  await page.getByRole("button", { name: /check access again/i }).click()
  await page.locator(createButton).waitFor()
  await page.locator('[data-testid="account_user_row"]').first().waitFor()
  await app.shot("02-granted")
  return { denied, signIns, before, after: account.reads,
    admitted: !await page.locator(deniedPanel).isVisible(), projects: scoped(requests) }
})
