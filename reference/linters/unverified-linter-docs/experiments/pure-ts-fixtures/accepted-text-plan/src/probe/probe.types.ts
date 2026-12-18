type TInput = [string];

type TCopy = (...input: TInput) => string;

type TValue = { tag: "Text"; value: string };

type TLiteral = { kind: "literal"; value: TValue };

type TPlan = { kind: "return"; value: TLiteral };

type TBuild = (...input: TInput) => TPlan;

export type { TInput, TCopy, TValue, TLiteral, TPlan, TBuild };
