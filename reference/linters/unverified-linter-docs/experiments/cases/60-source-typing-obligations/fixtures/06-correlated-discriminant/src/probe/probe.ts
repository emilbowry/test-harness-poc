import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    args[0][0] = "text";
    return args[0];
};

export { probe };
