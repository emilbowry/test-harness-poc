import type { TCell, TFactory, TStep } from "./probe.types.ts";

const factory: TFactory = (...args) => {
    const step: TStep = (...delta) => {
        cell[0] += delta[0];
        return cell;
    };
    const cell: TCell = [args[0]];
    return [step];
};

const selfFactory: TFactory = (...args) => {
    const step: TStep = (...delta) => delta[0] > 0
        ? step(delta[0] - 1)
        : [delta[0] + args[0]];
    return [step];
};

export { factory, selfFactory };
