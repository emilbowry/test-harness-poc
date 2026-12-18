import type { TCell, TMutate, TSingleFactory, TStep } from "./probe.types.ts";

const mutate: TMutate = (...args) => {
    args[0][0] += args[1];
    return args[0][0];
};

const factory: TSingleFactory = (...args) => {
    const cell: TCell = [args[0]];
    const step: TStep = (...delta) => {
        cell[0] += mutate(cell, delta[0]);
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, step];
};

export { factory };
