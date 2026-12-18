import type { TBuild } from "./probe.types.ts";

const build: TBuild = (...args) => [1.25, -0.5, args[0]];

export { build };
