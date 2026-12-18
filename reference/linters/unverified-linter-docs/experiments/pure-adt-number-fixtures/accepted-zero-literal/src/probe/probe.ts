import type { TZero, TReciprocal, TUnary } from "./probe.types.ts";

const build: TZero = (...args) => args[0];
const reciprocal: TReciprocal = (...args) => 1 / args[0];
const refined: TUnary = (...args) =>
    args[0] === 0 ? reciprocal(args[0]) : args[0];

export { build, reciprocal, refined };
