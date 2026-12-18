import { nativeAdapter } from "../ios.mts"
import { retiredWorkspace } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(retiredWorkspace, "Regression")
