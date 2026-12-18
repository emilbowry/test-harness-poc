import type {
    TFunction, TSlot, TReplace, TProbe
} from "./probe.types.ts";

const first: TFunction = (...args) => args[0] + 10;
const second: TFunction = (...args) => args[0] + 20;
const replace: TReplace = (...args) => {
    args[0][0] = second;
    return 1;
};

const probe: TProbe = (...args) => {
    const slot: TSlot = [first];
    const oldResult: number = slot[0](replace(slot));
    const newResult: number = slot[0](1);
    return [oldResult, newResult];
};

export { probe };
