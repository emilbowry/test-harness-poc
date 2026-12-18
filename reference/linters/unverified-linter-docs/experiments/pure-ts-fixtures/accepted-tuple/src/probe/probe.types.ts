type TInput<V extends string> = [V];

type TCopy = <V extends string>(...input: TInput<V>) => V;

type TTuple<V extends string> = ["pure", V];

type TBuild = <V extends string>(...input: TInput<V>) => TTuple<V>;

export type { TInput, TCopy, TTuple, TBuild };
