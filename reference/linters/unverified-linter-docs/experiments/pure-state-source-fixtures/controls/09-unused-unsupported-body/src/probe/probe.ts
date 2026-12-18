import type { TPlainFactory, TUnknown } from "./probe.types.ts";

const factory: TPlainFactory = (...args) => [args[0]];
const unsupported: TUnknown = (...args) => new Date(args[0]).getTime();

export { factory, unsupported };
