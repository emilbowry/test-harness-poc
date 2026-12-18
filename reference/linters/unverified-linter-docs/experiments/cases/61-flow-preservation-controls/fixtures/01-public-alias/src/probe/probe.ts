import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    args[1][0] = "x";
    return args[0][0] + 1;
};

export { probe };
