import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["active", ["await-finally", "q0", ["throw", "boom-a"]], ["nil"], ["nil"]];
export { invalid };
