type TInput<V extends string> = [V];

type TResult<V extends string> = [number, V];

type TStep = <V extends string>(...input: TInput<V>) => TResult<V>;

export type { TInput, TResult, TStep };
