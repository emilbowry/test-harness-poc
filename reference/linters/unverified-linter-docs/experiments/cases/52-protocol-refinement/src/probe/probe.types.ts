type TInput = "7" | "-2";
type TIntValue = { tag: "Int"; value: TInput | "0" };
type TTextValue = { tag: "Text"; value: "accepted" | "other" };
type TIntLiteral = { kind: "literal"; value: TIntValue };
type TTextLiteral = { kind: "literal"; value: TTextValue };
type TReturn = { kind: "return"; value: TIntLiteral };
type TAudit = {
    kind: "perform";
    resource: "audit";
    operation: "emit";
    input: TTextLiteral;
    bind: "first" | "second";
    next: TProgram;
};
type TProgram = TReturn | TAudit;
type TArguments = [TInput];
type TBuild = (...args: TArguments) => TProgram;

export type {
    TInput, TIntValue, TTextValue, TIntLiteral, TTextLiteral, TReturn,
    TAudit, TProgram, TArguments, TBuild,
};
