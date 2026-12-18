import type { TRequestId, TTraceList, TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState<TRequestId, TTraceList> = ["idle", ["done"], ["await-finally", "q0", "stop-a"], ["nil"]];
export { invalid };
