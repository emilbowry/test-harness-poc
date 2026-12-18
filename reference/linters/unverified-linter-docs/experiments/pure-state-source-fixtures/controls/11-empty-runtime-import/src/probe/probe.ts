import {} from "./empty.ts";
import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [args[0]];

export { factory };
