import { nativeAdapter } from "../ios.mts"
import { scanUnit } from "../../contracts/navigation.mts"

export default nativeAdapter(scanUnit, "Navigation")
