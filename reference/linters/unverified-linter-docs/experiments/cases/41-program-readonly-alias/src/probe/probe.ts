import { MUTABLE, PROGRAM } from "./probe.consts.ts";
import type { TChange } from "./probe.types.ts";

const change: TChange = (...args) => {
    MUTABLE[1] = args[0];
    return PROGRAM[1] === args[0];
};

export { change, PROGRAM };
