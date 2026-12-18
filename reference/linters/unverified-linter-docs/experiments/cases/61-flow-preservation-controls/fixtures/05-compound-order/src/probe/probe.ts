import type { TOperation } from "./probe.types.ts";

const replace: TOperation = (...args) => {
    args[0][0] = 10;
    return 2;
};

const probe: TOperation = (...args) => {
    args[0][0] += replace(args[0]);
    return args[0][0];
};

export { probe };
