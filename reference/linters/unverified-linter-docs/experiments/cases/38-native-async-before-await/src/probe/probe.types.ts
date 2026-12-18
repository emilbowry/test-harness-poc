type TPhase = 0 | 1 | 2;

type TState = [TPhase];

type TInput<V extends string> = [V];

type TAsyncStep = <V extends string>(...input: TInput<V>) => Promise<V>;

export type { TPhase, TState, TInput, TAsyncStep };
