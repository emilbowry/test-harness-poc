import { nativeAdapter } from "../ios.mts"
import { credentialRenewalCoalescing } from "../../contracts/swiftRegressions.mts"

export default nativeAdapter(credentialRenewalCoalescing, "Regression")
