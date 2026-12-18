import { STATE } from "./probe.consts.ts";
import type { TStep, TPureStep } from "./probe.types.ts";

const effect: TStep = (...args) => {
    STATE[0] = 1;
    return args[0];
};

const claimed: TPureStep = effect as TPureStep;

export { claimed, STATE };
