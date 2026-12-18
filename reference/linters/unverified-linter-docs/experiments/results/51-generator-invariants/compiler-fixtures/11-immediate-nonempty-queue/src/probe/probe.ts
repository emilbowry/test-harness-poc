import type { TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TImmediateState = ["active", ["yield-first", "q0"], ["cons", ["q1", "next", "undefined"], ["nil"]], ["nil"]];
export { invalid };
