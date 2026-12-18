import { nativeAdapter } from "../ios.mts"
import { runtimeEndpoint } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(runtimeEndpoint, "Core")
