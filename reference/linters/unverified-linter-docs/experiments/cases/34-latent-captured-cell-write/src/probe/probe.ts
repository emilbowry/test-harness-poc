import type { TFirst } from "./probe.types.ts";

const capture: TFirst = (...state) =>
    (...args) => {
        state[0][0] = 1;
        return [state[0], args[0]];
    };

export { capture };
