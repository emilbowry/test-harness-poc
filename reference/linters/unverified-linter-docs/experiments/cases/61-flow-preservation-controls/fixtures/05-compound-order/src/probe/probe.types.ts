type TNumberCell = [number];
type TInput = [TNumberCell];
type TOperation = (...args: TInput) => number;

export type { TNumberCell, TInput, TOperation };
