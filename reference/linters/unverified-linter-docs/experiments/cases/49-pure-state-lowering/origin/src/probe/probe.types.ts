type TInt =
    | "0"
    | "1"
    | "-1"
    | "2"
    | "-2"
    | "7"
    | "-7"
    | "9007199254740993"
    | "-9007199254740993"
    | "999999999999999999999999999999999999999999"
    | "-999999999999999999999999999999999999999999";
type TIntValue = { tag: "Int"; value: TInt };
type TUnitValue = { tag: "Unit" };
type TIntLiteral = { kind: "literal"; value: TIntValue };
type TUnitLiteral = { kind: "literal"; value: TUnitValue };
type TRef = { kind: "ref"; name: "observed" };
type TReturn = { kind: "return"; value: TRef };
type TRead = {
    kind: "perform";
    resource: "counter";
    operation: "read";
    input: TUnitLiteral;
    bind: "observed";
    next: TReturn;
};
type TWrite = {
    kind: "perform";
    resource: "counter";
    operation: "write";
    input: TIntLiteral;
    bind: "written";
    next: TRead;
};
type TInput = [TInt];
type TBuild = (...args: TInput) => TWrite;

export type {
    TInt, TIntValue, TUnitValue, TIntLiteral, TUnitLiteral, TRef, TReturn,
    TRead, TWrite, TInput, TBuild,
};
