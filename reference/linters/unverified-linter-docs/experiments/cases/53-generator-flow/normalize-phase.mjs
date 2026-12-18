import { readFileSync, writeFileSync } from "node:fs";
const tp = "src/generator/generator.types.ts";
let t = readFileSync(tp, "utf8");
t = t.replace('type TTerminal<I extends TRequestId> = ["terminal", TTerminalOutcome<I>];', `type TTerminalSuccess<I extends TRequestId> = ["terminal-success", I, TValue];
type TTerminalFailure<I extends TRequestId> = ["terminal-failure", I, TError];
type TTerminal<I extends TRequestId> = TTerminalSuccess<I> |
    TTerminalFailure<I>;`);
t = t.replace(/type TImmediateState<I extends TRequestId> = ([\s\S]*?);/, `$&
type TImmediateFirst<I extends TRequestId> = ["active", TYieldFirst<I>,
    TNil, TTraceList];
type TImmediateSecond<I extends TRequestId> = ["active", TYieldSecond<I>,
    TNil, TTraceList];
type TImmediateAwait<I extends TRequestId> = ["active", TAwaitFinally<I>,
    TNil, TTraceList];`);
t = t.replace(/type TBeginNext = ([\s\S]*?)\) => TImmediateState<I>;/, 'type TBeginNext = $1) => TImmediateFirst<I>;');
t = t.replace(/type TDrainSettledArgs<I extends TRequestId> = [\s\S]*?\) => TDrained<I>;/, `type TResumeFirst = <I extends TRequestId>(
    ...args: TNextTrace<I>
) => TImmediateSecond<I>;
type TResumeSecond = <I extends TRequestId>(
    ...args: TNextTrace<I>
) => TImmediateAwait<I>;
type TSettleTerminalArgs<I extends TRequestId> = [TTerminal<I>, TTraceList];
type TSettleTerminal = <I extends TRequestId>(
    ...args: TSettleTerminalArgs<I>
) => TSettledDone<I>;`);
t = t.replace('    TDrainSettled,', '    TTerminal, TResumeFirst, TResumeSecond, TSettleTerminal,');
writeFileSync(tp, t);
const sp = "src/generator/generator.ts";
let s = readFileSync(sp, "utf8");
s = s.replace('    TDrainSettled,', '    TTerminal, TResumeFirst, TResumeSecond, TSettleTerminal,')
    .replace('    TTerminalOutcome,\n', '')
    .replace(`    [
        "terminal",
        [
            args[0][0], "fulfilled",
            args[0][1] === "return" ? args[0][2] : "undefined", true,
        ],
    ],`, `    [
        "terminal-success", args[0][0],
        args[0][1] === "return" ? args[0][2] : "undefined",
    ],`)
    .replace('"active", ["terminal", [args[0][0], "rejected", args[0][2]]],', '"active", ["terminal-failure", args[0][0], args[0][2]],')
    .replace('const resumeFirst: TBeginNext', 'const resumeFirst: TResumeFirst')
    .replace('const resumeSecond: TBeginNext', 'const resumeSecond: TResumeSecond')
    .replace(/    const outcome: TTerminalOutcome<[\s\S]*?return \["active", \["terminal", outcome\], \["nil"\], exited\];/, `    const phase: TTerminal<(typeof args)[1][0]> = args[0][0] === "return"
        ? ["terminal-success", args[1][0], args[0][1]]
        : ["terminal-failure", args[1][0], args[0][1]];
    return ["active", phase, ["nil"], exited];`)
    .replace('    const queue: TRequestList<(typeof args)[1][0]> = append(args[0][2], args[1]);', '    const queue: TRequestList<(typeof args)[1][0]> =\n        append(args[0][2], args[1]);')
    .replace(`const settleEnd: TSettleEnd = (...args) => args[0][0] === "terminal"
    ? [["idle", ["done"], args[1]], args[0][1]]
    : settleAwait(args[0], args[1]);`, `const settleTerminal: TSettleTerminal = (...args) =>
    args[0][0] === "terminal-success"
        ? [
            ["idle", ["done"], args[1]],
            [args[0][1], "fulfilled", args[0][2], true],
        ]
        : [
            ["idle", ["done"], args[1]],
            [args[0][1], "rejected", args[0][2]],
        ];

const settleEnd: TSettleEnd = (...args) => args[0][0] === "await-finally"
    ? settleAwait(args[0], args[1])
    : settleTerminal(args[0], args[1]);`)
    .replace(/const drainSettled: TDrainSettled = [\s\S]*?drainSettled\(settle\(args\[0\]\[1\], args\[0\]\[3\]\), args\[0\]\[2\], args\[1\]\);/, `const drainActive: TDrainActive = (...args) => {
    const settled: TSettled<(typeof args)[0][1][1]> =
        settle(args[0][1], args[0][3]);
    const outcomes: TOutcomeList<(typeof args)[0][1][1]> =
        append(args[1], settled[1]);
    return args[0][2][0] === "nil"
        ? [settled[0], outcomes]
        : drainCons(args[0][2], settled[0], outcomes);
};`);
writeFileSync(sp, s);
writeFileSync("phase-mapping.json", JSON.stringify({
    original: "../51-generator-invariants",
    mappings: [
        { before: ["terminal", ["I", "fulfilled", "V", true]], after: ["terminal-success", "I", "V"] },
        { before: ["terminal", ["I", "rejected", "E"]], after: ["terminal-failure", "I", "E"] },
    ],
    otherPhases: "unchanged",
    singleId: "Each active phase contains exactly one request-ID occurrence, at tuple index 1; terminal outcome status/done are determined by the phase tag.",
    outputOutcomes: "Unchanged native-observation outcome tuples, reconstructed during settlement.",
}, null, 2) + "\n");
