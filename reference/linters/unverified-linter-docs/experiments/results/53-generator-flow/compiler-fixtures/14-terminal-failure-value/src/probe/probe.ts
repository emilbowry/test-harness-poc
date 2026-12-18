import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TActiveState<"q0", TTraceList> = ["active", ["terminal-failure", "q0", "stop-a"], ["nil"], ["nil"]];
export { invalid };
