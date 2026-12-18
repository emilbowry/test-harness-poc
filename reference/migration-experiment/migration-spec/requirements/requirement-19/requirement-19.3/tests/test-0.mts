import { retryDelivery } from "../../../../support/assertions/handoff.mts"
import { defineTest } from "../../../../support/specification.mts"
import { fcmDelivery } from "../../../../support/contracts/androidHandoff.mts"
import { fcmRetries } from "../../../../support/fixtures/androidHandoff.mts"

export default defineTest(fcmDelivery, fcmRetries, ({ recipient, throttle }, observed) => {
  retryDelivery("fcm", throttle, recipient, observed.requests)
})
