import { nativeAdapter } from "../ios.mts"
import { workspaceSwitchRetention } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(workspaceSwitchRetention, "Regression")
