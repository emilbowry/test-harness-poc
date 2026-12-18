import { nativeAdapter } from "../ios.mts"
import { scanVehicle } from "../../contracts/navigation.mts"

export default nativeAdapter(scanVehicle, "Navigation")
