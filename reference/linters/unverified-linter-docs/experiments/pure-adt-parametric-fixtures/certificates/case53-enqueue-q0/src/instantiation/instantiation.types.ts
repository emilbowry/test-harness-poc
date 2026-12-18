import type { enqueue as sourceEntry } from "../generator/generator.ts";

type TArgument0 = "q0";
type TEntry = typeof sourceEntry<TArgument0>;
type TInstantiatedResult = ReturnType<TEntry>;
type TResultArguments = [TInstantiatedResult];
type TResultProbe = (...args: TResultArguments) => TInstantiatedResult;
export type { TArgument0, TEntry, TResultProbe };
