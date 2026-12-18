import { nativeAdapter } from "../ios.mts"
import { offlineWorkHistoryTransitions } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(offlineWorkHistoryTransitions, "Regression")
