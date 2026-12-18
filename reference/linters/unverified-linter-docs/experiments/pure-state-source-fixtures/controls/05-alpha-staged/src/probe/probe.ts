import type { TCell, TFactory, TFactoryInput, TStep } from "./probe.types.ts";

const assemble: TFactory = (...seed) => {
    const store: TCell = [seed[0]];
    const inputs: TFactoryInput = seed;
    const advance: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        inputs[1](store, store[0]);
        return [store, store[0]];
    };
    const move: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        inputs[1](store, store[0]);
        return [store, store[0]];
    };
    return [store, advance, move];
};

export { assemble as factory };
