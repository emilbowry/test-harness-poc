import { nativeAdapter } from "../ios.mts"
import { foreground } from "../../contracts/session.mts"

export default nativeAdapter(foreground, "Session")
