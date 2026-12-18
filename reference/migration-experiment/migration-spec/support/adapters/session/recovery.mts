import { nativeAdapter } from "../ios.mts"
import { recovery } from "../../contracts/session.mts"

export default nativeAdapter(recovery, "Session")
