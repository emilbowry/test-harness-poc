import type { TStep } from "./probe.types.ts";

const identity: TStep = (...args) => args[0];

export { identity };
