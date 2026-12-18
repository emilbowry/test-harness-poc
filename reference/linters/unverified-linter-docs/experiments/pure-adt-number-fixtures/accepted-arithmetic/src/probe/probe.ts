import type { TBinary, TUnary, TCompare, TGrouped } from "./probe.types.ts";

const add: TBinary = (...args) => args[0] + args[1];
const subtract: TBinary = (...args) => args[0] - args[1];
const multiply: TBinary = (...args) => args[0] * args[1];
const divide: TBinary = (...args) => args[0] / args[1];
const negate: TUnary = (...args) => -args[0];
const nonnegative: TUnary = (...args) => args[0] <= 0 ? 0 : args[0];
const greater: TCompare = (...args) => args[0] > args[1];
const atLeast: TCompare = (...args) => args[0] >= args[1];
const atMost: TCompare = (...args) => args[0] <= args[1];
const equal: TCompare = (...args) => args[0] === args[1];
const different: TCompare = (...args) => args[0] !== args[1];
const leftGrouped: TGrouped = (...args) => {
    const first: number = args[0] + args[1];
    return first + args[2];
};
const rightGrouped: TGrouped = (...args) => {
    const second: number = args[1] + args[2];
    return args[0] + second;
};
const overflowDifference: TBinary = (...args) => {
    const product: number = args[0] * args[1];
    return product - product;
};

export {
    add, subtract, multiply, divide, negate, nonnegative,
    greater, atLeast, atMost, equal, different,
    leftGrouped, rightGrouped, overflowDifference,
};
