// OVERVIEW 2.3.1 — defined-literals
// Rule: local/defined-literals (new)

// === Shared helper types ===

const enum Enum1 {
    a = "some_string",
}

type TArgsA = [string, string];
type TArgsB = [number, number];

// === FAIL: literal widening (literalWidening) ===

const FailEnum1: string = Enum1["a"];

const failLiteral: string = `hello_world`;

// === FAIL: return structure mismatch (returnStructure) ===

type TFailJoin = (...args: TArgsA) => string;
const failA: TFailJoin = (...args) =>
    args[0] + "_" + args[1];

type TFailFunctionB = (...args: TArgsB) => Array<number>;
const failB: TFailFunctionB = (...args) =>
    [args[0], 1, 1, args[1]];

type TFailFunctionC = (
    ...args: TArgsB
) => [number, number, number, number];
const failC: TFailFunctionC = (...args) =>
    [args[0], 1, 1, args[1]];

type TFailFunctionD = (
    ...args: TArgsB
) => [number, number, number, number];
const failD: TFailFunctionD = (...args) =>
    [args[0], args[1], args[1], args[0]];

// === PASS: tight types ===

const PassEnum1: "some_string" = Enum1["a"];

type THelloWorld = `hello_world`;
const passLiteral: THelloWorld = `hello_world`;

type TPassJoin = (
    ...args: TArgsA
) => `${string}_${string}`;
const passA: TPassJoin = (...args) =>
    `${args[0]}_${args[1]}`;

type TPassArgsB<
    TNum1 extends number,
    TNum2 extends number,
> = [TNum1, TNum2];
type TPassFunctionB<
    TNum1 extends number,
    TNum2 extends number,
> = (
    ...args: TPassArgsB<TNum1, TNum2>
) => [TNum1, 1, 1, TNum2];
const passB: TPassFunctionB<number, number> = (
    ...args
) => [args[0], 1, 1, args[1]];

type TPassFunctionD<
    TNum1 extends number,
    TNum2 extends number,
> = (
    ...args: TPassArgsB<TNum1, TNum2>
) => [TNum1, TNum2, TNum2, TNum1];
const passD: TPassFunctionD<number, number> = (
    ...args
) => [args[0], args[1], args[1], args[0]];

export {
    Enum1, failA,
    failB,
    failC,
    failD, FailEnum1,
    failLiteral, passA,
    passB,
    passD, PassEnum1,
    passLiteral
};

    export type {
        TArgsA,
        TArgsB, TFailFunctionB,
        TFailFunctionC,
        TFailFunctionD, TFailJoin, THelloWorld, TPassArgsB,
        TPassFunctionB,
        TPassFunctionD, TPassJoin
    };
