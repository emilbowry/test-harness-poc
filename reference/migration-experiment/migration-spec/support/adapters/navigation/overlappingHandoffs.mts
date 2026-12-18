import { nativeAdapter } from "../ios.mts"
import { overlappingHandoffs } from "../../contracts/navigation.mts"

export default nativeAdapter(overlappingHandoffs, "Navigation")
