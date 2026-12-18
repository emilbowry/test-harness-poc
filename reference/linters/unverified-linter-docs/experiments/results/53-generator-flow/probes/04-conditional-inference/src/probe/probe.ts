import type { TCell, TFlow, TCellId } from "./probe.types.ts";
const flow: TFlow = (...args) => {
    const retained: TCell<TCellId<typeof args>> = [args[0]];
    return retained;
};
export { flow };
