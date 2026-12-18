import type {
    TNumberCell, TOriginal, TFresh, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const original: TOriginal = [narrow];
    const fresh: TFresh = [original[0]];
    fresh[0][0] = "x";
    return narrow[0] + 1;
};

export { probe };
