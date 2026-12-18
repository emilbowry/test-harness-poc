import type { TState, TAdvance } from "./probe.types.ts";

const advance: TAdvance = (...args) => {
    const result: TState = [args[0][0] + 1, args[0][1] + args[1]];
    return result;
};

export { advance };
