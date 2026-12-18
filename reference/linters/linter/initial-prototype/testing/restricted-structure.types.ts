// OVERVIEW 2.2.2.3 — restricted-structure
// Rules: local/no-single-field-type, local/valid-container-type, local/require-rest-params-tuple

// === Shared helper types ===

type TPassLiteralUnion = "a" | "b" | "c";
type TMutateString<T extends string> = Uppercase<T>;

// === FAIL: no-single-field-type (objectLiteral) ===

type TFailObjType = { id: string; rank: number };

// === FAIL: valid-container-type (constantProduct) ===

type TFailRecordA = Record<string, string>;
type TFailRecordD<T extends string> = Record<T, T>;

// === FAIL: require-rest-params-tuple (nonTupleParams) ===

type TFailFunc = (a: string, b: number) => void;

// Fix 3 gap: type ref that isn't actually a tuple
type TNotATuple = string;
type TFailNonTuple = (...args: TNotATuple) => void;

// === PASS: valid-container-type ===

type TPassRecordB<T extends string> = Record<T, TMutateString<T>>;
type TPassObjectA = { [K in TPassLiteralUnion]: TMutateString<K> };

// === PASS: require-rest-params-tuple ===

type TPassFuncArgs = [string, number];
type TPassFunc = (...args: TPassFuncArgs) => void;

export type {
    TPassLiteralUnion,
    TMutateString,
    TFailObjType,
    TFailRecordA,
    TFailRecordD,
    TFailFunc,
    TNotATuple,
    TFailNonTuple,
    TPassRecordB,
    TPassObjectA,
    TPassFuncArgs,
    TPassFunc,
};
