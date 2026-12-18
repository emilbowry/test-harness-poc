type TPhase = 0 | 1 | 2;

type TState = [TPhase];

type TInput<V extends string> = [TState, V];

type TStep = <V extends string>(...input: TInput<V>) => V;

export type { TPhase, TState, TInput, TStep };
