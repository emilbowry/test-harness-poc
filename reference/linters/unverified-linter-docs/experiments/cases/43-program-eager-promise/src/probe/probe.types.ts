type TPhase = 0 | 1 | 2;

type TState = [TPhase];

type TInput<V extends string> = [V];

type TProgram<V extends string> = ["await", Promise<V>];

type TBuild = <V extends string>(...input: TInput<V>) => TProgram<V>;

export type { TPhase, TState, TInput, TProgram, TBuild };
