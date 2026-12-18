import { nativeAdapter } from "../ios.mts"
import { filter } from "../../contracts/placement.mts"

export default nativeAdapter(filter, "Placement")
