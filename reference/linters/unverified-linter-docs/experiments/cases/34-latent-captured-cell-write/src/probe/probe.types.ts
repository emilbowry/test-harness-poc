type TPhase = 0 | 1 | 2;

type TState = [TPhase];

type TStateInput<S extends TState> = [S];

type TInput<V extends string> = [V];

type TResult<S extends TState, V extends string> = [S, V];

type TSecond<S extends TState> = <V extends string>(
    ...input: TInput<V>
) => TResult<S, V>;

type TFirst = <S extends TState>(...state: TStateInput<S>) => TSecond<S>;

export type { TPhase, TState, TStateInput, TInput, TResult, TSecond, TFirst };
