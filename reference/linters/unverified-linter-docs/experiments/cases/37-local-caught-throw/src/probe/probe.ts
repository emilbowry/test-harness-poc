import type { TStep } from "./probe.types.ts";

const recovered: TStep = (...args) => {
    try {
        throw args[0];
    } catch {
    }
    return args[0];
};

export { recovered };
