import type {
    TNumberCell, TUnionCell, TOperation, TMake
} from "./probe.types.ts";

const make: TMake = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const wide: TUnionCell = narrow;
    const read: TOperation = (...input) => narrow[0] + 1;
    const write: TOperation = (...input) => {
        wide[0] = "x";
        return 0;
    };
    return [read, write];
};

export { make };
