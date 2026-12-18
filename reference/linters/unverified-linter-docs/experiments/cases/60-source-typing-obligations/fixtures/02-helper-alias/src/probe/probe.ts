import type { TZeroCell, TNumberCell, TWrite, TProbe } from "./probe.types.ts";

const write: TWrite = (...args) => {
    args[0][0] = 1;
    return args[0][0];
};

const probe: TProbe = (...args) => {
    const narrow: TZeroCell = [args[0]];
    const wide: TNumberCell = narrow;
    write(wide);
    return narrow[0];
};

export { probe };
