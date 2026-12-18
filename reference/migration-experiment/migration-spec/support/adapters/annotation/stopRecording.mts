import { nativeAdapter } from "../ios.mts"
import { stopRecording } from "../../contracts/annotation.mts"

export default nativeAdapter(stopRecording, "Annotation")
