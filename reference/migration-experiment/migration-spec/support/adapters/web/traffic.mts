import { adminTraffic } from "../../contracts/admin.mts"
import { administration, createButton, rosterPath } from "./accounts.mts"
import { browserAdapter, signIn } from "./browser.mts"

export default browserAdapter(adminTraffic, (input, load) => {
  let retried = false
  return administration(load, input, ({ path }) => {
    if (!retried && ((input.retry === "discovery" && path === "/me") ||
      (input.retry === "project" && rosterPath.test(path)))) {
      retried = true
      return Response.json({}, { status: 401 })
    }
    return
  })
}, async (input, app, { requests }) => {
  await signIn(app, input.account.email, input.password)
  await app.page.locator(createButton).waitFor()
  await app.page.locator('[data-testid="account_user_row"]').first().waitFor()
  return requests.map(({ path, headers }) => ({
    path, role: headers.get("X-Visaris-Active-Role"), authenticated: headers.has("Authorization"),
  }))
})
