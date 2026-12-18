import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const controls = dirname(here);
const root = dirname(controls);
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const old = JSON.parse(readFileSync(join(controls, "manifest.json"), "utf8"));
const plainTypes = `type TInput = [number];
type TFactory = (...args: TInput) => TInput;
type TShift = (...args: TInput) => number;

export type { TInput, TFactory, TShift };
`;
const plainSource = `import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [args[0]];

export { factory };
`;
const fixtures = [
    {
        name: "11-empty-runtime-import", expectedAdmission: false,
        purpose: "An empty named runtime import retains module evaluation and must not be mistaken for a removed type-only edge.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "SOURCE_IMPORT for import {} even when the owned target is inert.",
        files: {
            "src/probe/probe.types.ts": plainTypes,
            "src/probe/probe.ts": 'import {} from "./empty.ts";\n' + plainSource,
            "src/probe/empty.ts": "const marker = 1;\n\nexport { marker };\n",
        },
    },
    {
        name: "12-inline-type-only-import", expectedAdmission: false,
        purpose: "An inline type-only named import is distinct from an import type declaration under verbatim module semantics.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "SOURCE_IMPORT for a named import containing only inline type specifiers; emitted import syntax is retained as evidence.",
        files: {
            "src/probe/probe.ts": `import { type TThing } from "./empty.ts";

const factory: TThing = (...args) => [args[0]];

export { factory };
`,
            "src/probe/empty.ts": `type TInput = [number];
type TThing = (...args: TInput) => TInput;
const marker = 1;

export { marker };
export type { TThing };
`,
        },
    },
    {
        name: "13-tsx-owned-sidecar", expectedAdmission: false,
        purpose: "The complete owned source inventory includes an inert TSX file even when the selected TypeScript entry does not import it.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "SOURCE_FILE for src/probe/sidecar.tsx; rejecting only reachable .ts bodies would miss this boundary.",
        files: {
            "src/probe/probe.types.ts": plainTypes,
            "src/probe/probe.ts": plainSource,
            "src/probe/sidecar.tsx": "const marker = 1;\n\nexport { marker };\n",
        },
    },
    {
        name: "14-generic-number-operations", expectedAdmission: true,
        purpose: "A genuine generic number input is retained while binary64 arithmetic, comparisons, standard Math.max, infinity, signed zero, and NaN remain distinct observations.",
        arguments: ["primitive number including finite values, signed zeros, infinities, and NaN"],
        output: ["input N", "Math.max(0, N)", "N + 1", "N - 1", "N * 2", "N / 2", "N > 0", "N >= 0", "N < 0", "N <= 0", "N === 0", "N !== 0", "1e309", "-0", "1e309 - 1e309", "N / -0"],
        runtimeControl: "Compare numbers with an exact number wire format or Object.is, preserving -0 and distinguishing NaN from infinities; generic schemas establish bound membership rather than parametric correlation.",
        files: {
            "src/probe/probe.types.ts": `type TInput<N extends number> = [N];
type TOutput<N extends number> = [
    N, number, number, number, number, number,
    boolean, boolean, boolean, boolean, boolean, boolean,
    number, number, number, number
];
type TFactory = <N extends number>(...args: TInput<N>) => TOutput<N>;

export type { TInput, TOutput, TFactory };
`,
            "src/probe/probe.ts": `import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [
    args[0],
    Math.max(0, args[0]),
    args[0] + 1,
    args[0] - 1,
    args[0] * 2,
    args[0] / 2,
    args[0] > 0,
    args[0] >= 0,
    args[0] < 0,
    args[0] <= 0,
    args[0] === 0,
    args[0] !== 0,
    1e309,
    -0,
    1e309 - 1e309,
    args[0] / -0
];

export { factory };
`,
        },
    },
    {
        name: "15-owned-import-alias", expectedAdmission: true,
        purpose: "The actual relative TypeScript import edge, export alias, and import alias resolve to the owned helper symbol and corresponding emitted JavaScript edge.",
        arguments: ["number"], output: ["input plus three"],
        runtimeControl: "Check the imported helper's actual binder identity, source/build import graph, and source/emitted result; spelling raised/advance differs from the defining shift binding.",
        files: {
            "src/probe/probe.types.ts": plainTypes,
            "src/probe/probe.ts": `import { raised as advance } from "./helper.ts";
import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => [advance(...args)];

export { factory };
`,
            "src/probe/helper.ts": `import type { TShift } from "./probe.types.ts";

const shift: TShift = (...units) => units[0] + 3;

export { shift as raised };
`,
        },
    },
    {
        name: "16-forward-local-capture", expectedAdmission: false,
        purpose: "TypeScript permits local closures that capture a later const binding or themselves, while a snapshot environment without lexical binding cells cannot represent those captures.",
        arguments: ["initial number"], output: ["callback(delta)"],
        expectedRejection: "SOURCE_FORWARD_CAPTURE for factory's later cell and selfFactory's local self reference; no execution is needed to expose this representation boundary.",
        additionalExport: "selfFactory",
        files: {
            "src/probe/probe.types.ts": `type TCell = [number];
type TStep = (...args: TCell) => TCell;
type TOutput = [TStep];
type TFactory = (...args: TCell) => TOutput;

export type { TCell, TStep, TOutput, TFactory };
`,
            "src/probe/probe.ts": `import type { TCell, TFactory, TStep } from "./probe.types.ts";

const factory: TFactory = (...args) => {
    const step: TStep = (...delta) => {
        cell[0] += delta[0];
        return cell;
    };
    const cell: TCell = [args[0]];
    return [step];
};

const selfFactory: TFactory = (...args) => {
    const step: TStep = (...delta) => delta[0] > 0
        ? step(delta[0] - 1)
        : [delta[0] + args[0]];
    return [step];
};

export { factory, selfFactory };
`,
        },
    },
];

const names = new Set(fixtures.map(row => row.name));
const retained = old.fixtures.filter(row => !names.has(row.name));
for (const fixture of retained) for (const file of fixture.sourceHashes) {
    assert.equal(hash(join(root, fixture.directory, file.file)), file.sha256, "Existing source evidence must remain unchanged");
}
const additions = fixtures.map(({ files, ...fixture }) => {
    const directory = join(controls, fixture.name);
    const allFiles = {
        "CONFIG.pkl": `amends "modulepath:/CONFIG.types.pkl"\nname = "state-source-${fixture.name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`,
        "package.json": '{"private":true,"type":"module"}\n',
        ...files,
    };
    for (const [file, source] of Object.entries(allFiles)) {
        mkdirSync(dirname(join(directory, file)), { recursive: true });
        writeFileSync(join(directory, file), source);
    }
    return {
        ...fixture, directory: relative(root, directory), sourceFile: "src/probe/probe.ts", exportName: "factory",
        producer: relative(root, fileURLToPath(import.meta.url)),
        sourceHashes: Object.keys(allFiles).map(file => ({ file, sha256: hash(join(directory, file)) })),
    };
});
writeFileSync(join(controls, "manifest.json"), JSON.stringify({
    ...old,
    additionalProducer: relative(root, fileURLToPath(import.meta.url)),
    fixtures: [...retained, ...additions],
}, null, 2) + "\n");
console.log(JSON.stringify({ preserved: retained.length, added: additions.length, admittedCandidates: additions.filter(row => row.expectedAdmission).length }));
