type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TCallbackInput = [TUnionCell];
type TCallback = (...args: TCallbackInput) => number;
type TInput = [TNumberCell, TCallback];
type TProbe = (...args: TInput) => number;

export type {
    TNumberCell, TCellValue, TUnionCell,
    TCallbackInput, TCallback, TInput, TProbe
};
