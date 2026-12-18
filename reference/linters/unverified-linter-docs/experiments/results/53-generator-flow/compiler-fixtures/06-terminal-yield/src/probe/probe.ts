import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["active", ["terminal-success", "q0", "cleanup", false], ["nil"], ["nil"]];
export { invalid };
