import { readFileSync, writeFileSync } from "node:fs";
const path = "src/generator/generator.types.ts";
let types = readFileSync(path, "utf8");
types = types.replace(/type TImmediateState<I extends TRequestId> = [\s\S]*?type TState</, `type TImmediateForPhase<P extends TActivePhase<TRequestId>> = [
    "active", P, TNil, TTraceList,
];
type TImmediateState<I extends TRequestId> =
    TImmediateForPhase<TActivePhase<I>>;
type TStartResult<I extends TRequestId> = TYieldFirst<I> | TTerminal<I>;
type TBodyNextResult<I extends TRequestId> = TYieldSecond<I> |
    TAwaitFinally<I>;
type TBodyAbruptResult<I extends TRequestId> = TAwaitFinally<I> |
    TYieldFinally<I>;
type TBodyResult<I extends TRequestId> = TBodyNextResult<I> |
    TYieldFinally<I>;
type TResumableResult<I extends TRequestId> = TBodyResult<I> | TTerminal<I>;
type TState<`);
types = types.replace(/type TRequestStage = <I extends TRequestId>\([\s\S]*?\) => TImmediateState<I>;/, `type TCompleted = <I extends TRequestId>(
    ...args: TRequestTrace<I>
) => TImmediateForPhase<TTerminal<I>>;
type TStartRequest = <I extends TRequestId>(
    ...args: TRequestTrace<I>
) => TImmediateForPhase<TStartResult<I>>;`);
const phases = {
    TCompletedSuccess: "TTerminalSuccess", TBeginNext: "TYieldFirst",
    TResumeFirst: "TYieldSecond", TResumeSecond: "TAwaitFinally",
    TFinallyYield: "TYieldFinally", TFinallyNext: "TTerminal",
    TFinallyRequest: "TTerminal", TBodyNext: "TBodyNextResult",
    TBodyAbrupt: "TBodyAbruptResult", TBodyRequest: "TBodyResult",
    TResumable: "TResumableResult", TAfterStart: "TResumableResult",
};
for (const [name, phase] of Object.entries(phases)) {
    types = types.replace(new RegExp(`(type ${name} = <I extends TRequestId>\\([\\s\\S]*?\\) => )[^;]+;`), `$1TImmediateForPhase<${phase}<I>>;`);
}
types = types.replace("TRequestStage", "TCompleted, TStartRequest");
writeFileSync(path, types);
const sourcePath = "src/generator/generator.ts";
let source = readFileSync(sourcePath, "utf8")
    .replace("TRequestStage", "TCompleted, TStartRequest")
    .replace("const completed: TRequestStage", "const completed: TCompleted")
    .replace("const startRequest: TRequestStage", "const startRequest: TStartRequest");
writeFileSync(sourcePath, source);
