import type { TCell, TFlow } from "./probe.types.ts";
const flow: TFlow = (...args) => {
    const retained: TCell<(typeof args)[0]> = [args[0]];
    return retained;
};
export { flow };
