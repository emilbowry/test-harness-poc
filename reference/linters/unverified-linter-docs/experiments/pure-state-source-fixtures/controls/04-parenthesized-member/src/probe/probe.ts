import type { TCell, TMemberFactory, TStep } from "./probe.types.ts";

const factory: TMemberFactory = (...args) => {
    const cell: TCell = [args[0]];
    const step: TStep = (...delta) => {
        cell[0] += delta[0];
        (args[1][0])(cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, step];
};

export { factory };
