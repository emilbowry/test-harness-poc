type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TOriginal = [TNumberCell];
type TFresh = [TUnionCell];
type TProbe = (...args: TNumberCell) => number;

export type {
    TNumberCell, TCellValue, TUnionCell, TOriginal, TFresh, TProbe
};
