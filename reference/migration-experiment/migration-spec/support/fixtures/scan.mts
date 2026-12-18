import type { Candidate } from "../contracts/scan.mts"

const stock: Candidate[] = [
  { id: "vehicle-8", name: "East Saloon", nominal: "cab-E7", aliases: ["004712", "E-18"] },
  { id: "vehicle-3", name: "West Saloon", nominal: "cab-W3", aliases: ["4712", "W-21"] },
  { id: "vehicle-5", name: "Réserve Car", nominal: "car-M4", aliases: ["04712", "R-9"] },
]

function* rotations() {
  for (const chosen of stock) {
    for (const candidates of [stock, stock.toReversed()]) yield { chosen, candidates }
  }
}

export function* singleMarkings() {
  for (const { chosen, candidates } of rotations()) {
    for (const marking of [chosen.name, chosen.nominal, ...chosen.aliases]) {
      yield { input: { candidates, observations: [marking] }, chosen }
    }
  }
}

export function* variants() {
  for (const { chosen, candidates } of rotations()) {
    const number = chosen.aliases[0]!
    for (const marking of [chosen.name.toUpperCase(), chosen.name.replace(" ", "  \t"),
      chosen.name.replace(" ", "-"), chosen.nominal.toLocaleLowerCase("en").replace("-", " "),
      number.split("").join("-"), number.split("").join(" "), number.slice(0, 2) + " " + number.slice(2)]) {
      yield { chosen, input: { candidates, observations: [marking] } }
    }
  }
}

export function* conflicts() {
  for (const first of stock) for (const other of stock) {
    if (first === other) continue
    const candidates = [first, other, ...stock.filter(c => c !== first && c !== other)]
    const matching = [first, other]
    yield { matching, input: { candidates, observations: [other.name, first.nominal, other.nominal] } }
    const shared = first.aliases[1]!
    yield { matching, input: {
      candidates: candidates.map(c => c === other ? { ...c, aliases: [shared.replace("-", "")] } : c),
      observations: [shared],
    } }
  }
}

export function* repeatedSightings() {
  for (const { chosen, candidates } of rotations()) {
    for (const readings of [[chosen.name, chosen.name], [chosen.nominal, ...chosen.aliases, chosen.name]]) {
      yield { chosen, input: {
        candidates: candidates.map(c => c === chosen ? { ...c, aliases: [...c.aliases, c.name] } : c),
        observations: readings,
      } }
    }
  }
}

export function* unknownMarkings() {
  for (const observations of [[], ["   ", "\t"], ["--"], ["nonexistent", " "],
    ["0004712"], ["471"], ["East"], ["West Saloon and East Saloon"]]) {
    yield { input: { candidates: stock, observations } }
  }
  yield { input: { candidates: [], observations: [stock[0]!.name] } }
}
