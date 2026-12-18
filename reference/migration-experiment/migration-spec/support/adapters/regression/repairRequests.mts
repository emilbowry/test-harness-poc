import { nativeAdapter } from "../ios.mts"
import { repairRequests } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(repairRequests, "Regression")
