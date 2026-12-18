import type { TId, TCell, TFlow } from "./probe.types.ts";
const flow: TFlow = <I extends TId>(...args) => {
    const retained: TCell<I> = [args[0]];
    return retained;
};
export { flow };
