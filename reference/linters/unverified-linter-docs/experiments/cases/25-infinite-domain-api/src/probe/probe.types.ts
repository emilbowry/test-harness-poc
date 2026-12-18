type TValue<K extends string> = [K];

type TProduct<D extends string> = { [K in D]: TValue<K> };

type TInput<V extends TProduct<string>> = [V];

type TStep = <V extends TProduct<string>>(...input: TInput<V>) => V;

export type { TValue, TProduct, TInput, TStep };
