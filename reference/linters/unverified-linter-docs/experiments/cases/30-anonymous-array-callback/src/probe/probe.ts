import type { TStep } from "./probe.types.ts";

const total: TStep = (...args) => {
    const negated: Array<number> = args[0].map(value => -value);
    return negated.length;
};

export { total };
