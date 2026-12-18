type TKeys = "left" | "right";

type TValue<K extends TKeys> = [K];

type TProduct = { [K in TKeys as "BOTH"]: TValue<K> };

export type { TKeys, TValue, TProduct };
