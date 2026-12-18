import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["active", ["yield-finally", "q0", ["next", "next-a"]], ["nil"], ["nil"]];
export { invalid };
