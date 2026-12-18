import { nativeAdapter } from "../ios.mts"
import { relocate } from "../../contracts/placement.mts"

export default nativeAdapter(relocate, "Placement")
