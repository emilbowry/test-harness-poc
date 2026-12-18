import { nativeAdapter } from "../ios.mts"
import { observationReconnect } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(observationReconnect, "Regression")
