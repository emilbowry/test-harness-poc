import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = join(root, "../..");
const oraclePath = join(experiments, "cases/59-progress-state/migration/src/oracle/oracle.ts");
const oracleBytes = readFileSync(oraclePath);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const oracleHash = hash(oracleBytes);
const cases = [
    {
        name: "01-public-alias", exportName: "probe",
        purpose: "Public argument views may designate the same mutable cell or two distinct cells; writing the union view can change the runtime domain observed through the number view.",
        argumentRoles: ["number cell", "number-or-string cell"],
        declaredResult: "number",
        intendedObservation: "Compare shared-reference and distinct-reference calls without changing source or scalar values; alias topology is supplied by the parent harness.",
        types: `type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TInput = [TNumberCell, TUnionCell];
type TProbe = (...args: TInput) => number;

export type { TNumberCell, TCellValue, TUnionCell, TInput, TProbe };
`,
        source: `import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    args[1][0] = "x";
    return args[0][0] + 1;
};

export { probe };
`,
    },
    {
        name: "02-reference-copy", exportName: "probe",
        purpose: "A fresh outer tuple copies an inner reference and therefore does not establish independence of the referenced storage.",
        argumentRoles: ["initial number"], declaredResult: "number",
        intendedObservation: "The original and fresh outer allocations differ, but original[0], fresh[0], and narrow reference the same inner cell. The parent will observe the return after writing through the fresh outer tuple.",
        types: `type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TOriginal = [TNumberCell];
type TFresh = [TUnionCell];
type TProbe = (...args: TNumberCell) => number;

export type {
    TNumberCell, TCellValue, TUnionCell, TOriginal, TFresh, TProbe
};
`,
        source: `import type {
    TNumberCell, TOriginal, TFresh, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const original: TOriginal = [narrow];
    const fresh: TFresh = [original[0]];
    fresh[0][0] = "x";
    return narrow[0] + 1;
};

export { probe };
`,
    },
    {
        name: "03-branch-repair", exportName: "probe",
        purpose: "Each branch repairs a discriminated product through two consecutive writes with no observer between them.",
        argumentRoles: ["number or text variant cell", "choose text branch"],
        declaredResult: '["number", number] | ["text", string]',
        intendedObservation: "The parent will distinguish a temporarily mismatched tag/payload between writes from the valid branch result. The exact direct form is measured before any change to its semantics.",
        types: `type TNumberVariant = ["number", number];
type TTextVariant = ["text", string];
type TCell = TNumberVariant | TTextVariant;
type TInput = [TCell, boolean];
type TProbe = (...args: TInput) => TCell;

export type { TNumberVariant, TTextVariant, TCell, TInput, TProbe };
`,
        source: `import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    if (args[1]) {
        args[0][0] = "text";
        args[0][1] = "payload";
    } else {
        args[0][0] = "number";
        args[0][1] = 1;
    }
    return args[0];
};

export { probe };
`,
    },
    {
        name: "04-captured-storage", exportName: "make",
        purpose: "Two returned closures share one private cell through narrow and wide views, while two factory instances allocate distinct cells.",
        argumentRoles: ["initial number"],
        declaredResult: "[read callback, write callback]",
        intendedObservation: "Create instances with zero and ten, read both, write only the first, then read both again. This is an observed lifecycle trace, not a generic lifecycle theorem.",
        types: `type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TCallInput = [];
type TOperation = (...args: TCallInput) => number;
type TOutput = [TOperation, TOperation];
type TMake = (...args: TNumberCell) => TOutput;

export type {
    TNumberCell, TCellValue, TUnionCell,
    TCallInput, TOperation, TOutput, TMake
};
`,
        source: `import type {
    TNumberCell, TUnionCell, TOperation, TMake
} from "./probe.types.ts";

const make: TMake = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const wide: TUnionCell = narrow;
    const read: TOperation = (...input) => narrow[0] + 1;
    const write: TOperation = (...input) => {
        wide[0] = "x";
        return 0;
    };
    return [read, write];
};

export { make };
`,
    },
    {
        name: "05-compound-order", exportName: "probe",
        purpose: "Compound assignment reads the previous left-hand value before evaluating an owned right-hand helper that writes the same cell.",
        argumentRoles: ["number cell"], declaredResult: "number",
        intendedObservation: "For initial cell value one, the parent will check native result three: old one plus returned two, despite the helper's intermediate write of ten.",
        types: `type TNumberCell = [number];
type TInput = [TNumberCell];
type TOperation = (...args: TInput) => number;

export type { TNumberCell, TInput, TOperation };
`,
        source: `import type { TOperation } from "./probe.types.ts";

const replace: TOperation = (...args) => {
    args[0][0] = 10;
    return 2;
};

const probe: TOperation = (...args) => {
    args[0][0] += replace(args[0]);
    return args[0][0];
};

export { probe };
`,
    },
    {
        name: "06-callee-order", exportName: "probe",
        purpose: "A member-call callee is read before evaluating an argument that replaces that member with another owned function.",
        argumentRoles: [], declaredResult: "[number, number]",
        intendedObservation: "The parent will compare the old callee's first result and the replacement callee's second result, expected eleven and twenty-one under native evaluation order.",
        types: `type TNumberInput = [number];
type TFunction = (...args: TNumberInput) => number;
type TSlot = [TFunction];
type TReplaceInput = [TSlot];
type TReplace = (...args: TReplaceInput) => number;
type TInput = [];
type TOutput = [number, number];
type TProbe = (...args: TInput) => TOutput;

export type {
    TNumberInput, TFunction, TSlot, TReplaceInput,
    TReplace, TInput, TOutput, TProbe
};
`,
        source: `import type {
    TFunction, TSlot, TReplace, TProbe
} from "./probe.types.ts";

const first: TFunction = (...args) => args[0] + 10;
const second: TFunction = (...args) => args[0] + 20;
const replace: TReplace = (...args) => {
    args[0][0] = second;
    return 1;
};

const probe: TProbe = (...args) => {
    const slot: TSlot = [first];
    const oldResult: number = slot[0](replace(slot));
    const newResult: number = slot[0](1);
    return [oldResult, newResult];
};

export { probe };
`,
    },
    {
        name: "07-callback-reentry", exportName: "probe", additionalExports: ["mutate"],
        purpose: "A typed callback accepts the numeric cell through a broader view and may mutate it before the numeric read resumes.",
        argumentRoles: ["number cell", "callback accepting number-or-string cell"],
        declaredResult: "number",
        intendedObservation: "Native no-op and owned mutate callbacks are compared by the parent; migration uses an explicit capability request with reentrant mutate. No general external-effect relation is assumed.",
        types: `type TNumberCell = [number];
type TCellValue = number | string;
type TUnionCell = [TCellValue];
type TCallbackInput = [TUnionCell];
type TCallback = (...args: TCallbackInput) => number;
type TInput = [TNumberCell, TCallback];
type TProbe = (...args: TInput) => number;

export type {
    TNumberCell, TCellValue, TUnionCell,
    TCallbackInput, TCallback, TInput, TProbe
};
`,
        source: `import type {
    TNumberCell, TCallback, TProbe
} from "./probe.types.ts";

const mutate: TCallback = (...args) => {
    args[0][0] = "x";
    return 0;
};

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = args[0];
    args[1](narrow);
    return narrow[0] + 1;
};

export { mutate, probe };
`,
    },
    {
        name: "08-actual-generic", exportName: "probe",
        purpose: "Instantiate the actual copied transferCompleteFor with a refined zero progress-count slot and inspect its returned dependency tuple after completion.",
        argumentRoles: ["actual client supplied by harness", "manifest tuple", "reporter supplied by harness", "progress state with slot one initially zero"],
        declaredResult: "0",
        intendedObservation: "The parent supplies genuine host capabilities and measures the returned count. The full copied owned module remains available for all-body source admission, without a fake client or altered original source.",
        provenance: {
            original: relative(experiments, oraclePath),
            destination: "src/oracle/oracle.ts",
            sha256: oracleHash,
            exactByteCopy: true,
        },
        types: `import type { transferCompleteFor } from "../oracle/oracle.ts";

type TDeps = Parameters<typeof transferCompleteFor>;
type TRefinedState = [number, 0, number, number, number, number, number, number];
type TRefinedDeps = [TDeps[0], TDeps[1], TDeps[2], TRefinedState];
type TComplete = ReturnType<typeof transferCompleteFor<TRefinedDeps>>;
type TResult = [TRefinedDeps, [0]];
type TProbe = (...deps: TRefinedDeps) => 0;

export type {
    TDeps, TRefinedState, TRefinedDeps, TComplete, TResult, TProbe
};
`,
        source: `import { transferCompleteFor } from "../oracle/oracle.ts";
import type {
    TRefinedDeps, TComplete, TResult, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...deps) => {
    const complete: TComplete = transferCompleteFor<TRefinedDeps>(...deps);
    const result: TResult = complete<0>(0);
    return result[0][3][1];
};

export { probe };
`,
        extraFiles: { "src/oracle/oracle.ts": oracleBytes },
    },
];

assert.equal(cases.length, 8);
const fixtures = cases.map(({ source, types, extraFiles = {}, ...fixture }) => {
    const directory = join(root, "fixtures", fixture.name);
    const files = {
        "CONFIG.pkl": `amends "modulepath:/CONFIG.types.pkl"\nname = "flow-preservation-${fixture.name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`,
        "package.json": '{"private":true,"type":"module"}\n',
        "src/probe/probe.types.ts": types,
        "src/probe/probe.ts": source,
        ...extraFiles,
    };
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(dirname(join(directory, file)), { recursive: true });
        writeFileSync(join(directory, file), text);
    }
    return {
        ...fixture, directory: relative(root, directory), sourceFile: "src/probe/probe.ts",
        sourceHashes: Object.keys(files).map(file => ({ file, sha256: hash(readFileSync(join(directory, file))) })),
    };
});
assert.equal(hash(readFileSync(oraclePath)), oracleHash, "Original oracle changed during copying");
assert.equal(hash(readFileSync(join(root, "fixtures/08-actual-generic/src/oracle/oracle.ts"))), oracleHash);
writeFileSync(join(root, "fixtures/manifest.json"), JSON.stringify({
    schemaVersion: 1, producer: "prepare.mjs",
    scope: "Exactly eight flow-preservation controls. Source grammar admission, native observations, and official check/build/lint remain independent; no result is assumed by fixture generation and no source is executed.",
    copiedOracle: { original: relative(experiments, oraclePath), sha256: oracleHash, originalUnchanged: true },
    fixtures,
}, null, 2) + "\n");
console.log(JSON.stringify({ fixtures: fixtures.length, manifest: "fixtures/manifest.json", oracleSha256: oracleHash }));
