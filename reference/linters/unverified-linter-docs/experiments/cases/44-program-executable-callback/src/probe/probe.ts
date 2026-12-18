import { STATE } from "./probe.consts.ts";
import type { TStep, TBuild } from "./probe.types.ts";

const effect: TStep = (...args) => {
    STATE[0] = 1;
    return args[0];
};

const build: TBuild = (...args) => ["pure-map", effect, args[0]];

export { build, STATE };
