import type { TStep } from "./probe.types.ts";

let counter: number = 0;

const identity: TStep = (...args) => {
    counter += 1;
    return args[0];
};

export { identity, counter };
