import { defineAdapter } from "../../adapter.mts"
import { repeat } from "../../contracts/review.mts"
import { review } from "./service.mts"

export default defineAdapter(repeat, async (input, load) => {
  const service = review(load, input)
  service.archive.seed(input.past, false)
  const initial = await service.read(input.past)
  await service.write(input.past, input.reviewers[0], input.status, initial.summary.version)
  const before = await service.read(input.past)
  service.archive.seed(input.past, true)
  service.archive.seed(input.current, false)
  return { before, previous: await service.read(input.past), latest: await service.read(input.current) }
})
