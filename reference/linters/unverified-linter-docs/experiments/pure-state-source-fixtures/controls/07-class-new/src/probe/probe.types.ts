type TCell = [number];
type TDelta = [number];
type TPlainFactory = (...args: TDelta) => TCell;

export type {
    TCell, TDelta, TPlainFactory
};
