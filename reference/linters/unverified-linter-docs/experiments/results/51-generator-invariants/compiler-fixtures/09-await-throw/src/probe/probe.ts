import type { TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState = ["active", ["await-finally", "q0", ["throw", "boom-a"]], ["nil"], ["nil"]];
export { invalid };
