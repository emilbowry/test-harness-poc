import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TActiveState<"q0", TTraceList> = ["active", ["terminal-success", "q0", "boom-a"], ["nil"], ["nil"]];
export { invalid };
