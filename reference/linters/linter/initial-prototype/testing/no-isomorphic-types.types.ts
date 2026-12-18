// OVERVIEW 2.2.2.2 — no-isomorphic-types
// Rule: local/no-isomorphic-types

// === FAIL: structurally identical types (isoType) ===

type TFailIsoA = "x" | "y";
type TFailIsoB = "x" | "y";

type TFailIsoC = [string, number];
type TFailIsoD = [string, number];

// === FAIL: generic param canonicalization (Fix 1 gap) ===

type TFailGenericA<T> = Array<T>;
type TFailGenericB<U> = Array<U>;

// === PASS: structurally different types ===

type TPassIsoA = "x" | "y";
type TPassIsoB = "x" | "z";

type TPassIsoC = [string, number];
type TPassIsoD = [number, string];

export type {
    TFailIsoA,
    TFailIsoB,
    TFailIsoC,
    TFailIsoD,
    TFailGenericA,
    TFailGenericB,
    TPassIsoA,
    TPassIsoB,
    TPassIsoC,
    TPassIsoD,
};
