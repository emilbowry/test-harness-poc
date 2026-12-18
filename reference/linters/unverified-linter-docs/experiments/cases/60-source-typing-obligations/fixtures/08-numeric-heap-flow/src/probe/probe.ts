import type {
    TNumberCell, TNumberOrStringCell, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const wide: TNumberOrStringCell = narrow;
    wide[0] = "x";
    return narrow[0] + 1;
};

export { probe };
