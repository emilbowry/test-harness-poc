// OVERVIEW 2.2.3.4 — constructive-elimination
// Rule: local/constructive-elimination (new)

// === Shared helper types ===

type TUnionA = "t" | "u" | "v";
type TUnionB = "w" | "x" | "y";
type TJoin = TUnionA | TUnionB;

type MinusPrefix<T extends number> = `-${T}`;
type StringNumber<T extends number> = `${T}`;

// === FAIL: union case-splitting (unionCaseSplit) ===

type TFailUnionCond<T extends TJoin> = T extends TUnionA ? true : false;

// === FAIL: default generic params (defaultParam) ===

type TFailDefault<
    T extends number,
    U extends true = true,
    V extends false = false,
> = `${T}` extends `-${infer W}` ? U : V;

// === FAIL: flat type in branch (flatBranch) ===

type TFailFlat<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U> ? U : boolean;

// === PASS: algebraic equivalents ===

type TPassUnionCondition<T extends TUnionA> = T & TUnionA;

type TTypeUnion = string | number;
type TPassAlgebraic<T extends TTypeUnion> = T & TTypeUnion;

// === PASS: structural decomposition ===

type TAbsoluteValue<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;

// === PASS: iteration over union via tuple ===

type TTuple = [TUnionA, TUnionB];
type TConstructTuple<T extends unknown, U extends Array<unknown>> = [T, ...U];
type TIterateUtilStatus<T extends unknown, U extends Array<unknown>> =
    U extends TConstructTuple<infer V, infer W>
        ? TInnerIterate<T, W, V>
        : never;
type TInnerIterate<
    T extends unknown,
    U extends Array<unknown>,
    V extends unknown,
> = T extends V ? V : TIterateUtilStatus<T, U>;

type TExample = TIterateUtilStatus<"t", TTuple>;

// === PASS: mapped types ===

type TXMLKeys = "opening" | "body" | "role" | "instruction" | "related";
type TXMLValue<T extends TXMLKeys> = `<${T}>${string}</${T}>`;
type TXMLMap = { [K in TXMLKeys]: TXMLValue<K> };

export type {
    TUnionA,
    TUnionB,
    TJoin,
    MinusPrefix,
    StringNumber,
    TFailUnionCond,
    TFailDefault,
    TFailFlat,
    TPassUnionCondition,
    TTypeUnion,
    TPassAlgebraic,
    TAbsoluteValue,
    TTuple,
    TConstructTuple,
    TIterateUtilStatus,
    TInnerIterate,
    TExample,
    TXMLKeys,
    TXMLValue,
    TXMLMap,
};
