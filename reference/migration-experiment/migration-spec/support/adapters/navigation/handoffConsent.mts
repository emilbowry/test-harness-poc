import { nativeAdapter } from "../ios.mts"
import { handoffConsent } from "../../contracts/navigation.mts"

export default nativeAdapter(handoffConsent, "Navigation")
