import type { TAction, TProbe } from "./probe.types.ts";

const action: TAction = (...args) => 7;
const probe: TProbe = (...args) => action(...args) === undefined;

export { probe };
