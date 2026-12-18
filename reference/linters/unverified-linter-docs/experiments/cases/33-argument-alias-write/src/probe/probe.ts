import type { TState, TStep } from "./probe.types.ts";

const identity: TStep = (...args) => {
    const alias: TState = args[0];
    alias[0] = 1;
    return args[1];
};

export { identity };
