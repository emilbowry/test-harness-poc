type TInput = [number];
type TFactory = (...args: TInput) => TInput;
type TShift = (...args: TInput) => number;

export type { TInput, TFactory, TShift };
