import { defineAdapter } from "../adapter.mts"
import { readAccount, user } from "../contracts/memberships.mts"
import { Failure, answer } from "../interfaces.mts"

export default defineAdapter(readAccount, (input, load) => {
  const decode = load().fn("decode")
  try {
    return answer(user, decode(input), "Decoded account").authority.memberships
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) throw new Failure("Valid membership rejected")
    throw error
  }
})
