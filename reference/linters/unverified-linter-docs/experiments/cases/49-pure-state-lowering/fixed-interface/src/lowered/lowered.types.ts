type TInteger =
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

type TInput<I extends TInteger> = [I, TInteger];
type TOutput<I extends TInteger> = [I, I];
type TLower = <I extends TInteger>(...args: TInput<I>) => TOutput<I>;

export type { TInteger, TInput, TOutput, TLower };
