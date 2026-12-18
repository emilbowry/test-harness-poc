import { retireRegistration } from "../../../../support/assertions/handoff.mts"
import { defineTest } from "../../../../support/specification.mts"
import { delivery } from "../../../../support/contracts/delivery.mts"
import { invalidDevices } from "../../../../support/fixtures/delivery.mts"

export default defineTest(delivery, invalidDevices, ({ recipient, replacement }, observed) => {
  retireRegistration("push", recipient, replacement, observed)
})
