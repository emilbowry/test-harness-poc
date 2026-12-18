// OVERVIEW 2.2.3.1 — pigeon-hole
// Rule: local/finite-domain-return-widening

// === Shared helper types ===

type TSomeUnion = "a" | "b" | "c";
type TBool = true | false;
type TValidChars<T extends string> = Uppercase<T>;
type TExtractChar<T extends TSomeUnion> = T & TSomeUnion;

// === FAIL: return type wider than domain (returnWidening) ===

type TFailReturnString<T extends TSomeUnion> = (...args: [T]) => string;

type TFailWiderUnion<T extends TSomeUnion> = (
    ...args: [T]
) => TValidChars<TSomeUnion>;

type TFailProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TValidChars<TSomeUnion>;

// === PASS: return type fits domain ===

type TPassIdentity<T extends TSomeUnion> = (...args: [T]) => T;
type TPassExtract<T extends TSomeUnion> = (...args: [T]) => TExtractChar<T>;
type TPassProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TExtractChar<T> | TBool | "x";

export type {
    TBool, TExtractChar, TFailProduct, TFailReturnString,
    TFailWiderUnion, TPassExtract, TPassIdentity, TPassProduct, TSomeUnion, TValidChars
};

