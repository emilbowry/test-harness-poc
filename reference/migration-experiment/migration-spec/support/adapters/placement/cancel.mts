import { nativeAdapter } from "../ios.mts"
import { cancel } from "../../contracts/placement.mts"

export default nativeAdapter(cancel, "Placement")
