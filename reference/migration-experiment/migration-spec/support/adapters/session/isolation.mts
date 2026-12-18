import { nativeAdapter } from "../ios.mts"
import { isolation } from "../../contracts/session.mts"

export default nativeAdapter(isolation, "Session")
