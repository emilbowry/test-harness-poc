import { chromium, errors, type Browser, type Locator, type Page, type Route } from "playwright-core"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import type { Contract } from "../../specification.mts"
import { Blocked, Failure, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"

const origin = "https://admin.example.test"
const cors = { "access-control-allow-origin": origin, "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,PATCH,OPTIONS" }

async function routeRequest(route: Route, app: ReturnType<Operations["application"]>, http: typeof fetch) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin === origin) {
    const source = app.raw(url)
    if (source !== undefined) return route.fulfill({ contentType: "text/javascript", body: source })
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: app.page })
    if (url.pathname === app.path) return route.fulfill({ contentType: "text/javascript", path: app.script })
    if (url.pathname === "/app.css") return route.fulfill({ contentType: "text/css", path: app.css })
    return route.fulfill({ status: 404 })
  }
  if (request.method() === "OPTIONS") {
    return route.fulfill({ status: 204, headers: { ...cors,
      "access-control-allow-headers": request.headers()["access-control-request-headers"] ?? "*" } })
  }
  const response = await http(url.href, { method: request.method(), headers: await request.allHeaders(),
    body: request.postData() })
  return route.fulfill({ status: response.status, headers: { ...Object.fromEntries(response.headers), ...cors },
    body: Buffer.from(await response.arrayBuffer()) })
}

export interface BrowserSession {
  page: Page
  open: (path: string) => Promise<void>
  shot: (label: string) => Promise<void>
}

type Setup = { http: typeof fetch, verify: () => void }
export function browserAdapter<I, O, S extends Setup>(
  contract: Contract<I, O>,
  service: (input: I, load: Operations) => S,
  observe: (input: I, app: BrowserSession, services: S) => Promise<O>,
) {
  return async (name: string, inputs: unknown[], load: Operations) => {
    const app = load.application("start", "document")
    let browser: Browser
    try {
      browser = await chromium.launch({
        channel: process.platform === "darwin" ? "chrome" : undefined,
        headless: process.env.MIGRATION_WEB_HEADED !== "1",
        env: { HOME: required("PROJECT_LOCAL_HOME"), TMPDIR: required("TMPDIR"), PATH: process.env.PATH ?? "" },
        args: ["--disable-background-networking", "--disable-sync", "--no-first-run",
          "--host-resolver-rules=MAP * ~NOTFOUND"],
      })
    } catch (error) { throw new Blocked("Browser unavailable", { cause: error }) }
    let index = 0
    const run = defineAdapter(contract, async input => {
      index++
      const services = service(input, load)
      const context = await browser.newContext({ viewport: { width: 1360, height: 920 },
        serviceWorkers: "block", reducedMotion: "reduce", locale: "en-GB" })
      context.setDefaultTimeout(2500)
      let problem: unknown
      context.on("weberror", e => { problem ??= e.error() })
      await context.route("**/*", async route => {
        try { await routeRequest(route, app, services.http) }
        catch (error) {
          if (!route.request().isNavigationRequest() && route.request().failure()) return
          problem ??= error
          await route.abort().catch(() => undefined)
        }
      })
      const page = await context.newPage()
      const open = async (path: string) => { await page.goto(origin + path, { waitUntil: "domcontentloaded" }) }
      const shot = async (label: string) => {
        if (Number(process.env.MIGRATION_CAPTURE_CASE) !== index) return
        const dir = join(required("PROJECT_LOCAL_HOME"), "evidence", required("TEST_REVISION"),
          required("TEST_REQUIREMENT"), String(index))
        mkdirSync(dir, { recursive: true })
        await page.screenshot({ path: join(dir, label + ".png"), animations: "disabled" })
      }
      try {
        return await observe(input, { page, open, shot }, services)
      } catch (error) {
        await shot("error").catch(() => undefined)
        if (error instanceof errors.TimeoutError) {
          const text = await page.locator("body").innerText().catch(() => "")
          const action = error.message.split("\n").find(line => line.includes("waiting for")) ?? error.message.split("\n")[0]
          throw new Failure("Unavailable control on " + new URL(page.url()).pathname + " — " + action?.trim() +
            " — " + text.replace(/\s+/g, " ").slice(0, 210), { cause: error })
        }
        throw error
      } finally {
        await context.close()
        services.verify()
        if (problem) throw problem
      }
    })
    try { return await run(name, inputs, load) } finally { await browser.close() }
  }
}

export async function signIn(app: BrowserSession, identifier: string, password: string, previous?: string | null) {
  const { page } = app
  if (previous) {
    await page.addInitScript(project => {
      if (location.pathname === "/login") sessionStorage.setItem("visaris.activeProjectId", project)
    }, previous)
  }
  await app.open("/login")
  const card = page.getByTestId("login_card")
  await card.locator('input[name="email"]').fill(identifier)
  const next = card.locator('button[type="submit"]')
  if (!await card.locator('input[name="password"]').isVisible()) await next.click()
  await card.locator('input[name="password"]').fill(password)
  await next.click()
}

export async function menu(page: Page, selector: Locator) {
  await selector.click()
  const list = page.getByRole("listbox")
  await list.waitFor({ state: "visible" })
  return list.getByRole("option").filter({ visible: true })
}
