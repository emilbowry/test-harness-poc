import type { z } from "zod"
import { BuildError, answer, atCase, decode } from "./interfaces.mts"

export interface Contract<I, O> {
  readonly name: string
  readonly input: z.ZodType<I>
  readonly output: z.ZodType<O>
}
export interface Scenario<I> { readonly input: I }
type Observe = (name: string, inputs: readonly unknown[]) => unknown[]

/** A case may have private information such as a chosen marking's owner.
 * Only its input crosses into the implementation process. */
export function defineTest<I, O, C extends Scenario<I>>(
  contract: Contract<I, O>,
  cases: () => Iterable<C>,
  check: (scenario: C, actual: O) => void,
) {
  return (observe: Observe): number => {
    const scenarios = Array.from(cases())
    if (!scenarios.length) throw new BuildError("No applicable cases for " + contract.name)
    const inputs = scenarios.map(({ input }, index) => decode(contract.input, input, "Fixture " + (index + 1)))
    const results = observe(contract.name, inputs)
    if (results.length !== scenarios.length) throw new Error("Incomplete observation batch")
    for (const [index, scenario] of scenarios.entries()) {
      try {
        check(scenario, answer(contract.output, results[index], contract.name))
      } catch (error) {
        atCase(error, index)
      }
    }
    return scenarios.length
  }
}
