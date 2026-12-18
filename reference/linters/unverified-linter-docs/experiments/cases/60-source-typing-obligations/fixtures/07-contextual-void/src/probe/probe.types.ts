type TInput = [];
type TAction = (...args: TInput) => void;
type TProbe = (...args: TInput) => boolean;

export type { TInput, TAction, TProbe };
