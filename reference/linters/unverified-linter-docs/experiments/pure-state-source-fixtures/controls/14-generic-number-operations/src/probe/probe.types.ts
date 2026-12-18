type TInput<N extends number> = [N];
type TOutput<N extends number> = [
    N, number, number, number, number, number,
    boolean, boolean, boolean, boolean, boolean, boolean,
    number, number, number, number
];
type TFactory = <N extends number>(...args: TInput<N>) => TOutput<N>;

export type { TInput, TOutput, TFactory };
