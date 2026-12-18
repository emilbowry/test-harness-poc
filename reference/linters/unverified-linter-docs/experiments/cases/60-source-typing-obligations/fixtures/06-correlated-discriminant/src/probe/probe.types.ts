type TCell = ["number", number] | ["text", string];
type TInput = [TCell];
type TProbe = (...args: TInput) => TCell;

export type { TCell, TInput, TProbe };
