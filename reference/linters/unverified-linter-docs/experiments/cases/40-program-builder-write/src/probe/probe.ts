import { STATE } from "./probe.consts.ts";
import type { TBuild } from "./probe.types.ts";

const pure: TBuild = (...args) => ["pure", args[0]];

const build: TBuild = (...args) => {
    STATE[0] = 1;
    return ["pure", args[0]];
};

export { pure, build, STATE };
