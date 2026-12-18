type TInput<V extends string> = [V];

type TStep = <V extends string>(...input: TInput<V>) => V;

export type { TInput, TStep };
