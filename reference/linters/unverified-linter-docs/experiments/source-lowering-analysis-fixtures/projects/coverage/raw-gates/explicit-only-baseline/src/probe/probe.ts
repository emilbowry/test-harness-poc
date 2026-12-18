import type {
    TInput, TFactoryInput, TApply, TFactory, TIdentity, TProbe, TThrow, TBare,
} from "./probe.types.ts";

const make: TFactory = <N extends number>(
    ...args: TFactoryInput<N>
): TApply<N> => {
    const captured: N = args[0][0][0];
    const apply: TApply<N> = (...next) => (-captured + next[0]);
    return apply;
};

const identity: TIdentity = <N extends number>(...args: TInput<N>): N => args[0];

const probe: TProbe = (...args) =>
    (make<number>(args[0])(identity<number>(args[1])) + args[1] + args[2]);

const reject: TThrow = (...args) => {
    throw -args[0];
};

const bare: TBare = (...args) => {
    identity<number>(args[0]);
    return;
};

export { probe, reject, bare };
