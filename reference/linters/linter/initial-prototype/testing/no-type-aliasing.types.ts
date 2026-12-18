// OVERVIEW 2.2.2.1 — no-direct-type-alias
// Rule: local/no-direct-type-alias

// === FAIL: direct aliases (directTypeAlias) ===

type TFailAlias = string;
type TFailCustomAlias = TFailAlias;

// === FAIL: literal in conditional extends (literalExtends) ===

type TStringUnion = "a" | "b" | "c";
type TFailLiteralCond<T extends TStringUnion> = T extends "a" ? "yes" : "no";

// === PASS: composite types ===

type TPassStringUnion = "a" | "b" | "c";
type TTarget = "a";
type TPassSomeGeneric<T extends string> = Capitalize<T>;
type TPassNamedCond<T extends TPassStringUnion> = T extends TTarget ? "yes" : "no";

export type {
    TFailAlias,
    TFailCustomAlias,
    TFailLiteralCond, TPassNamedCond, TPassSomeGeneric, TPassStringUnion,
    TTarget
};

