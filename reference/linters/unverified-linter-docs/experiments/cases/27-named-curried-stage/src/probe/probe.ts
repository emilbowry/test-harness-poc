import type { TFirst } from "./probe.types.ts";

const pair: TFirst = (...left) =>
    (...right) => [left[0], right[0]];

export { pair };
