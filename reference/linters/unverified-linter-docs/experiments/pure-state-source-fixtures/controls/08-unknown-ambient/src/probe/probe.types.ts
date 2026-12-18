type TCell = [number];
type TDelta = [number];
type TPlainFactory = (...args: TDelta) => TCell;
type TUnknown = (...args: TDelta) => number;

export type {
    TCell, TDelta, TPlainFactory, TUnknown
};
