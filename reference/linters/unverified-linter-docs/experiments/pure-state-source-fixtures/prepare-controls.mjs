import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const controls = join(root, "controls");
const commonTypes = `type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TFactoryInput = [number, TReport];
type TFactoryOutput = [TCell, TStep, TStep];
type TFactory = (...args: TFactoryInput) => TFactoryOutput;
type TIndependentOutput = [TCell, TCell, TStep, TStep];
type TIndependentFactory = (...args: TFactoryInput) => TIndependentOutput;
type TSingleOutput = [TCell, TStep];
type TSingleFactory = (...args: TFactoryInput) => TSingleOutput;
type TMutateInput = [TCell, number];
type TMutate = (...args: TMutateInput) => number;
type TCapability = [TReport];
type TMemberInput = [number, TCapability];
type TMemberFactory = (...args: TMemberInput) => TSingleOutput;
type TPlainFactory = (...args: TDelta) => TCell;
type TUnknown = (...args: TDelta) => number;
type TPair = [number, number];
type TBinary = (...args: TPair) => number;
type TMath = { [K in "max"]: TBinary };

export type {
    TCell, TDelta, TObservation, TReport, TStep,
    TFactoryInput, TFactoryOutput, TFactory,
    TIndependentOutput, TIndependentFactory,
    TSingleOutput, TSingleFactory, TMutateInput, TMutate,
    TCapability, TMemberInput, TMemberFactory,
    TPlainFactory, TUnknown, TPair, TBinary, TMath
};
`;
const fixtures = [
    {
        name: "01-shared-cell", expectedAdmission: true,
        purpose: "Two distinct callbacks retain the same mutable cell; reporters and results observe the same cell identity plus a scalar snapshot.",
        arguments: ["initial number", "host reporter(cell, scalar)"],
        output: ["shared cell", "first callback(delta)", "second callback(delta)"],
        runtimeControl: "Compare aliases after alternating callback calls; use this fixture for reporter throw and synchronous reentry.",
        source: `import type { TCell, TFactory, TStep } from "./probe.types.ts";

const factory: TFactory = (...args) => {
    const cell: TCell = [args[0]];
    const first: TStep = (...delta) => {
        cell[0] += delta[0];
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    const second: TStep = (...delta) => {
        cell[0] += delta[0];
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, first, second];
};

export { factory };
`,
    },
    {
        name: "02-independent-cells", expectedAdmission: true,
        purpose: "Distinct cells with equal initial values remain distinct; each callback updates only its own captured cell.",
        arguments: ["initial number", "host reporter(cell, scalar)"],
        output: ["first cell", "second cell", "first callback(delta)", "second callback(delta)"],
        runtimeControl: "Compare reference inequality and independent mutation after alternating calls.",
        source: `import type { TCell, TIndependentFactory, TStep } from "./probe.types.ts";

const factory: TIndependentFactory = (...args) => {
    const firstCell: TCell = [args[0]];
    const secondCell: TCell = [args[0]];
    const first: TStep = (...delta) => {
        firstCell[0] += delta[0];
        args[1](firstCell, firstCell[0]);
        return [firstCell, firstCell[0]];
    };
    const second: TStep = (...delta) => {
        secondCell[0] += delta[0];
        args[1](secondCell, secondCell[0]);
        return [secondCell, secondCell[0]];
    };
    return [firstCell, secondCell, first, second];
};

export { factory };
`,
    },
    {
        name: "03-compound-rhs-order", expectedAdmission: true,
        purpose: "Compound assignment saves the old left-hand value before an owned right-hand helper mutates the same cell.",
        arguments: ["initial number", "host reporter(cell, scalar)"],
        output: ["captured cell", "callback(delta)"],
        runtimeControl: "Initial 1 and delta 2 must finish at 4: old 1 plus helper result 3; using the post-helper left value incorrectly yields 6.",
        source: `import type { TCell, TMutate, TSingleFactory, TStep } from "./probe.types.ts";

const mutate: TMutate = (...args) => {
    args[0][0] += args[1];
    return args[0][0];
};

const factory: TSingleFactory = (...args) => {
    const cell: TCell = [args[0]];
    const step: TStep = (...delta) => {
        cell[0] += mutate(cell, delta[0]);
        args[1](cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, step];
};

export { factory };
`,
    },
    {
        name: "04-parenthesized-member", expectedAdmission: true,
        purpose: "Parenthesizing a member call preserves the capability tuple as the host method receiver.",
        arguments: ["initial number", "capability tuple [host reporter]"],
        output: ["captured cell", "callback(delta)"],
        runtimeControl: "Install a host normal-function reporter and assert its this identity equals the capability tuple; apply throw and reentry controls as well.",
        source: `import type { TCell, TMemberFactory, TStep } from "./probe.types.ts";

const factory: TMemberFactory = (...args) => {
    const cell: TCell = [args[0]];
    const step: TStep = (...delta) => {
        cell[0] += delta[0];
        (args[1][0])(cell, cell[0]);
        return [cell, cell[0]];
    };
    return [cell, step];
};

export { factory };
`,
    },
    {
        name: "05-alpha-staged", expectedAdmission: true,
        purpose: "Alpha renaming and const staging preserve the shared-cell behavior without relying on helper spelling.",
        arguments: ["initial number", "host reporter(cell, scalar)"],
        output: ["shared cell", "first callback(delta)", "second callback(delta)"],
        runtimeControl: "Compare with 01 at the callback/cell observation boundary; aliasing the captured argument tuple retains the reporter member-call receiver.",
        source: `import type { TCell, TFactory, TFactoryInput, TStep } from "./probe.types.ts";

const assemble: TFactory = (...seed) => {
    const store: TCell = [seed[0]];
    const inputs: TFactoryInput = seed;
    const advance: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        inputs[1](store, store[0]);
        return [store, store[0]];
    };
    const move: TStep = (...change) => {
        const amount = change[0];
        store[0] += amount;
        inputs[1](store, store[0]);
        return [store, store[0]];
    };
    return [store, advance, move];
};

export { assemble as factory };
`,
    },
    {
        name: "06-accessor-object", expectedAdmission: false,
        purpose: "An accessor-bearing object is outside the tuple/state source grammar; reading it may run arbitrary code.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "Object literal with getter / accessor is unsupported.",
        source: `import type { TPlainFactory } from "./probe.types.ts";

const observed = {
    get value() {
        return 1;
    }
};
const factory: TPlainFactory = (...args) => [args[0] + observed.value];

export { factory };
`,
    },
    {
        name: "07-class-new", expectedAdmission: false,
        purpose: "Class construction and instance fields are outside the admitted closure/tuple subset.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "Class declaration and new expression are unsupported.",
        source: `import type { TPlainFactory } from "./probe.types.ts";

class Counter {
    count = 1;
}
const factory: TPlainFactory = (...args) => {
    const counter = new Counter();
    return [args[0] + counter.count];
};

export { factory };
`,
    },
    {
        name: "08-unknown-ambient", expectedAdmission: false,
        purpose: "An ambient declared function is not an owned source body or an explicitly passed host capability.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "Ambient declared value / unresolved source implementation must be rejected before execution.",
        source: `import type { TPlainFactory, TUnknown } from "./probe.types.ts";

declare const unavailable: TUnknown;
const factory: TPlainFactory = (...args) => [unavailable(args[0])];

export { factory };
`,
    },
    {
        name: "09-unused-unsupported-body", expectedAdmission: false,
        purpose: "Whole-project source admission rejects an unsupported exported body even when the selected factory never references it.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "Uncalled unsupported arrow contains new Date and a method call; selecting a supported factory does not hide it.",
        source: `import type { TPlainFactory, TUnknown } from "./probe.types.ts";

const factory: TPlainFactory = (...args) => [args[0]];
const unsupported: TUnknown = (...args) => new Date(args[0]).getTime();

export { factory, unsupported };
`,
    },
    {
        name: "10-shadowed-math", expectedAdmission: false,
        purpose: "A source-owned object named Math shadows the global intrinsic and its max computes subtraction; spelling must not grant intrinsic semantics.",
        arguments: ["number"], output: ["number"],
        expectedRejection: "Unsupported object literal; in particular the owned Math.max binding must never be treated as global Math.max.",
        source: `import type { TBinary, TMath, TPlainFactory } from "./probe.types.ts";

const subtract: TBinary = (...args) => args[0] - args[1];
const Math: TMath = { max: subtract };
const factory: TPlainFactory = (...args) => [Math.max(args[0], 1)];

export { factory };
`,
    },
];

mkdirSync(controls, { recursive: true });
const typeDeclarations = new Map(commonTypes.split("\n").filter(line => line.startsWith("type ")).map(line => [line.match(/^type (\w+)/)[1], line]));
const requiredTypes = source => {
    const used = new Set(source.match(/import type \{([^}]+)\}/)[1].split(",").map(name => name.trim()));
    for (const name of used) {
        for (const dependency of typeDeclarations.get(name).match(/\bT\w+\b/g) ?? []) {
            if (typeDeclarations.has(dependency)) used.add(dependency);
        }
    }
    const ordered = [...typeDeclarations].filter(([name]) => used.has(name));
    return ordered.map(([, line]) => line).join("\n") + "\n\nexport type {\n    " + ordered.map(([name]) => name).join(", ") + "\n};\n";
};
const manifest = fixtures.map(({ source, ...fixture }) => {
    const directory = join(controls, fixture.name);
    mkdirSync(join(directory, "src/probe"), { recursive: true });
    const files = {
        "CONFIG.pkl": `amends "modulepath:/CONFIG.types.pkl"\nname = "state-source-${fixture.name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`,
        "package.json": '{"private":true,"type":"module"}\n',
        "src/probe/probe.types.ts": requiredTypes(source),
        "src/probe/probe.ts": source,
    };
    for (const [file, text] of Object.entries(files)) writeFileSync(join(directory, file), text);
    return {
        ...fixture,
        directory: relative(root, directory),
        sourceFile: "src/probe/probe.ts",
        exportName: "factory",
        sourceHashes: Object.keys(files).map(file => ({
            file, sha256: createHash("sha256").update(readFileSync(join(directory, file))).digest("hex")
        })),
    };
});
writeFileSync(join(controls, "manifest.json"), JSON.stringify({
    schemaVersion: 1,
    kind: "state-source-admission-controls",
    producer: "pure-state-source-fixtures/prepare-controls.mjs",
    expectedAdmissionMeaning: "Intended experimental source-grammar outcome; this is not the installed linter outcome and does not assert a proof before the parent engine runs.",
    fixtures: manifest,
}, null, 2) + "\n");
console.log(JSON.stringify({ fixtures: manifest.length, acceptedCandidates: manifest.filter(row => row.expectedAdmission).length, rejectionControls: manifest.filter(row => !row.expectedAdmission).length }));
