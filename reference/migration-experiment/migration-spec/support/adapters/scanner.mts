import { z } from "zod"
import { defineAdapter } from "../adapter.mts"
import { scan } from "../contracts/scan.mts"
import { answer, Failure } from "../interfaces.mts"

import type { Operations } from "../production.mts"

export function matchCapture({ candidates, observations }: z.infer<typeof scan.input>, load: Operations) {
  const ops = load()
  const keys = ops.fn("keys")
  const names = Object.fromEntries(candidates.map(c => [c.nominal, c.name]))
  const identifiers = candidates.map(({ id, nominal, name, aliases }) => ({
    id, label: name, keys: answer(z.array(z.string()), keys(names, { nominal_id: nominal, aliases }), "Scan keys"),
  }))
  const encoded = ops.fn("match")(JSON.stringify({ candidates: identifiers, observations }))
  const wire = answer(z.string(), encoded, "Scanner response")
  try {
    return answer(scan.output, JSON.parse(wire), "Scan result")
  } catch (error) {
    if (error instanceof SyntaxError) throw new Failure("Scanner returned malformed JSON")
    throw error
  }
}

export default defineAdapter(scan, matchCapture)
