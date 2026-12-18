import { STATE } from "./probe.consts.ts";
import type { TBuild } from "./probe.types.ts";

const build: TBuild = (...args) => {
    const pending: Promise<typeof args[0]> = new Promise(resolve => {
        STATE[0] = 1;
        resolve(args[0]);
    });
    return ["await", pending];
};

export { build, STATE };
