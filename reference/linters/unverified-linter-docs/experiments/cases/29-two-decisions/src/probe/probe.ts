import type { TStep } from "./probe.types.ts";

const absolute: TStep = (...args) =>
    args[0] < 0 ? -args[0] : args[0] === 0 ? args[0] : args[0];

export { absolute };
