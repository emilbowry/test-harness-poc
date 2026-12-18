// OVERVIEW 2.2.3.3 — unify-natural-transformations
// Rule: local/cardinality-iso-type-families

// === Shared helper types ===

type TStatus = "active" | "disabled";
type TViews = "dashboard" | "settings";
type TUtilView<T extends TViews> = T & TViews;
type TUtilStatus<T extends TStatus> = T & TStatus;

// === FAIL: parallel natural transformations (cardinalityIso) ===

type TFailLabel<T extends TStatus> = T extends "active" ? "on" : "off";
type TFailIcon<T extends TStatus> = T extends "active" ? "sun" : "moon";
type TFailIconAlt<T extends Capitalize<TStatus>> = T extends "Active"
    ? "sun"
    : "moon";

// === FAIL: different-named but same-cardinality domain (Fix 7) ===

type TStatusAlt = "on" | "off";
type TFailAltLabel<T extends TStatusAlt> = T extends "on"
    ? "enabled"
    : "disabled";
type TFailAltIcon<T extends TStatus> = T extends "active"
    ? "check"
    : "cross";

// === PASS: unified dispatch ===

type TFlags<
    T extends TStatus = TStatus,
    U extends TViews = TViews,
> = TUtilView<U> & TUtilStatus<T>;
type TPassFlag = TFlags<"disabled">;
type TPassFlag2 = TFlags;

export type {
    TFailAltIcon, TFailAltLabel, TFailIcon,
    TFailIconAlt, TFailLabel, TFlags,
    TPassFlag,
    TPassFlag2, TStatus, TStatusAlt, TUtilStatus, TUtilView, TViews
};

type TLiteral = "A"
type TUnionA = TLiteral|"B"|"C"
type TUnionB= TLiteral|"D"|"E"
type TConjunctionA<T extends TUnionA> = T&TLiteral
type TConjunctionB<T extends TUnionB> = T&TLiteral
/* 
Which is effectively
*/
type TUnified<T>=T&TLiteral