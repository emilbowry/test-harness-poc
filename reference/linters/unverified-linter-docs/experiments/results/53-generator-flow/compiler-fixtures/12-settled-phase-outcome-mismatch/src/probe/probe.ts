import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TSettled<TRequestId> = [["idle", ["first"], ["nil"]], ["q0", "fulfilled", "second", false]];
export { invalid };
