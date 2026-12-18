import { retireRegistration } from "../../../../support/assertions/handoff.mts"
import { defineTest } from "../../../../support/specification.mts"
import { fcmDelivery } from "../../../../support/contracts/androidHandoff.mts"
import { invalidFcmDevices } from "../../../../support/fixtures/androidHandoff.mts"

export default defineTest(fcmDelivery, invalidFcmDevices, ({ recipient, replacement }, observed) => {
  retireRegistration("fcm", recipient, replacement, observed)
})
