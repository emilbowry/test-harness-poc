import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const old = resolve(root, "../51-generator-invariants");
const out = resolve(root, "../../results/53-generator-flow");
mkdirSync(out, { recursive: true });
copyFileSync(resolve(old, "package.json"), resolve(root, "package.json"));
writeFileSync(resolve(root, "CONFIG.pkl"), readFileSync(resolve(old, "CONFIG.pkl"), "utf8").replace("probe-generator-invariants", "probe-generator-flow"));
let types = readFileSync(resolve(old, "src/generator/generator.types.ts"), "utf8");
const indexed = [
    "TNext", "TReturn", "TThrow", "TSuccessRequest", "TAbruptRequest", "TRequest",
    "TFirstOutcome", "TSecondOutcome", "TCleanupOutcome", "TYieldOutcome", "TReturnOutcome", "TThrowOutcome", "TTerminalOutcome", "TOutcome",
    "TYieldFirst", "TYieldSecond", "TYieldFinally", "TTerminal", "TAwaitFinally", "TEndPhase", "TAfterSecondPhase", "TAfterFirstPhase", "TActivePhase",
    "TRequestList", "TRequestCons", "TOutcomeList", "TActiveState", "TImmediateState", "TState", "TSettledFirst", "TSettledSecond", "TSettledFinally", "TSettledDone", "TSettled", "TDrained",
    "TRequestTrace", "TSuccessTrace", "TNextTrace", "TFinallyYieldArgs", "TBodyNextArgs", "TBodyAbruptArgs", "TBodyRequestArgs", "TFinallyNextArgs", "TFinallyRequestArgs", "TResumableArgs", "TAfterStartArgs", "TEnqueueIdleArgs", "TEnqueueActiveArgs", "TEnqueueArgs", "TSettleEndArgs", "TSettleAwaitArgs", "TSettleAfterSecondArgs", "TSettleAfterFirstArgs", "TSettleArgs", "TDrainConsArgs", "TDrainActiveArgs", "TDrainArgs",
];
const stages = ["TRequestStage", "TCompletedSuccess", "TBeginNext", "TFinallyYield", "TBodyNext", "TBodyAbrupt", "TBodyRequest", "TFinallyNext", "TFinallyRequest", "TResumable", "TAfterStart", "TEnqueueIdle", "TEnqueueActive", "TEnqueue", "TSettleEnd", "TSettleAwait", "TSettleAfterSecond", "TSettleAfterFirst", "TSettle", "TDrainCons", "TDrainActive", "TDrain"];
const traceIndexed = ["TIdleStartState", "TIdleFirstState", "TIdleSecondState", "TIdleFinallyState", "TIdleDoneState", "TIdleState"];
types = types.replace(/type (\w+)([^=]*?)= ([\s\S]*?);/g, (all, name, params, body) => {
    if (indexed.includes(name) || stages.includes(name)) {
        for (const ref of indexed) body = body.replace(new RegExp(`\\b${ref}\\b`, "g"), `${ref}<I>`);
        body = body.replace(/\bTRequestId\b/g, "I");
        return stages.includes(name)
            ? `type ${name} = <I extends TRequestId>${body};`
            : `type ${name}<I extends TRequestId = TRequestId> = ${body};`;
    }
    return all;
});
for (const name of traceIndexed) {
    types = types.replace(new RegExp(`type ${name} = ([\\s\\S]*?);`), (_, body) => {
        body = body.replace(/\bTTraceList\b/g, "L");
        for (const ref of traceIndexed) body = body.replace(new RegExp(`\\b${ref}\\b`, "g"), `${ref}<L>`);
        return `type ${name}<L extends TTraceList = TTraceList> = ${body};`;
    });
}
types = types.replace("type TActiveState<I extends TRequestId = TRequestId> = [\"active\", TActivePhase<I>, TRequestList<I>, TTraceList];", "type TActiveState<I extends TRequestId = TRequestId, L extends TTraceList = TTraceList> = [\"active\", TActivePhase<I>, TRequestList<I>, L];")
    .replace("type TState<I extends TRequestId = TRequestId> = TIdleState | TActiveState<I>;", "type TState<I extends TRequestId = TRequestId, L extends TTraceList = TTraceList> = TIdleState<L> | TActiveState<I, L>;")
    .replace("type TTraceOfArgs = [TState];\ntype TTraceOf = (...args: TTraceOfArgs) => TTraceList;", "type TTraceOfArgs<L extends TTraceList> = [TState<TRequestId, L>];\ntype TTraceOf = <L extends TTraceList>(...args: TTraceOfArgs<L>) => L;")
    .replace("type TSettleAwait = <I extends TRequestId>(...args: TSettleAwaitArgs<I>) => TSettled<I>;", "type TSettleAwait = <I extends TRequestId>(...args: TSettleAwaitArgs<I>) => TSettledFinally<I>;");
const extra = `type TSettleFirstArgs<I extends TRequestId> = [TYieldFirst<I>, TTraceList];
type TSettleFirst = <I extends TRequestId>(...args: TSettleFirstArgs<I>) => TSettledFirst<I>;
type TSettleSecondArgs<I extends TRequestId> = [TYieldSecond<I>, TTraceList];
type TSettleSecond = <I extends TRequestId>(...args: TSettleSecondArgs<I>) => TSettledSecond<I>;
type TSettleFinallyArgs<I extends TRequestId> = [TYieldFinally<I>, TTraceList];
type TSettleFinally = <I extends TRequestId>(...args: TSettleFinallyArgs<I>) => TSettledFinally<I>;
`;
types = types.replace("export type {", extra + "\nexport type {\n    TSettleFirst, TSettleSecond, TSettleFinally,\n    TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs, TDrainActiveArgs,");
writeFileSync(resolve(root, "src/generator/generator.types.ts"), types);
let source = readFileSync(resolve(old, "src/generator/generator.ts"), "utf8");
source = source.replace("import type {", "import type {\n    TRequestId, TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs, TDrainActiveArgs,\n    TSettleFirst, TSettleSecond, TSettleFinally,");
for (const [name, alias, args] of [["finallyNext", "TFinallyNext", "TFinallyNextArgs"], ["enqueueActive", "TEnqueueActive", "TEnqueueActiveArgs"], ["drainCons", "TDrainCons", "TDrainConsArgs"], ["drainActive", "TDrainActive", "TDrainActiveArgs"]]) {
    source = source.replace(`const ${name}: ${alias} = (...args) =>`, `const ${name}: ${alias} = <I extends TRequestId>(...args: ${args}<I>) =>`);
}
for (const name of ["TTerminalOutcome", "TRequestList", "TImmediateState", "TSettled", "TOutcomeList"]) {
    source = source.replace(new RegExp(`: ${name} =`, "g"), `: ${name}<I> =`);
}
source = source.replace(`const settleAfterSecond: TSettleAfterSecond = (...args) =>
    args[0][0] === "yield-finally"
        ? [
            ["idle", ["finally", args[0][2]], args[1]],
            [args[0][1], "fulfilled", "cleanup", false],
        ]
        : settleEnd(args[0], args[1]);`, `const settleFinally: TSettleFinally = (...args) => [
    ["idle", ["finally", args[0][2]], args[1]],
    [args[0][1], "fulfilled", "cleanup", false],
];

const settleAfterSecond: TSettleAfterSecond = (...args) =>
    args[0][0] === "yield-finally"
        ? settleFinally(args[0], args[1])
        : settleEnd(args[0], args[1]);`);
source = source.replace(`const settleAfterFirst: TSettleAfterFirst = (...args) =>
    args[0][0] === "yield-second"
        ? [
            ["idle", ["second"], args[1]],
            [args[0][1], "fulfilled", "second", false],
        ]
        : settleAfterSecond(args[0], args[1]);`, `const settleSecond: TSettleSecond = (...args) => [
    ["idle", ["second"], args[1]],
    [args[0][1], "fulfilled", "second", false],
];

const settleAfterFirst: TSettleAfterFirst = (...args) =>
    args[0][0] === "yield-second"
        ? settleSecond(args[0], args[1])
        : settleAfterSecond(args[0], args[1]);`);
source = source.replace(`const settle: TSettle = (...args) => args[0][0] === "yield-first"
    ? [
        ["idle", ["first"], args[1]],
        [args[0][1], "fulfilled", "first", false],
    ]
    : settleAfterFirst(args[0], args[1]);`, `const settleFirst: TSettleFirst = (...args) => [
    ["idle", ["first"], args[1]],
    [args[0][1], "fulfilled", "first", false],
];

const settle: TSettle = (...args) => args[0][0] === "yield-first"
    ? settleFirst(args[0], args[1])
    : settleAfterFirst(args[0], args[1]);`);
writeFileSync(resolve(root, "src/generator/generator.ts"), source);
const runner = `import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/53-generator-flow", process.argv[2] ?? "current");
mkdirSync(out, { recursive:true });
const records = [];
for (const command of ["check", "build", "lint"]) {
 const r = spawnSync(command, [], {cwd:root,encoding:"utf8",maxBuffer:20*1024*1024});
 for (const stream of ["stdout", "stderr"]) writeFileSync(resolve(out, command+"."+stream+".txt"),r[stream] ?? "");
 records.push({command,status:r.status,signal:r.signal});
 console.log(command,r.status,r.stdout,r.stderr);
}
const files = ["src/generator/generator.types.ts", "src/generator/generator.ts", "dist/generator/generator.js"];
const hashes = files.map(path => { const bytes=readFileSync(resolve(root,path)); mkdirSync(dirname(resolve(out,path)),{recursive:true}); copyFileSync(resolve(root,path),resolve(out,path)); return {path,sha256:createHash("sha256").update(bytes).digest("hex")}; });
writeFileSync(resolve(out,"status.json"),JSON.stringify({records,hashes,node:process.execPath,version:process.version},null,2)+"\\n");
`;
writeFileSync(resolve(root, "run-candidate.mjs"), runner);
