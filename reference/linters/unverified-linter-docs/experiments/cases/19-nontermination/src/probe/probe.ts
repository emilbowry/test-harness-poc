import type { TStep } from "./probe.types.ts";

const recur: TStep = (...args) => recur(args[0]);

export { recur };
