import { nativeAdapter } from "../ios.mts"
import { newDefect } from "../../contracts/templates.mts"

export default nativeAdapter(newDefect, "Templates")
