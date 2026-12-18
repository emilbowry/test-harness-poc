// 2.1.2.3 — no-nested-functions
// Rule: local/no-nested-function

// === FAIL: nested function (nestedFunction) ===

type TOuterArgs = [number];
type TOuterReturn = number;
const failNested: (
    ...args: TOuterArgs
) => TOuterReturn = (...args) => {
    const inner: (
        ...args: TOuterArgs
    ) => number = (...innerArgs) =>
        innerArgs[0] + 1;
    return inner(args[0]);
};

// === PASS: flat function ===

type TFlatArgs = [number];
type TFlatReturn = number;
const helper: (
    ...args: TFlatArgs
) => TFlatReturn = (...args) => args[0] + 1;

const passFlat: (
    ...args: TFlatArgs
) => TFlatReturn = (...args) => helper(args[0]);

// === PASS: trivial module-scope curry ===

type TCurryArgs = [number];
type TCurryInner = [number];
type TCurryReturn = number;
const passCurry: (
    ...args: TCurryArgs
) => (...args: TCurryInner) => TCurryReturn =
    (...args) =>
        (...innerArgs) =>
            args[0] + innerArgs[0];

export {
    failNested,
    helper,
    passFlat,
    passCurry,
};
export type {
    TOuterArgs,
    TOuterReturn,
    TFlatArgs,
    TFlatReturn,
    TCurryArgs,
    TCurryInner,
    TCurryReturn,
};
