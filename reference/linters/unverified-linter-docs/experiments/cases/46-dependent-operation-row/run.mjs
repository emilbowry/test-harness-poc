import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const fixtureRoot = dirname(fileURLToPath(import.meta.url));
const experimentsRoot = resolve(fixtureRoot, "../..");
const resultsRoot = resolve(
    experimentsRoot, "results/46-dependent-operation-row",
);
const productSource = `import { READ, WRITE_INPUT, DONE, ONE } from "./probe.consts.ts";
import type {
    TOperation,
    TBit,
    TResume,
    TRequestCase,
} from "./probe.types.ts";

const afterEither: TResume<TOperation, TBit> = (...input) => [
    DONE,
    input[0] ?? ONE,
];

const unsealed: TRequestCase<TOperation, TBit> = [
    READ,
    WRITE_INPUT,
    afterEither,
];

export { unsealed };
`;
const variants = [
    {
        name: "positive",
        expectedCheck: 0,
        description: "Correlated read/write requests and replies, with named pure continuations.",
        source: null,
    },
    {
        name: "wrong-input",
        expectedCheck: 1,
        description: "A read operation paired with the two-component write input is rejected.",
        source: `import { READ, WRITE_INPUT } from "./probe.consts.ts";
import { afterRead } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongInput: TRequest<TBit> = [READ, WRITE_INPUT, afterRead];

export { wrongInput };
`,
    },
    {
        name: "wrong-reply",
        expectedCheck: 1,
        description: "A read reply carrying the write operation's unit result is rejected.",
        source: `import { READ, UNIT } from "./probe.consts.ts";
import type { TReply } from "./probe.types.ts";

const wrongReply: TReply = [READ, UNIT];

export { wrongReply };
`,
    },
    {
        name: "wrong-continuation",
        expectedCheck: 0,
        description: "Observed unsafe alias control: a read request carrying a write-only continuation is accepted.",
        source: `import { READ, READ_INPUT } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongContinuation: TRequest<TBit> = [READ, READ_INPUT, afterWrite];

export { wrongContinuation };
`,
    },
    {
        name: "direct-wrong-continuation-call",
        expectedCheck: 1,
        description: "Calling the same write continuation directly with a read result is rejected.",
        source: `import { ONE } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TProgram, TBit } from "./probe.types.ts";

const wrongCall: TProgram<TBit> = afterWrite(ONE);

export { wrongCall };
`,
    },
    {
        name: "flat-continuation-alias",
        expectedCheck: 0,
        description: "Isolation: compare operation-indexed continuation aliases with a nonrecursive scalar result.",
        types: `type TFlatResume<K extends TOperation> = (
    ...input: TReplyInput<K>
) => TBit;

export type { TFlatResume };
`,
        source: `import { ONE } from "./probe.consts.ts";
import type { TFlatResume, TRead, TWrite } from "./probe.types.ts";

const flatWrite: TFlatResume<TWrite> = (...input) => ONE;

const mismatched: TFlatResume<TRead> = flatWrite;

export { mismatched };
`,
    },
    {
        name: "explicit-continuation-type",
        expectedCheck: 1,
        description: "Isolation: a monomorphic target arrow expands the selected reply domain instead of reusing TResume.",
        types: `type TReadResume = (...input: TReplyInput<TRead>) => TProgram<TBit>;

export type { TReadResume };
`,
        source: `import { afterWrite } from "./probe.ts";
import type { TReadResume } from "./probe.types.ts";

const mismatched: TReadResume = afterWrite;

export { mismatched };
`,
    },
    {
        name: "used-write-reply",
        expectedCheck: 0,
        description: "Isolation: the incorrectly admitted continuation reads a structured write receipt; a read bit produces an undefined result.",
        transforms: {
            "probe.types.ts": source => source.replace(
                "type TWriteRow = [TWriteInput, TUnit];",
                "type TWriteReceipt = [TWrite, TBit];\n\ntype TWriteRow = [TWriteInput, TWriteReceipt];",
            ),
            "probe.ts": source => source.replace(
                "(...input) => [DONE, ONE];",
                "(...input) => [DONE, input[0][1]];",
            ).replace(
                "const writeReply: TReply = [WRITE, UNIT];",
                "const writeReply: TReply = [WRITE, [WRITE, ONE]];",
            ),
        },
        runtime: `const p = await import("./dist/probe/violation.js");
const returned = p.wrongContinuation[2](1);
console.log(JSON.stringify({returnedTag:returned[0], resultIsUndefined:returned[1]===undefined}));`,
        source: `import { READ, READ_INPUT } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongContinuation: TRequest<TBit> = [READ, READ_INPUT, afterWrite];

export { wrongContinuation };
`,
    },
    {
        name: "unsealed-product-control",
        expectedCheck: 0,
        description: "Instantiating the raw case with the union loses correlation and admits read plus write input.",
        source: productSource,
    },
    {
        name: "reject-unsealed-product",
        expectedCheck: 1,
        description: "The incorrectly coupled raw product cannot enter the distributed request union.",
        source: productSource.replace(
            "    TRequestCase,",
            "    TRequestCase,\n    TRequest,",
        ).replace(
            "export { unsealed };",
            "const rejected: TRequest<TBit> = unsealed;\n\nexport { rejected };",
        ),
    },
    ...[
        ["contravariant", "in"],
        ["invariant", "in out"],
    ].flatMap(([name, annotation]) => [
        {
            name: `${name}-positive`,
            expectedCheck: 0,
            description: `Declaration control: annotate TResume with ${annotation} K while retaining the valid baseline requests.`,
            transforms: {
                "probe.types.ts": source => source.replace(
                    "type TResume<K extends",
                    `type TResume<${annotation} K extends`,
                ),
            },
            source: `import { readRequest, writeRequest } from "./probe.ts";

export { readRequest, writeRequest };
`,
        },
        {
            name: `${name}-wrong-continuation`,
            expectedCheck: 1,
            description: `Correlation control: annotate TResume with ${annotation} K and assign the write-only continuation to a read request.`,
            transforms: {
                "probe.types.ts": source => source.replace(
                    "type TResume<K extends",
                    `type TResume<${annotation} K extends`,
                ),
            },
            source: `import { READ, READ_INPUT } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongContinuation: TRequest<TBit> = [READ, READ_INPUT, afterWrite];

export { wrongContinuation };
`,
        },
    ]),
    ...[false, true].map(mismatched => ({
        name: mismatched ? "data-code-wrong-continuation" : "data-code-positive",
        expectedCheck: mismatched ? 1 : 0,
        description: mismatched
            ? "First-order comparison: a read request cannot carry the write continuation code and environment."
            : "First-order comparison: each operation row selects a continuation code and its environment; no callback is stored in these data requests.",
        transforms: {
            "probe.types.ts": source => source.replace(
                "type TReadRow = [TReadInput, TBit];",
                'type TAfterRead = "after-read";\n\ntype TReadRow = [TReadInput, TBit, TAfterRead, TUnit];',
            ).replace(
                "type TWriteRow = [TWriteInput, TUnit];",
                'type TAfterWrite = "after-write";\n\ntype TWriteRow = [TWriteInput, TUnit, TAfterWrite, TBit];',
            ),
        },
        types: `type TDataResume<K extends TOperation> = [
    TSignature[K][2],
    TSignature[K][3],
];

type TDataRequestCase<K extends TOperation> = [
    K,
    TSignature[K][0],
    TDataResume<K>,
];

type TDataRequestCases = {
    [K in TOperation]: TDataRequestCase<K>
};

type TDataRequest = TDataRequestCases[TOperation];

export type { TAfterRead, TAfterWrite, TDataResume, TDataRequest };
`,
        source: `import { READ, WRITE, READ_INPUT, WRITE_INPUT, UNIT, ONE } from "./probe.consts.ts";
import type {
    TAfterRead, TAfterWrite, TDataResume, TDataRequest, TRead, TWrite,
} from "./probe.types.ts";

const AFTER_READ: TAfterRead = "after-read";

const AFTER_WRITE: TAfterWrite = "after-write";

const readResume: TDataResume<TRead> = [AFTER_READ, UNIT];

const writeResume: TDataResume<TWrite> = [AFTER_WRITE, ONE];

const readRequest: TDataRequest = [READ, READ_INPUT, ${mismatched ? "writeResume" : "readResume"}];

const writeRequest: TDataRequest = [WRITE, WRITE_INPUT, writeResume];

export { readRequest, writeRequest };
`,
    })),
];

const usedReply = variants.find(variant => variant.name === "used-write-reply");
variants.push({
    ...usedReply,
    name: "used-write-reply-typed-call",
    description: "The checked TypeScript source calls the incorrectly admitted read continuation with a typed read bit and exports its claimed TProgram<TBit> result; runtime only observes that result.",
    source: usedReply.source.replace(
        'import { READ, READ_INPUT }',
        'import { READ, READ_INPUT, ONE }',
    ).replace(
        'import type { TRequest, TBit }',
        'import type { TRequest, TBit, TProgram }',
    ).replace(
        "export { wrongContinuation };",
        "const returned: TProgram<TBit> = wrongContinuation[2](ONE);\n\nexport { wrongContinuation, returned };",
    ),
    runtime: `const p = await import("./dist/probe/violation.js");
console.log(JSON.stringify({returnedTag:p.returned[0], resultIsUndefined:p.returned[1]===undefined}));`,
});

const commandPath = name => process.env.PATH.split(":")
    .map(directory => resolve(directory, name)).find(existsSync);
const runtimeIdentity = {
    node: process.execPath,
    version: process.version,
    commands: Object.fromEntries(
        ["check", "lint", "build", "linter-ts"].map(
            name => [name, commandPath(name)],
        ),
    ),
};
const canonicalNames = readdirSync(resolve(fixtureRoot, "src/probe")).sort();
const canonicalSources = canonicalNames.map(name => [
    name,
    readFileSync(resolve(fixtureRoot, "src/probe", name), "utf8"),
]);
const outcomes = [];
mkdirSync(resultsRoot, { recursive: true });
const selected = new Set(process.argv.slice(2));

for (const variant of variants) {
    if (selected.size > 0 && !selected.has(variant.name)) continue;
    const projectRoot = variant.source === null
        ? fixtureRoot : resolve(fixtureRoot, "variants", variant.name);
    const resultRoot = resolve(resultsRoot, variant.name);
    mkdirSync(resultRoot, { recursive: true });
    if (variant.source !== null) {
        mkdirSync(resolve(projectRoot, "src/probe"), { recursive: true });
        writeFileSync(resolve(projectRoot, "CONFIG.pkl"),
            `amends "modulepath:/CONFIG.types.pkl"\n\nname = "probe-operation-${variant.name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`);
        writeFileSync(resolve(projectRoot, "package.json"),
            readFileSync(resolve(fixtureRoot, "package.json")));
        for (const [name, source] of canonicalSources) {
            const transformed = variant.transforms?.[name]?.(source) ?? source;
            const extra = name === "probe.types.ts" ? variant.types ?? "" : "";
            writeFileSync(resolve(projectRoot, "src/probe", name), transformed + extra);
        }
        writeFileSync(resolve(projectRoot, "src/probe/violation.ts"), variant.source);
    }
    const sourceFiles = readdirSync(resolve(projectRoot, "src/probe")).sort()
        .map(name => ({
            path: `src/probe/${name}`,
            sha256: createHash("sha256").update(
                readFileSync(resolve(projectRoot, "src/probe", name)),
            ).digest("hex"),
        }));
    const commands = [];
    for (const command of ["check", "lint", "build"]) {
        const started = new Date().toISOString();
        const result = spawnSync(command, [], {
            cwd: projectRoot, encoding: "utf8", maxBuffer: 20 * 1024 * 1024,
        });
        writeFileSync(resolve(resultRoot, `${command}.stdout.txt`), result.stdout ?? "");
        writeFileSync(resolve(resultRoot, `${command}.stderr.txt`), result.stderr ?? "");
        commands.push({
            command, cwd: projectRoot, started, status: result.status,
            signal: result.signal, error: result.error?.message ?? null,
        });
        console.log(`${variant.name} ${command} exit=${result.status}`);
    }
    if (variant.name === "positive" && commands[2].status === 0) {
        const witness = `const p = await import("./dist/probe/probe.js");
console.log(JSON.stringify({
readTag: p.readRequest[0], readInput: p.readRequest[1],
readContinuation: p.readRequest[2](1),
writeTag: p.writeRequest[0], writeInput: p.writeRequest[1],
writeContinuation: p.writeRequest[2](undefined),
readReply: p.readReply,
writeReplyIsUnit: p.writeReply[0] === "write" && p.writeReply[1] === undefined
}));`;
        const result = spawnSync(process.execPath, ["--input-type=module", "-e", witness], {
            cwd: projectRoot, encoding: "utf8",
        });
        writeFileSync(resolve(resultRoot, "runtime.stdout.txt"), result.stdout ?? "");
        writeFileSync(resolve(resultRoot, "runtime.stderr.txt"), result.stderr ?? "");
        commands.push({ command: "runtime", cwd: projectRoot, status: result.status });
        console.log(`${variant.name} runtime exit=${result.status}`);
    }
    if (variant.runtime && commands[2].status === 0) {
        const result = spawnSync(process.execPath, ["--input-type=module", "-e", variant.runtime], {
            cwd: projectRoot, encoding: "utf8",
        });
        writeFileSync(resolve(resultRoot, "runtime.stdout.txt"), result.stdout ?? "");
        writeFileSync(resolve(resultRoot, "runtime.stderr.txt"), result.stderr ?? "");
        commands.push({ command: "runtime", cwd: projectRoot, status: result.status });
        console.log(`${variant.name} runtime exit=${result.status}`);
    }
    const outcome = {
        name: variant.name, description: variant.description,
        expectedCheckExit: variant.expectedCheck,
        observedCheckExit: commands[0].status,
        expectationMet: variant.expectedCheck === 0
            ? commands[0].status === 0 : commands[0].status !== 0,
        sourceFiles, commands,
    };
    outcomes.push(outcome);
    writeFileSync(resolve(resultRoot, "status.json"), JSON.stringify(outcome, null, 2) + "\n");
}

writeFileSync(resolve(resultsRoot, selected.size > 0 ? "isolation-report.json" : "report.json"), JSON.stringify({
    title: "Dependent operation rows and correlated request/reply packages",
    recordedAt: new Date().toISOString(),
    reproduction: {
        cwd: fixtureRoot,
        command: `nix develop path:${experimentsRoot} --command node run.mjs`,
    },
    runtimeIdentity,
    claims: [
        "These fixtures measure operation/input/reply/continuation correlation via a finite indexed family and distributed union, with no HKT, type assertions, any, unknown, expected-error comments, or dummy type parameters.",
        "The initial negative variants each add one intentional mismatched assignment to exact copies of the positive source files; explicitly named isolation controls vary arrow aliasing or the reply representation.",
        "The raw union-instantiated tuple is an intentionally unsafe control, not the proposed public representation.",
        "Current full-linter outcomes, including crashes, are preserved; these are candidate grammar fixtures, not claimed compliant production code.",
        "The runtime witness only constructs descriptions and invokes pure continuations. It does not execute read or write operations.",
        "Type correctness of a stored continuation does not establish its purity; the new grammar still needs implementation checking and a sealed executor.",
    ],
    outcomes,
}, null, 2) + "\n");
if (outcomes.some(outcome => !outcome.expectationMet)) process.exitCode = 1;
