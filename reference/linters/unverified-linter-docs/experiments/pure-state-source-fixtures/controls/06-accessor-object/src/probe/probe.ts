import type { TPlainFactory } from "./probe.types.ts";

const observed = {
    get value() {
        return 1;
    }
};
const factory: TPlainFactory = (...args) => [args[0] + observed.value];

export { factory };
