import { review } from "../../contracts/archiveweb.mts"
import { browserAdapter } from "../web/browser.mts"
import { open, services } from "./ui.mts"

export default browserAdapter(review, (input, load) => services(input, load, (request, api) => {
    const match = request.path.match(/^\/projects\/([^/]+)\/administrative\/archives\/([^/]+)\/review$/)
    if (!match) return
    const completedAt = request.query.get("completedAt")
    const index = api.cycles.findIndex(entry => entry.workflow === decodeURIComponent(match[2]!) &&
      entry.cycle.completed === completedAt && decodeURIComponent(match[1]!) === input.report.project)
    const review = input.reviews[index]
    if (!review) return Response.json({}, { status: 404 })
    const author = { subject: input.account.subject, issuer: input.account.issuer }
    return Response.json({
      workflowId: api.cycles[index]!.workflow, completedAt,
      summary: { status: review.status, version: 1, updatedAt: completedAt, updatedBy: author },
      comments: [{ id: "qa-" + index, text: review.comment, pin: null, author, createdAt: completedAt }], nextCursor: null,
    })
  }),
  async (input, app) => {
    await open(input, app)
    const review = app.page.getByRole("region", { name: "Internal QA Review" })
    const status = await review.getByRole("combobox", { name: "QA status" }).inputValue()
    const comments = review.getByRole("list", { name: "Internal QA comments" })
    await comments.waitFor()
    return { status, comments: await comments.getByRole("listitem").allInnerTexts() }
  })
