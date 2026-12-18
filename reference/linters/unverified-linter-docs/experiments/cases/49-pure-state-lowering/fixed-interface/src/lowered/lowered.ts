import type { TLower } from "./lowered.types.ts";

const lowerState: TLower = (...args) => [args[0], args[0]];

export { lowerState };
