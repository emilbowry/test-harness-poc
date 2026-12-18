import { STATE } from "./probe.consts.ts";
import type { TAsyncStep } from "./probe.types.ts";

const identity: TAsyncStep = async (...args) => {
    STATE[0] = 1;
    await 0;
    return args[0];
};

export { identity, STATE };
