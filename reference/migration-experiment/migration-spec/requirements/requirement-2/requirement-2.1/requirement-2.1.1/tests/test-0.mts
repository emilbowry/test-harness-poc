import { defineTest } from "../../../../../support/specification.mts"
import { hierarchy } from "../../../../../support/contracts/summaryweb.mts"
import { separateFleets } from "../../../../../support/fixtures/summaryweb.mts"
import { visible } from "../../../../../support/assertions/visible.mts"

export default defineTest(hierarchy, separateFleets, ({ input }, result) => {
  const { cycles } = input.report
  visible(result.before, cycles)
  visible(result.excluded, cycles.filter(cycle => cycle.branch !== input.fleet || cycle.asset !== input.asset))
  visible(result.restored, cycles)
})
