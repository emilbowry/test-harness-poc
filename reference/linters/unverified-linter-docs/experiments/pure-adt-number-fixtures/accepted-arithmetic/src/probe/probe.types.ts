type TPair = [number, number];
type TSingle = [number];
type TTriple = [number, number, number];
type TBinary = (...args: TPair) => number;
type TUnary = (...args: TSingle) => number;
type TCompare = (...args: TPair) => boolean;
type TGrouped = (...args: TTriple) => number;

export type { TBinary, TUnary, TCompare, TGrouped };
