type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TInput = [TNumberCell, TUnionCell];
type TProbe = (...args: TInput) => number;

export type { TNumberCell, TCellValue, TUnionCell, TInput, TProbe };
