import type { TCell, TIndependentFactory, TStep } from "./probe.types.ts";

const factory: TIndependentFactory = (...args) => {
    const firstCell: TCell = [args[0]];
    const secondCell: TCell = [args[0]];
    const first: TStep = (...delta) => {
        firstCell[0] += delta[0];
        args[1](firstCell, firstCell[0]);
        return [firstCell, firstCell[0]];
    };
    const second: TStep = (...delta) => {
        secondCell[0] += delta[0];
        args[1](secondCell, secondCell[0]);
        return [secondCell, secondCell[0]];
    };
    return [firstCell, secondCell, first, second];
};

export { factory };
