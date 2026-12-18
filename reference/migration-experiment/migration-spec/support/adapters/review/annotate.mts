import { defineAdapter } from "../../adapter.mts"
import { annotate } from "../../contracts/review.mts"
import { review } from "./service.mts"

export default defineAdapter(annotate, async (input, load) => {
  const service = review(load, input)
  service.archive.seed(input.past, true)
  service.archive.seed(input.current, false)
  const result = await service.pin(input.pin, input.text)
  return { accepted: result.code >= 200 && result.code < 300, after: await service.read(input.past, input.reviewers[1]),
    evidenceChanged: service.archive.changed() }
})
