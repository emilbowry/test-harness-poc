type TNumberInput = [number];
type TFunction = (...args: TNumberInput) => number;
type TSlot = [TFunction];
type TReplaceInput = [TSlot];
type TReplace = (...args: TReplaceInput) => number;
type TInput = [];
type TOutput = [number, number];
type TProbe = (...args: TInput) => TOutput;

export type {
    TNumberInput, TFunction, TSlot, TReplaceInput,
    TReplace, TInput, TOutput, TProbe
};
