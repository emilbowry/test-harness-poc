import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";
const invalid: TBeginNext = (...args) => ["active", ["yield-second", args[0][0]], ["nil"], ["nil"]];
export { invalid };
