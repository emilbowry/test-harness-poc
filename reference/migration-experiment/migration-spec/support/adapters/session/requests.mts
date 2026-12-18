import { nativeAdapter } from "../ios.mts"
import { requests } from "../../contracts/session.mts"

export default nativeAdapter(requests, "Session")
