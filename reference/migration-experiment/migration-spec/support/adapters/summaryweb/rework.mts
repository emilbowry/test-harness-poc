import { rework } from "../../contracts/summaryweb.mts"
import { summary, count, details } from "./screen.mts"

export default summary(rework, async ({ page }) => {
  const items = await details(page, "Snag Bounce-Back Rate")
  const windows = await details(page, "Verification Window Fail Rate")
  const [returned, verified] = items.match(/(\d+) of (\d+)/)?.slice(1) ?? []
  const [failedChecks, checks] = windows.match(/(\d+) of (\d+)/)?.slice(1) ?? []
  return { returned: count(returned), verified: count(verified), failedChecks: count(failedChecks), checks: count(checks) }
})
