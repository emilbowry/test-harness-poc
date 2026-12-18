import type { TPlainFactory, TUnknown } from "./probe.types.ts";

declare const unavailable: TUnknown;
const factory: TPlainFactory = (...args) => [unavailable(args[0])];

export { factory };
