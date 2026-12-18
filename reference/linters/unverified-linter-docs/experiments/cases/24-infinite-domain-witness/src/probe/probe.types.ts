type TValue<K extends string> = [K];

type TProduct<D extends string> = { [K in D]: TValue<K> };

export type { TValue, TProduct };
