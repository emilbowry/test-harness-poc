import type { TExact, TBroad, TIdentity } from "./probe.types.ts";

const exact: TExact = (...args) => ["result", args[0]];
const broad: TBroad = (...args) => ["result", "q1"];
const identity: TIdentity = (...args) => args[0];

export { exact, broad, identity };
