type TCell = [number];
type TDelta = [number];
type TPlainFactory = (...args: TDelta) => TCell;
type TPair = [number, number];
type TBinary = (...args: TPair) => number;
type TMath = { [K in "max"]: TBinary };

export type {
    TCell, TDelta, TPlainFactory, TPair, TBinary, TMath
};
