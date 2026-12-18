type TKeys = "left" | "right";

type TValue<K extends TKeys> = [K];

type TProduct = { [K in TKeys as Uppercase<K>]: TValue<K> };

export type { TKeys, TValue, TProduct };
