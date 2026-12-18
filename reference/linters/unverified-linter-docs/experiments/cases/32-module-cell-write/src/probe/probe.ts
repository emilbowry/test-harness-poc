import { STATE } from "./probe.consts.ts";
import type { TStep } from "./probe.types.ts";

const identity: TStep = (...args) => {
    STATE[0] = 1;
    return args[0];
};

export { identity, STATE };
