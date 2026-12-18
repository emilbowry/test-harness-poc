type TState = [number, number];
type TAdvanceInputs = [TState, number];
type TAdvance = (...args: TAdvanceInputs) => TState;

export type { TState, TAdvance };
