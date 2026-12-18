type TKeys = "left" | "right";

type TProduct = { [K in TKeys]: K };

export type { TKeys, TProduct };
