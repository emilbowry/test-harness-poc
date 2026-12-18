import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const single: TActiveState<"q0", TTraceList> = ["active", ["yield-first", "q0"], ["nil"], ["nil"]];
const union: TActiveState<"q0" | "q1", TTraceList> = ["active", ["yield-first", "q1"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
export { single, union };

