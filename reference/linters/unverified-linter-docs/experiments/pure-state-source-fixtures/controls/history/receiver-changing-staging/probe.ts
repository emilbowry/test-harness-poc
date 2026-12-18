import type { TCell, TFactory, TReport, TStep } from "./probe.types.ts";

const assemble: TFactory = (...seed) => {
    const store: TCell = [seed[0]];
    const publish: TReport = seed[1];
    const advance: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        publish(store, store[0]);
        return [store, store[0]];
    };
    const move: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        publish(store, store[0]);
        return [store, store[0]];
    };
    return [store, advance, move];
};

export { assemble as factory };
