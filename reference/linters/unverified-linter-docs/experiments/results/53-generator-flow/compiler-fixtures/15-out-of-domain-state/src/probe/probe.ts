import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TActiveState<"q0", TTraceList> = ["active", ["yield-first", "q1"], ["nil"], ["nil"]];
export { invalid };
