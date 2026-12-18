import type { TFirst } from "./probe.types.ts";

const capture: TFirst = (...state) => {
    state[0][0] = 1;
    return (...args) => [state[0], args[0]];
};

export { capture };
