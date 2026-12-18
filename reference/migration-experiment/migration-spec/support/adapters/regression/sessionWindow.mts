import { nativeAdapter } from "../ios.mts"
import { sessionWindow } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(sessionWindow, "Core")
