import type { TCopy, TBuild, TTuple } from "./probe.types.ts";

const same: TCopy = (...args) => args[0];

const build: TBuild = (...args) => {
    const value: typeof args[0] = same(args[0]);
    const result: TTuple<typeof args[0]> = ["pure", value];
    return result;
};

export { same, build };
