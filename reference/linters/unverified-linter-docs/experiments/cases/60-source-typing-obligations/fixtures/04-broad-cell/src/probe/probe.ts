import type { TCell, TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const cell: TCell = [args[0]];
    const wide: TCell = cell;
    wide[0] = 1;
    return cell[0];
};

export { probe };
