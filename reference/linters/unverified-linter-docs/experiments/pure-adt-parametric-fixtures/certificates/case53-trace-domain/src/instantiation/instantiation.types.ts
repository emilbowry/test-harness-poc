import type { trace as sourceEntry } from "../generator/generator.ts";
import type { TTraceList as TArgument0 } from "../generator/generator.types.ts";

type TEntry = typeof sourceEntry<TArgument0>;
type TInstantiatedResult = ReturnType<TEntry>;
type TResultArguments = [TInstantiatedResult];
type TResultProbe = (...args: TResultArguments) => TInstantiatedResult;
export type { TArgument0, TEntry, TResultProbe };
