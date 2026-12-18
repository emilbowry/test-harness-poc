import { STATE } from "./probe.consts.ts";
import type { TAsyncStep } from "./probe.types.ts";

const identity: TAsyncStep = async (...args) => {
    await 0;
    STATE[0] = 1;
    return args[0];
};

export { identity, STATE };
