import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [
    args[0],
    Math.max(0, args[0]),
    args[0] + 1,
    args[0] - 1,
    args[0] * 2,
    args[0] / 2,
    args[0] > 0,
    args[0] >= 0,
    args[0] < 0,
    args[0] <= 0,
    args[0] === 0,
    args[0] !== 0,
    1e309,
    -0,
    1e309 - 1e309,
    args[0] / -0
];

export { factory };
