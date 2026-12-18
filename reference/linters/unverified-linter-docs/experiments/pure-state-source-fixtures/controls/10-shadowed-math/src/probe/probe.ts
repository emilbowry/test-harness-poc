import type { TBinary, TMath, TPlainFactory } from "./probe.types.ts";

const subtract: TBinary = (...args) => args[0] - args[1];
const Math: TMath = { max: subtract };
const factory: TPlainFactory = (...args) => [Math.max(args[0], 1)];

export { factory };
