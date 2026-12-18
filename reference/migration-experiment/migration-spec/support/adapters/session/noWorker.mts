import { nativeAdapter } from "../ios.mts"
import { noWorker } from "../../contracts/session.mts"

export default nativeAdapter(noWorker, "Session")
