import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TImmediateState<TRequestId> = ["active", ["yield-first", "q0"], ["cons", ["q1", "next", "undefined"], ["nil"]], ["nil"]];
export { invalid };
