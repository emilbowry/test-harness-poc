import { nativeAdapter } from "../ios.mts"
import { busyScan } from "../../contracts/navigation.mts"

export default nativeAdapter(busyScan, "Navigation")
