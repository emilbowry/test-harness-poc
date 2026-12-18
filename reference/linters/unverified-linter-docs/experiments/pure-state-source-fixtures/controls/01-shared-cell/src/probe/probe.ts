import type { TCell, TFactory, TStep } from "./probe.types.ts";

const factory: TFactory = (...args) => {
    const cell: TCell = [args[0]];
    const first: TStep = (...delta) => {
        cell[0] += delta[0];
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    const second: TStep = (...delta) => {
        cell[0] += delta[0];
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, first, second];
};

export { factory };
