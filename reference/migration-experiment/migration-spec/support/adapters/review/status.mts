import { defineAdapter } from "../../adapter.mts"
import { reviewStatus } from "../../contracts/review.mts"
import { review } from "./service.mts"

export default defineAdapter(reviewStatus, async (input, load) => {
  const service = review(load, input)
  const { current, reviewers: [author, reviewer], original, change, includeVersion } = input
  service.archive.seed(current, false)
  const baseline = await service.read(current)
  if (baseline.summary.status !== original) {
    await service.write(current, author, original, baseline.summary.version)
  }
  const before = (await service.read(current, reviewer)).summary
  const reply = await service.write(current, reviewer, change, includeVersion ? before.version : undefined)
  const after = (await service.read(current, author)).summary
  return { before, accepted: reply.code >= 200 && reply.code < 300, after }
})
