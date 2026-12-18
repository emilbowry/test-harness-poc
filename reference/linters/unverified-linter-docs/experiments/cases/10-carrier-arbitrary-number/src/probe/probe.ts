import type { TStep } from "./probe.types.ts";

const length: TStep = (...args) => [args[0].length, args[0]];
const negativeLength: TStep = (...args) => [-args[0].length, args[0]];

export { length, negativeLength };
