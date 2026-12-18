import type { Journey } from "../contracts/password.mts"

const aliases = ["Orchid.17", "SILVer_1", "Mica-23"]
const challenges = aliases.map((alias, index): Journey => ({
  identifier: alias.toLowerCase() + "@example.test",
  temporary: "Temporary-8Aa!", replacement: "Renewed-94Bb!",
  principal: "account-" + (71 + index), ticket: "challenge-" + (4 + index),
  field: "USERNAME", reloads: 0, action: "submit",
  claims: { name: alias, preferred_username: alias.toLowerCase(), email: "member" + index + "@example.test" },
}))

export function* journeys(...actions: Journey["action"][]) {
  for (const action of actions) for (const data of challenges) yield { input: { ...data, action } }
}

export function* reloadedChallenges() {
  for (const { input } of journeys("submit")) for (const reloads of [1, 2]) {
    yield { input: { ...input, reloads } }
  }
}

export function* separateTabs() {
  for (const { input } of journeys("otherTab")) {
    for (const reloads of [0, 1]) yield { input: { ...input, reloads } }
  }
}

export function* challengedAliases() {
  for (const [index, data] of challenges.entries()) {
    for (const field of ["USERNAME", "USER_ID_FOR_SRP"] as const) {
      yield { input: { ...data, identifier: aliases[index]!, field } }
    }
  }
}

export function* namedConfirmations() {
  yield* journeys("display")
  const claims = { name: "Éclair.Α", preferred_username: "éclair.α" }
  yield { input: { ...challenges[0]!, action: "display" as const, claims } }
}

export function* fallbackConfirmations() {
  for (const data of challenges) {
    const email = "  " + data.identifier + "  "
    const preferred_username = " " + data.principal + " "
    for (const claims of [{ name: "Unrelated", preferred_username, email }, { preferred_username, email },
      { name: "Unrelated", email }, { preferred_username: " ", email }, { name: "Only" }, {}, { email: "  " }]) {
      yield { input: { ...data, action: "display" as const, claims } }
    }
  }
}
