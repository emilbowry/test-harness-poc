import { retryDelivery } from "../../../../support/assertions/handoff.mts"
import { defineTest } from "../../../../support/specification.mts"
import { delivery } from "../../../../support/contracts/delivery.mts"
import { retries } from "../../../../support/fixtures/delivery.mts"

export default defineTest(delivery, retries, ({ recipient, throttle }, observed) => {
  retryDelivery("push", throttle, recipient, observed.requests)
})
