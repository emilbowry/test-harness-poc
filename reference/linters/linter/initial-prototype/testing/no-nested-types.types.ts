// OVERVIEW 2.2.2.4 — no-nested-types
// Rule: local/max-type-nesting

// === Shared helper types ===

type TStringUnion = "a" | "b" | "c";
type TMutateString<T extends string> = Uppercase<T>;

// === FAIL: nested containers (nestedContainer) ===

type TFailArrayA = Array<Array<number>>;
type TFailTupleA = [number, [string, boolean]];
type TFailRecordF = Record<
    TStringUnion,
    Record<TStringUnion, TMutateString<TStringUnion>>
>;
type TFailUnion = number | { [K in TStringUnion]: TMutateString<K> };
type TFailNestedTernary<T extends TStringUnion> = T extends "a"
    ? "x"
    : T extends "b"
      ? "y"
      : "z";
type TFailCondInline<T extends number> =
    `${T}` extends `-${infer U extends number}` ? U : T;

// === FAIL: algebraic set nesting (Fix 4 gap) ===

type TFailAlgebraic<T extends string | number> = T & (string | number);

// === PASS: properly extracted ===

type TInnerArray = Array<number>;
type TPassArrayA = Array<TInnerArray>;

type TInnerTuple = [string, boolean];
type TPassTupleA = [number, TInnerTuple];

type MinusPrefix<T extends number> = `-${T}`;
type StringNumber<T extends number> = `${T}`;
type TPassAbsoluteValue<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;

export type {
    TStringUnion,
    TMutateString,
    TFailArrayA,
    TFailTupleA,
    TFailRecordF,
    TFailUnion,
    TFailNestedTernary,
    TFailCondInline,
    TFailAlgebraic,
    TInnerArray,
    TPassArrayA,
    TInnerTuple,
    TPassTupleA,
    MinusPrefix,
    StringNumber,
    TPassAbsoluteValue,
};
