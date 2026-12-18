type TKeys = "left" | "right";

type TValue<K extends TKeys> = K | TKeys;

type TProduct = { [K in TKeys]: TValue<K> };

export type { TKeys, TValue, TProduct };
