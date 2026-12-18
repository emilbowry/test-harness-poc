import type { Page } from "playwright-core"
import { firstPassword } from "../../contracts/password.mts"
import { browserAdapter, signIn } from "./browser.mts"
import { provider } from "./provider.mts"

async function loginReady(page: Page) {
  const card = page.getByTestId("login_card")
  const input = card.locator('input[name="email"]')
  await input.waitFor()
  return await input.isEditable() && await card.locator('button[type="submit"]').isEnabled()
}

async function canResume(page: Page) {
  const submit = page.getByTestId("set-password-button")
  await submit.or(page.getByTestId("login_card")).first().waitFor()
  return await submit.isVisible() && await submit.isEnabled()
}

export default browserAdapter(firstPassword, input =>
  provider(input.principal, input.claims, () => Response.json({}, { status: 403 }), input, input.action === "expired"),
  async (input, app, service) => {
    const { page } = app
    const { action } = input
    const submit = page.getByTestId("set-password-button")
    const recover = page.getByTestId("set-password-recovery")
    const complete = async () => {
      await page.locator("#new-password").fill(input.replacement)
      await page.locator("#confirm-password").fill(input.replacement)
      const submitted = page.waitForResponse(r => r.request().method() === "POST" &&
        r.request().headers()["x-amz-target"]?.endsWith(".RespondToAuthChallenge") === true)
      await Promise.all([submitted, submit.click()])
    }
    let confirmation: string | null = null
    let login = false
    let resumable = false
    if (action === "absent") {
      await app.open("/set-password")
    } else {
      await signIn(app, input.identifier, input.temporary)
      await submit.waitFor()
      await app.shot("01-challenge")
      for (let i = 0; i < input.reloads; i++) {
        await page.reload({ waitUntil: "domcontentloaded" })
        await submit.waitFor()
        await app.shot("02-restored-" + i)
      }
    }
    if (action === "abandon") {
      await recover.click()
      login = await loginReady(page)
      await app.open("/set-password")
      resumable = await canResume(page)
    } else if (action === "otherTab") {
      const other = await page.context().newPage()
      await other.goto(new URL("/set-password", page.url()).href)
      resumable = await canResume(other)
      await other.close()
      await complete()
    } else {
      if (action !== "absent") await complete()
      if (action === "absent" || action === "expired") {
        await page.getByTestId("set-password-unavailable").waitFor()
        await recover.click()
        login = await loginReady(page)
      } else if (action !== "submit") {
        confirmation = await page.getByTestId("signed-in-banner").locator("strong").innerText()
        await app.shot("03-confirmation")
        if (action === "continue") {
          await page.getByTestId("signed-in-continue").click()
          login = await loginReady(page)
        } else if (action === "protected") {
          await app.open("/accounts")
          login = await loginReady(page)
        }
      }
    }
    return { signIns: service.signIns, submissions: service.submissions, confirmation,
      loginReady: login, resumable,
      protectedRequests: service.requests.filter(r => r.headers.has("Authorization")).map(r => r.path) }
  })
