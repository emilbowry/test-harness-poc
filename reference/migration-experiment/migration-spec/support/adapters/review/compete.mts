import { defineAdapter } from "../../adapter.mts"
import { compete } from "../../contracts/review.mts"
import { review } from "./service.mts"

export default defineAdapter(compete, async (input, load) => {
  const service = review(load, input)
  const { current, first, reviewers, changes } = input
  service.archive.seed(current, false)
  if (first) await service.write(current, reviewers[0], first, (await service.read(current)).summary.version)
  const reads = await Promise.all(reviewers.map(who => service.read(current, who)))
  const results = await Promise.all(reads.map((read, i) =>
    service.write(current, reviewers[i]!, changes[i]!, read.summary.version)))
  return { accepted: results.map(r => r.code >= 200 && r.code < 300),
    conflicts: results.map(r => r.code === 409), after: await service.read(current) }
})
