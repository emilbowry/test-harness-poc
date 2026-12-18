import type { TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";
const invalid: TState = ["idle", ["first"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
export { invalid };
