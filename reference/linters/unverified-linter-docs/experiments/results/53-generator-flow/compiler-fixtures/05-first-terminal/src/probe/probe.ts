import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["active", ["yield-first", ["q0", "fulfilled", "body-return", true]], ["nil"], ["nil"]];
export { invalid };
