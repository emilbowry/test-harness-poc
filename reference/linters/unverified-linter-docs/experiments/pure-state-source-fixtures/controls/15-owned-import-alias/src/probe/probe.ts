import { raised as advance } from "./helper.ts";
import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [advance(...args)];

export { factory };
