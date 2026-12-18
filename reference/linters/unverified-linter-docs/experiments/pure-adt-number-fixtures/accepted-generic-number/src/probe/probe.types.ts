type TSingle<N extends number> = [N];
type TPair = [number, number];
type TSame = <N extends number>(...args: TSingle<N>) => N;
type TIncrement = <N extends number>(...args: TSingle<N>) => number;
type TBinary = (...args: TPair) => number;
type TUnary = (...args: TSingle<number>) => number;

export type { TSame, TIncrement, TBinary, TUnary };
