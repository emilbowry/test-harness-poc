import { STATE } from "./probe.consts.ts";
import type { TStep, TInvoke } from "./probe.types.ts";

const effect: TStep = (...args) => {
    STATE[0] = 1;
    return args[0];
};

const invoke: TInvoke = (...args) => args[0](args[1]);

export { effect, invoke, STATE };
