import type { Page } from "playwright-core"
import { z } from "zod"
import { decodeGrant, encodeGrant } from "../wire.mts"
import { invitation, type Invitation } from "../../contracts/invitation.mts"
import { answer, Failure } from "../../interfaces.mts"
import { administration, createButton, invitationPicker, inviteEmail, rosterPath } from "./accounts.mts"
import { browserAdapter, menu, signIn } from "./browser.mts"

const legacyPicker = '[data-testid="accounts_invite_role_select"] [role="combobox"]'
const username = "#accounts_invite_username"
const create = z.object({ email: z.string(), username: z.string().optional(), roles: z.array(z.string()) })

function roleFor(input: Invitation, label: string) {
  const stage = input.stages.find(s => label === s.label || label.startsWith(s.label + " ("))
  return stage ? "worker:" + stage.index : label === "Administrator" ? "administrator" : label
}

async function controls(page: Page, input: Invitation) {
  const buttons = page.locator('fieldset [role="checkbox"]:visible')
  const descriptions = await buttons.evaluateAll(elements => elements.map(button => ({
    label: button.parentElement?.querySelector("label")?.textContent?.trim() ?? "",
    checked: button.getAttribute("aria-checked") === "true",
  })))
  return descriptions.map(({ label, checked }, i) => ({ checked, role: roleFor(input, label), button: buttons.nth(i) }))
}

async function read(page: Page, input: Invitation) {
  const roles = (await controls(page, input)).filter(c => c.checked).map(c => c.role)
  const single = page.locator(legacyPicker)
  if (await single.isVisible()) roles.push(roleFor(input, (await single.innerText()).trim()))
  return { roles, email: await page.locator(inviteEmail).inputValue(),
    username: await page.locator(username).isVisible() ? await page.locator(username).inputValue() : "",
    canSend: await page.getByTestId("invite-submit-button").isEnabled() }
}

async function toggle(page: Page, input: Invitation, role: string) {
  const picker = page.locator(legacyPicker)
  if (await picker.isVisible()) {
    const options = await menu(page, picker)
    await options.and(page.getByTestId("select_option_" + role)).click()
    return
  }
  const choice = (await controls(page, input)).find(c => c.role === role)
  if (!choice) throw new Failure("No invitation choice for " + role)
  if (await choice.button.isEnabled()) await choice.button.click()
}

// Control only the browser's idle scheduler and clock. The application's
// callback must request and reconcile its own refresh.
async function deferIdle(page: Page) {
  await page.clock.install()
  await page.addInitScript(() => {
    const callbacks = new Map<number, IdleRequestCallback>()
    let id = 0
    window.requestIdleCallback = callback => { callbacks.set(++id, callback); return id }
    window.cancelIdleCallback = handle => { callbacks.delete(handle) }
    window.addEventListener("browser-idle", () => {
      const pending = [...callbacks.values()]
      callbacks.clear()
      for (const run of pending) run({ didTimeout: false, timeRemaining: () => 50 })
    })
  })
}

export default browserAdapter(invitation, (input, load) => {
  const format = load.accountFormat()
  const posts: (z.infer<typeof create> & { project: string })[] = []
  const fault = { outage: input.action === "cold", reads: 0 }
  const service = administration(load, input, request => {
    const project = request.path.match(rosterPath)?.[1]
    if (!project) return
    if (request.method === "GET" && fault.outage) {
      fault.reads++
      return Response.json({}, { status: 503 })
    }
    if (request.method !== "POST") return
    const body = format === "role-set" ? answer(create, request.body, "Invitation request") : {
      email: answer(z.object({ email: z.string() }), request.body, "Invitation").email,
      roles: decodeGrant(format, { ...answer(z.record(z.string(), z.unknown()), request.body, "Invitation"),
        subject: "created-account", tenant: project }).roles,
    }
    posts.push({ project, ...body })
    if (input.action === "reject" && posts.length === 1) return Response.json({}, { status: 409 })
    return Response.json({ membership: encodeGrant(format, { tenant: project, subject: "created-account", roles: body.roles }) })
  })
  return { ...service, posts, fault }
}, async (input, app, { posts, fault }) => {
  const { page } = app
  if (input.action === "outage" || input.action === "retained") await deferIdle(page)
  await signIn(app, input.account.email, input.password)
  const createAccount = page.locator(createButton)
  const send = page.getByTestId("invite-submit-button")
  const email = page.locator(inviteEmail)
  const submit = async () => {
    const response = page.waitForResponse(r => r.request().method() === "POST" && rosterPath.test(new URL(r.url()).pathname))
    await Promise.all([response, send.click()])
  }
  await createAccount.click()
  await email.waitFor()
  const opened = await read(page, input)
  await email.fill(input.email)
  if (input.username) await page.locator(username).fill(input.username)
  const initial = await read(page, input)
  if (input.action === "empty") {
    if (initial.canSend) await send.click()
    return { opened, initial, chosen: initial, during: null, after: null, postCountDuringFailure: 0,
      posts, emptyPosts: posts.length, failedReads: fault.reads }
  }
  const emptyPosts = posts.length
  for (const role of input.selection) await toggle(page, input, role)
  const chosen = await read(page, input)
  await app.shot("01-draft")
  let during = null
  let after = null
  let postCountDuringFailure = 0
  switch (input.action) {
    case "same": case "change": case "retain-name": {
      const target = input.action === "same" ? input.project : input.other
      const options = await menu(page, page.locator(invitationPicker))
      await options.filter({ hasText: input.projects[target]! }).click()
      after = await read(page, input)
      break
    }
    case "limit":
      await toggle(page, input, input.selection[0]!)
      during = await read(page, input)
      await toggle(page, input, input.selection.at(-1)!)
      after = await read(page, input)
      break
    case "invalid":
      if (chosen.canSend) await send.click()
      break
    case "retained": case "outage": {
      fault.outage = true
      const failed = page.waitForResponse(r => r.status() === 503 && rosterPath.test(new URL(r.url()).pathname))
      await page.clock.fastForward(61_000)
      await page.evaluate(() => window.dispatchEvent(new Event("browser-idle")))
      await failed
      if (input.action === "retained") {
        during = await read(page, input)
        await submit()
        break
      }
      const retry = page.getByRole("button", { name: /retry accounts/i }).first()
      await retry.waitFor()
      during = await read(page, input)
      await app.shot("02-failed-refresh")
      if (during.canSend) await send.click()
      postCountDuringFailure = posts.length
      fault.outage = false
      await retry.click()
      await retry.waitFor({ state: "hidden" })
      await send.and(page.locator(":enabled")).waitFor()
      after = await read(page, input)
      await app.shot("03-recovery")
      await submit()
      break
    }
    case "reject":
      await submit()
      await page.getByTestId("invite-feedback").first().waitFor()
      during = await read(page, input)
      await submit()
      await page.getByTestId("invite-feedback").filter({ hasText: input.email.trim() }).first().waitFor()
      if (!await email.isVisible()) await createAccount.click()
      await email.waitFor()
      after = await read(page, input)
      break
    default:
      await submit()
  }
  return { posts, opened, initial, chosen, during, after, failedReads: fault.reads, emptyPosts, postCountDuringFailure }
})
