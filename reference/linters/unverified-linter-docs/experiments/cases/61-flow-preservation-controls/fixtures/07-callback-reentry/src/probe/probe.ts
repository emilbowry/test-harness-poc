import type {
    TNumberCell, TCallback, TProbe
} from "./probe.types.ts";

const mutate: TCallback = (...args) => {
    args[0][0] = "x";
    return 0;
};

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = args[0];
    args[1](narrow);
    return narrow[0] + 1;
};

export { mutate, probe };
