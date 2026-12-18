import { nativeAdapter } from "../ios.mts"
import { acquisition } from "../../contracts/session.mts"

export default nativeAdapter(acquisition, "Session")
