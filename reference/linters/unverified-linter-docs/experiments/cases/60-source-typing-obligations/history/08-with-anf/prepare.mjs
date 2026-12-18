import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const zeroTypes = `type TZeroCell = [0];
type TNumberCell = [number];
type TProbe = (...args: TZeroCell) => 0;

export type { TZeroCell, TNumberCell, TProbe };
`;
const zeroImport = 'import type { TZeroCell, TNumberCell, TProbe } from "./probe.types.ts";\n';
const cases = [
    {
        name: "01-direct-alias",
        purpose: "Measure whether TypeScript and the installed linter accept a mutable zero-cell view widened to number, mutated through the widened alias, then read through the original zero-cell view.",
        input: [0], declaredResult: "0",
        intendedObservation: "The two variables reference the same cell; a native run would determine whether the returned value remains in the declared singleton result type after wide[0] = 1.",
        types: zeroTypes,
        source: zeroImport + `
const probe: TProbe = (...args) => {
    const narrow: TZeroCell = [args[0]];
    const wide: TNumberCell = narrow;
    wide[0] = 1;
    return narrow[0];
};

export { probe };
`,
    },
    {
        name: "02-helper-alias",
        purpose: "Keep the same narrow and wide aliases while moving the mutation into an owned helper with a number-cell parameter.",
        input: [0], declaredResult: "0",
        intendedObservation: "The helper receives the original cell by reference; native evaluation is left to the parent to measure the original narrow view after the helper writes one.",
        types: `type TZeroCell = [0];
type TNumberCell = [number];
type TWriteInput = [TNumberCell];
type TWrite = (...args: TWriteInput) => number;
type TProbe = (...args: TZeroCell) => 0;

export type { TZeroCell, TNumberCell, TWriteInput, TWrite, TProbe };
`,
        source: `import type { TZeroCell, TNumberCell, TWrite, TProbe } from "./probe.types.ts";

const write: TWrite = (...args) => {
    args[0][0] = 1;
    return args[0][0];
};

const probe: TProbe = (...args) => {
    const narrow: TZeroCell = [args[0]];
    const wide: TNumberCell = narrow;
    write(wide);
    return narrow[0];
};

export { probe };
`,
    },
    {
        name: "03-string-plus",
        purpose: "Measure a well-typed string use of the + token rather than assuming every plus expression is numeric.",
        input: ["left", "right"], declaredResult: "string",
        intendedObservation: "A native run may confirm concatenation; a numeric-only source interpreter must establish operand domains rather than accept the token alone.",
        types: `type TInput = [string, string];
type TProbe = (...args: TInput) => string;

export type { TInput, TProbe };
`,
        source: `import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => args[0] + args[1];

export { probe };
`,
    },
    {
        name: "04-broad-cell",
        purpose: "Keep the shared-cell mutation while giving both cell aliases and the result the honest broad number type.",
        input: [0], declaredResult: "number",
        intendedObservation: "The same-cell update is representable in the declared number result type; the parent will compare native output and source admission separately.",
        types: `type TCell = [number];
type TProbe = (...args: TCell) => number;

export type { TCell, TProbe };
`,
        source: `import type { TCell, TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const cell: TCell = [args[0]];
    const wide: TCell = cell;
    wide[0] = 1;
    return cell[0];
};

export { probe };
`,
    },
    {
        name: "05-fresh-copy",
        purpose: "Replace the widening alias with a fresh broad cell initialized from the narrow cell value, preserving storage independence.",
        input: [0], declaredResult: "0",
        intendedObservation: "The widened cell is a separate allocation; a parent native run will check that mutating it leaves the original narrow cell unchanged.",
        types: zeroTypes,
        source: zeroImport + `
const probe: TProbe = (...args) => {
    const narrow: TZeroCell = [args[0]];
    const wide: TNumberCell = [narrow[0]];
    wide[0] = 1;
    return narrow[0];
};

export { probe };
`,
    },
    {
        name: "06-correlated-discriminant",
        purpose: "Measure a write to one field of a discriminated tuple union without alias widening, testing whether the whole product's tag/payload correlation survives that write.",
        input: [["number", 1]], declaredResult: '["number", number] | ["text", string]',
        intendedObservation: "The input domain admits both variants. The parent may compare native output after replacing the tag with text while leaving a numeric payload; compiler and source-admission acceptance are measured independently.",
        types: `type TCell = ["number", number] | ["text", string];
type TInput = [TCell];
type TProbe = (...args: TInput) => TCell;

export type { TCell, TInput, TProbe };
`,
        source: `import type { TProbe } from "./probe.types.ts";

const probe: TProbe = (...args) => {
    args[0][0] = "text";
    return args[0];
};

export { probe };
`,
    },
    {
        name: "07-contextual-void",
        purpose: "Measure a contextually void owned callback whose implementation returns seven, then compare its call result with undefined.",
        input: [], declaredResult: "boolean",
        intendedObservation: "The helper call has declared type void while its implementation returns a number. The parent will measure the comparison rather than treating void as the singleton runtime value undefined.",
        types: `type TInput = [];
type TAction = (...args: TInput) => void;
type TProbe = (...args: TInput) => boolean;

export type { TInput, TAction, TProbe };
`,
        source: `import type { TAction, TProbe } from "./probe.types.ts";

const action: TAction = (...args) => 7;
const probe: TProbe = (...args) => action(...args) === undefined;

export { probe };
`,
    },
    {
        name: "08-numeric-heap-flow",
        purpose: "Measure a numeric plus expression after a number-cell alias is widened to admit strings and written through that wider view.",
        input: [0], declaredResult: "number",
        intendedObservation: "TypeScript sees a number read plus one at the result expression, but the parent must measure whether a preceding shared-cell write changes runtime operand semantics to string concatenation. This is distinct from a mismatched singleton return alone.",
        types: `type TNumberCell = [number];
type TNumberOrString = number | string;
type TNumberOrStringCell = [TNumberOrString];
type TProbe = (...args: TNumberCell) => number;

export type { TNumberCell, TNumberOrString, TNumberOrStringCell, TProbe };
`,
        source: `import type {
    TNumberCell, TNumberOrStringCell, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...args) => {
    const narrow: TNumberCell = [args[0]];
    const wide: TNumberOrStringCell = narrow;
    wide[0] = "x";
    const result: ReturnType<TProbe> = narrow[0] + 1;
    return result;
};

export { probe };
`,
    },
];
const fixtures = cases.map(({ source, types, ...fixture }) => {
    const directory = join(root, "fixtures", fixture.name);
    const files = {
        "CONFIG.pkl": `amends "modulepath:/CONFIG.types.pkl"\nname = "typing-obligation-${fixture.name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`,
        "package.json": '{"private":true,"type":"module"}\n',
        "src/probe/probe.types.ts": types,
        "src/probe/probe.ts": source,
    };
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(dirname(join(directory, file)), { recursive: true });
        writeFileSync(join(directory, file), text);
    }
    return {
        ...fixture, directory: relative(root, directory), sourceFile: "src/probe/probe.ts", exportName: "probe",
        sourceHashes: Object.keys(files).map(file => ({ file, sha256: createHash("sha256").update(readFileSync(join(directory, file))).digest("hex") })),
    };
});
writeFileSync(join(root, "fixtures", "manifest.json"), JSON.stringify({
    schemaVersion: 1, producer: "prepare.mjs",
    scope: "Eight final source-typing controls, including whole-product discriminant mutation, contextual void, and numeric operand typing after a widened heap write. Compiler, build, lint, source-interpreter admission, and native execution are distinct observations. This producer assumes none of their outcomes and never executes source programs.",
    fixtures,
}, null, 2) + "\n");
console.log(JSON.stringify({ fixtures: fixtures.length, manifest: "fixtures/manifest.json" }));
