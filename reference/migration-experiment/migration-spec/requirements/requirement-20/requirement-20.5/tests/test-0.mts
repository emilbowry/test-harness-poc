import { defineTest } from "../../../../support/specification.mts"
import { filteredSurface } from "../../../../support/contracts/androidExport.mts"
import { unfilteredExports } from "../../../../support/fixtures/androidExport.mts"
import { currentWork } from "../../../../support/assertions/currentWork.mts"

export default defineTest(filteredSurface, unfilteredExports, ({ input }, observed) => {
  currentWork(input, observed)
})
