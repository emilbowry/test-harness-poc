type TKeys = "left" | "right";

type TProduct = { [K in TKeys as Extract<TKeys, K>]: K };

export type { TKeys, TProduct };
