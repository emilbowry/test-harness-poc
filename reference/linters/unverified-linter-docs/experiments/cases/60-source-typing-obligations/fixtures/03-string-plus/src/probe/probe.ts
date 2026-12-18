import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => args[0] + args[1];

export { probe };
