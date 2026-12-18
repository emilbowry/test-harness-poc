import type { z } from "zod"
import type { demand } from "../contracts/lifecycle.mts"

const absent = { state: "absent", generation: null } as const
function* series() {
  for (const generation of ["gen-a", "gen-b"]) for (const polls of [1, 3]) {
    const samples: z.infer<typeof demand.input>["samples"] = [
      absent, ...Array.from({ length: polls }, () => ({ state: "creating" as const, generation })),
      { state: "available", generation },
    ]
    yield { generation, samples }
  }
}
export function* cold() {
  for (const batch of series()) yield { input: { ...batch, fault: "none" as const } }
}
export function* rejections() {
  for (const batch of series()) {
    yield { input: { ...batch, fault: "conflict" as const } }
    yield { input: { ...batch, samples: [absent, ...batch.samples], fault: "rejected" as const } }
  }
}
export function* restores() {
  const snapshot = "visaris-hot-dev-halt-nine"
  const other = "visaris-hot-dev-halt-eight"
  for (const pause of ["current", "expired"]) {
    for (const available of [[other], [other, snapshot], [snapshot, other]]) {
      yield { input: { generation: "current", pause, snapshot, available } }
    }
  }
}
