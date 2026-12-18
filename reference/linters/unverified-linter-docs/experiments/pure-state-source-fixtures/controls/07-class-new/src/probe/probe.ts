import type { TPlainFactory } from "./probe.types.ts";

class Counter {
    count = 1;
}
const factory: TPlainFactory = (...args) => {
    const counter = new Counter();
    return [args[0] + counter.count];
};

export { factory };
