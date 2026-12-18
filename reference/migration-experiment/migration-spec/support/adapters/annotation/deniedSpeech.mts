import { nativeAdapter } from "../ios.mts"
import { deniedSpeech } from "../../contracts/annotation.mts"

export default nativeAdapter(deniedSpeech, "Annotation")
