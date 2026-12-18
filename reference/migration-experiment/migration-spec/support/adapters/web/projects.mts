import type { Locator, Page } from "playwright-core"
import { availableProjects } from "../../contracts/admin.mts"
import { Failure } from "../../interfaces.mts"
import { administration } from "./accounts.mts"
import { browserAdapter, menu, signIn, type BrowserSession } from "./browser.mts"

const reportPath = /^\/projects\/([^/]+)\/administrative\/archives$/

async function choices(page: Page, selector: Locator, shot: () => Promise<void>) {
  const list = await menu(page, selector)
  await shot()
  const available: string[] = []
  for (const option of await list.all()) {
    if (await option.isEnabled()) available.push((await option.innerText()).trim())
  }
  await selector.click()
  return available
}

async function exercise(app: BrowserSession, selector: Locator, label: string) {
  const labels = await choices(app.page, selector, () => app.shot(label))
  const selected: string[] = []
  for (const name of labels) {
    const options = await menu(app.page, selector)
    const option = options.filter({ hasText: name })
    if (await option.count() !== 1) throw new Failure("Ambiguous choice " + name)
    await option.click()
    selected.push((await selector.innerText()).trim())
  }
  return { labels, selected }
}

export default browserAdapter(availableProjects,
  (input, load) => administration(load, input, ({ path }) => reportPath.test(path)
    ? Response.json({ archives: [], configurations: [], next_cursor: null }) : undefined),
  async (input, app, services) => {
    const { page } = app
    const projectId = (name: string) => {
      const ids = Object.keys(input.projects).filter(id => input.projects[id] === name || id === name)
      if (ids.length !== 1) throw new Failure("Unidentified project choice " + name)
      return ids[0]!
    }
    await signIn(app, input.account.email, input.password, input.previous)
    const create = page.getByTestId("create-account-button").getByRole("button")
    await create.waitFor()
    await app.shot("01-accounts")
    const filter = page.getByTestId("accounts_table_project_filter").getByRole("combobox")
    const account = await filter.isVisible() ? await exercise(app, filter, "02-options") : undefined
    await create.click()
    await page.locator("#accounts_invite_email").waitFor()
    const picker = page.getByTestId("accounts_active_project_select").getByRole("combobox")
    const invitation = await picker.isVisible()
      ? (await exercise(app, picker, "03-invitation")).labels
      : [await page.locator("#accounts_active_project").inputValue()]
    const offered = (account?.labels ?? invitation).map(projectId)
    const selected = (account?.selected ?? invitation).map(projectId)

    const start = services.requests.length
    const opened = () => services.requests.slice(start).flatMap(({ path }) => {
      const id = reportPath.exec(path)?.[1]
      return id ? [decodeURIComponent(id)] : []
    })
    await app.open("/reports")
    await page.getByTestId("archive-reports").waitFor()
    await page.getByTestId("archives-empty").waitFor()
    const scope = page.getByTestId("project_scope_bar").getByRole("combobox")
    const shell = await scope.isVisible() ? await exercise(app, scope, "04-reports") : undefined
    await page.getByTestId("archives-empty").waitFor()
    await app.shot("05-active")
    return { offered, selected, invitation: invitation.map(projectId),
      reports: shell ? shell.labels.map(projectId) : opened(), opened: opened() }
  })
