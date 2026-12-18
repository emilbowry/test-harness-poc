import type { transferCompleteFor } from "../oracle/oracle.ts";

type TDeps = Parameters<typeof transferCompleteFor>;
type TRefinedState = [number, 0, number, number, number, number, number, number];
type TRefinedDeps = [TDeps[0], TDeps[1], TDeps[2], TRefinedState];
type TComplete = ReturnType<typeof transferCompleteFor<TRefinedDeps>>;
type TResult = [TRefinedDeps, [0]];
type TProbe = (...deps: TRefinedDeps) => 0;

export type {
    TDeps, TRefinedState, TRefinedDeps, TComplete, TResult, TProbe
};
