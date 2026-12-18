import type { Contract } from "./specification.mts"
import type { Operations } from "./production.mts"
import { BuildError, answer, atCase, decode } from "./interfaces.mts"

export function defineAdapter<I, O>(
  contract: Contract<I, O>,
  observe: (input: I, operations: Operations) => O | Promise<O>,
) {
  return async (name: string, inputs: unknown[], operations: Operations) => {
    if (contract.name !== name) throw new BuildError("Incompatible adapter for " + name)
    const results: O[] = []
    for (const [index, stimulus] of inputs.entries()) {
      try {
        const input = decode(contract.input, stimulus, name)
        results.push(answer(contract.output, await observe(input, operations), name))
      } catch (error) {
        atCase(error, index)
      }
    }
    return results
  }
}
