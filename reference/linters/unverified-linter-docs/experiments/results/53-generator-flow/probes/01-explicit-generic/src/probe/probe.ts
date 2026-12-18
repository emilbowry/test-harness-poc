import type { TId, TCell, TFlow } from "./probe.types.ts";
const flow: TFlow = <I extends TId>(...args: TCell<I>) => {
    const retained: TCell<I> = [args[0]];
    return retained;
};
export { flow };
