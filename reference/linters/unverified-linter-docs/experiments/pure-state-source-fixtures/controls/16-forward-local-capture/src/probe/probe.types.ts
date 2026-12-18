type TCell = [number];
type TStep = (...args: TCell) => TCell;
type TOutput = [TStep];
type TFactory = (...args: TCell) => TOutput;

export type { TCell, TStep, TOutput, TFactory };
