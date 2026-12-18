type TInput<N extends number> = [N];
type TBox<N extends number> = [TInput<N>];
type TFactoryInput<N extends number> = [TBox<N>];
type TProbeInput = [TBox<number>, number, number];
type TApply<N extends number> = (...args: TInput<N>) => number;
type TFactory = <N extends number>(...args: TFactoryInput<N>) => TApply<N>;
type TIdentity = <N extends number>(...args: TInput<N>) => N;
type TProbe = (...args: TProbeInput) => number;
type TThrow = (...args: TInput<number>) => never;
type TBare = (...args: TInput<number>) => void;

export type {
    TInput, TFactoryInput, TApply, TFactory, TIdentity, TProbe, TThrow, TBare,
};
