import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TResumeSecond = (...args) => ["active", ["yield-first", args[0][0]], ["nil"], ["nil"]];
export { invalid };
