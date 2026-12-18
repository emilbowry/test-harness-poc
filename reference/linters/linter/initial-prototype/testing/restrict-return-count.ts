// 2.1.2.2 — restrict-return-count
// Rule: local/restrict-return-count (default max: 1)

// === FAIL: multiple returns (tooManyReturns) ===

type TMultiArgs = [number];
type TMultiReturn = string;
const failMultiReturn: (
    ...args: TMultiArgs
) => TMultiReturn = (...args) => {
    if (args[0] > 0) {
        return "positive";
    }
    return "non-positive";
};

// === FAIL: early return (earlyReturn) ===

type TEarlyArgs = [number];
type TEarlyReturn = number;
const failEarlyReturn: (
    ...args: TEarlyArgs
) => TEarlyReturn = (...args) => {
    if (args[0] < 0) {
        return 0;
    }
    return args[0];
};

// === PASS: single return ===

type TSingleArgs = [number];
type TSingleReturn = number;
const passSingleReturn: (
    ...args: TSingleArgs
) => TSingleReturn = (...args) =>
    args[0] > 0 ? args[0] : 0;

export {
    failMultiReturn,
    failEarlyReturn,
    passSingleReturn,
};
export type {
    TMultiArgs,
    TMultiReturn,
    TEarlyArgs,
    TEarlyReturn,
    TSingleArgs,
    TSingleReturn,
};
