type TCell<V extends number> = [V];

type TPair<L extends number, R extends number> = [L, R];

type TSecond<L extends number> = <R extends number>(
    ...right: TCell<R>
) => TPair<L, R>;

type TFirst = <L extends number>(...left: TCell<L>) => TSecond<L>;

export type { TCell, TPair, TSecond, TFirst };
