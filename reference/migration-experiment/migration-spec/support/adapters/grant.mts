import { defineAdapter } from "../adapter.mts"
import { grant, readGrant } from "../contracts/memberships.mts"
import { answer } from "../interfaces.mts"

export default defineAdapter(readGrant, (input, load) => {
  const decode = load().fn("decode")
  let value: unknown
  try {
    value = decode(input)
  } catch (error) {
    // The wire decoder signals invalid input with an ordinary Error.
    if (error instanceof Error && error.constructor === Error) return { accepted: false as const }
    throw error
  }
  return { accepted: true as const, grant: answer(grant, value, "Decoded grant") }
})
