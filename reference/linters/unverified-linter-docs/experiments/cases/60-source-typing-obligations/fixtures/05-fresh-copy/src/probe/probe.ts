import type { TZeroCell, TNumberCell, TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const narrow: TZeroCell = [args[0]];
    const wide: TNumberCell = [narrow[0]];
    wide[0] = 1;
    return narrow[0];
};

export { probe };
