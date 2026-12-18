import { nativeAdapter } from "../ios.mts"
import { leaveRecording } from "../../contracts/annotation.mts"

export default nativeAdapter(leaveRecording, "Annotation")
