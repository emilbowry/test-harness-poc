type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TCallInput = [];
type TOperation = (...args: TCallInput) => number;
type TOutput = [TOperation, TOperation];
type TMake = (...args: TNumberCell) => TOutput;

export type {
    TNumberCell, TCellValue, TUnionCell,
    TCallInput, TOperation, TOutput, TMake
};
