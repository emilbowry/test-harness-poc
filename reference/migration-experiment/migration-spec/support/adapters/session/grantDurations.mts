import { nativeAdapter } from "../ios.mts"
import { grantDurations } from "../../contracts/session.mts"

export default nativeAdapter(grantDurations, "Session")
