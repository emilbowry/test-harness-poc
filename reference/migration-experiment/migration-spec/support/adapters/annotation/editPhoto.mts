import { nativeAdapter } from "../ios.mts"
import { editPhoto } from "../../contracts/annotation.mts"

export default nativeAdapter(editPhoto, "Annotation")
