import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    if (args[1]) {
        args[0][0] = "text";
        args[0][1] = "payload";
    } else {
        args[0][0] = "number";
        args[0][1] = 1;
    }
    return args[0];
};

export { probe };
