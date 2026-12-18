import type { identity as sourceEntry } from "../probe/probe.ts";
import type { TCallable as TArgument0 } from "../probe/probe.types.ts";

type TEntry = typeof sourceEntry<TArgument0>;
type TInstantiatedResult = ReturnType<TEntry>;
type TResultArguments = [TInstantiatedResult];
type TResultProbe = (...args: TResultArguments) => TInstantiatedResult;
export type { TArgument0, TEntry, TResultProbe };
