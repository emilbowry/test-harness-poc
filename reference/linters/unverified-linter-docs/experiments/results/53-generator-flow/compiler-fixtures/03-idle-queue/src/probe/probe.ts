import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["idle", ["first"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
export { invalid };
