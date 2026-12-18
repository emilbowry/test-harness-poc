import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TEnqueue = (...args) => ["active", ["yield-first", "q6"], ["nil"], ["nil"]];
export { invalid };
