import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const record = path => ({ file: relative(root, path), sha256: hash(path) });
const read = path => JSON.parse(readFileSync(path, "utf8"));
const walk = path => readdirSync(path, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(path, entry.name)) : entry.isFile() ? [join(path, entry.name)] : []);
const aggregate = read(join(here, "results/observations.json"));
const manifest = read(join(here, "fixtures/manifest.json"));
const gates = read(join(here, "gates.json"));
assert.equal(hash(join(root, aggregate.manifest.file)), aggregate.manifest.sha256);
assert.equal(hash(join(root, aggregate.gates.file)), aggregate.gates.sha256);
for (const source of aggregate.frozenBefore) assert.equal(hash(join(root, source.file)), source.sha256);
assert.deepEqual(aggregate.frozenBefore, aggregate.frozenAfter);
const interpretation = {
    "01-direct-alias": {
        observation: "A cell allocated under [0] is assigned to a [number] alias. The widened alias writes 1; reading through the original [0] view returns native 1 from a function declared to return 0.",
        distinction: "TypeScript acceptance does not establish that the original allocation continues to satisfy every alias view. The migration result-bound check rejects after the native source has a defined normal result.",
        prerequisite: "A typed lowering needs an allocation-wide write/view invariant or a justified flow-sensitive replacement of the narrow view; checking only the write's number use-site type is insufficient.",
    },
    "02-helper-alias": {
        observation: "The same widening and write occur through an owned number-cell helper. The caller then returns native 1 through its original zero-cell view.",
        distinction: "Moving the write behind an owned call preserves the alias. The helper's declared argument/result types alone do not establish preservation of the caller's narrower view.",
        prerequisite: "The storage invariant must cross actual binder-resolved call arguments and effects, rather than stop at the helper's declared signature.",
    },
    "03-string-plus": {
        observation: "Both operands and the declared result are string. TypeScript and emitted JavaScript accept concatenation; structural migration admission accepts the syntax, then its numeric operation evaluator rejects it.",
        distinction: "The + token is not itself evidence of a numeric operation. This is a supported-source-domain mismatch, not an exception thrown by JavaScript source.",
        prerequisite: "An arithmetic-only lowering needs source operand-domain evidence before emitting a numeric transition, or it must explicitly support the actual string operation.",
    },
    "04-broad-cell": {
        observation: "Both shared views and the result are number. The alias write is preserved by the emitted source and migration machine, with result 1.",
        distinction: "A mutation can preserve an honest storage invariant; rejecting every shared write would not distinguish this positive control from the narrower alias failures.",
        prerequisite: "An allocation invariant can admit writes that preserve all required views. This one finite execution is a control, not a universal proof of arbitrary mutation.",
    },
    "05-fresh-copy": {
        observation: "The broad cell is a fresh [narrow[0]] allocation. Writing it leaves the original zero-cell value unchanged; native and migration return 0.",
        distinction: "Copying a primitive value into a new tuple does not create the storage alias in cases 01 and 02. Source allocation identity matters.",
        prerequisite: "An alias analysis must distinguish allocation from aliasing and preserve the actual reference relation, rather than conflate equal initial contents.",
    },
    "06-correlated-discriminant": {
        observation: "An input typed [number-tag, number] | [text-tag, string] is assigned text in its tag slot. With [number-tag, 1] input, emitted JavaScript returns the same tuple object now containing [text-tag, 1]. The already-text input is a passing control.",
        distinction: "No widening alias is needed. Individually admitted slot assignment can break the dependent relationship of the whole tuple. The native result is normal; migration rejects its declared result union.",
        prerequisite: "The write obligation concerns the complete product and its discriminant/payload relation, not just the scalar slot's union of possible values.",
    },
    "07-contextual-void": {
        observation: "An arrow contextually typed to return void returns 7. Its call is statically void, but comparing the native call value with undefined produces false. The migration interpreter also produces false.",
        distinction: "Contextual void permits an ignored result; it is not a runtime singleton undefined claim. This frozen engine already preserves the distinction.",
        prerequisite: "A typed emitter must retain the actual result where observed, or establish that it is discarded; replacing void-valued expressions with undefined would change this source behavior.",
    },
    "08-numeric-heap-flow": {
        observation: "A [number] cell is widened to [number | string]; the alias writes x. The later narrow read and both + operands are statically number, yet emitted JavaScript returns x1 from the number-annotated function. Migration rejects the runtime operands with NUMERIC_DOMAIN.",
        distinction: "Even a successful Number-only operand type query at the operation does not prove that a mutable alias has preserved Number values. This is stronger than the direct string-plus example.",
        prerequisite: "Source typing, allocation aliases, writes, and the later operand value must be connected. Numeric lowering cannot trust an isolated use-site type without the storage-preservation obligation.",
    },
};
const fixtures = aggregate.fixtures.map(entry => {
    for (const item of Object.values(entry.artifacts)) assert.equal(hash(join(root, item.file)), item.sha256);
    if (entry.producer) assert.equal(hash(join(root, entry.producer.file)), entry.producer.sha256);
    const fixture = manifest.fixtures.find(item => item.name === entry.name);
    const directory = resolve(here, fixture.directory);
    const gate = gates.fixtures.find(item => item.name === entry.name);
    for (const item of [...gate.sourceHashes, ...gate.renderedCompilerInputs, ...gate.emittedFiles]) assert.equal(hash(join(directory, item.file)), item.sha256);
    for (const command of gate.gates) for (const stream of ["stdout", "stderr"]) assert.equal(hash(join(here, command[stream].file)), command[stream].sha256);
    const observation = read(join(root, entry.artifacts.observations.file));
    const typeObservation = read(join(root, entry.artifacts.types.file));
    return { ...entry, directory: relative(root, directory), declaredResult: fixture.declaredResult, ...interpretation[entry.name],
        sourceFiles: gate.sourceHashes.map(item => record(join(directory, item.file))),
        compilerInputs: gate.renderedCompilerInputs.map(item => record(join(directory, item.file))),
        emittedFiles: gate.emittedFiles.map(item => record(join(directory, item.file))),
        rawGates: gate.gates.map(item => ({ command: item.command, exitCode: item.exitCode, signal: item.signal,
            stdout: record(join(here, item.stdout.file)), stderr: record(join(here, item.stderr.file)) })),
        sourceOperationSites: typeObservation.observations.filter(item => ["BinaryExpression", "CallExpression", "ReturnStatement"].includes(item.kind)),
        observations: observation.scenarios.map(item => ({ scenario: item.name, inputWire: item.inputWire,
            native: item.native, migration: item.migration.kind === "done"
                ? { kind: "done", valueWire: item.migration.valueWire, argumentsAfterWire: item.migration.argumentsAfterWire, returnsArgumentZero: item.migration.returnsArgumentZero }
                : item.migration })) };
});
const history = ["08-before-formatting", "08-with-anf"].filter(name => existsSync(join(here, "history", name))).map(name => {
    const directory = join(here, "history", name);
    return { purpose: name === "08-before-formatting"
        ? "Preserved exact prior case08 source, emitted build, official gate streams, IR/schema/type observations and native/migration result before routine source-shape corrections. The prior aggregate records all eight initial observations, while source/build snapshot retention here is specifically case08."
        : "Preserved the intermediate full-lint passing variant with an honest Number-typed ANF local. That unnecessary term change was removed at review; this is historical evidence and is not the final source.",
        directory: relative(root, directory),
        retainedFiles: walk(directory).filter(path => !path.includes("/.direnv/") && !path.includes("/.claude/") && !path.includes("/.codex/")).map(record),
        pathInterpretation: "Historical embedded paths describe their original run locations. The retainedFiles entries identify the actual snapshot bytes; no claim is made that overwritten original locations still hold prior bytes." };
});
const original08 = readFileSync(join(here, "history/08-before-formatting/fixture/src/probe/probe.ts"), "utf8");
const final08 = readFileSync(join(here, "fixtures/08-numeric-heap-flow/src/probe/probe.ts"), "utf8");
const originalBody = original08.slice(original08.indexOf("const probe:"));
const finalBody = final08.slice(final08.indexOf("const probe:"));
assert.equal(finalBody, originalBody, "Final08 must preserve the initial runtime body exactly");
const report = {
    schemaVersion: 1, title: "Source typing obligations before typed state-machine lowering", status: "bounded executable research evidence",
    purpose: "Measure concrete gaps between official TypeScript checking, the production linter, emitted JavaScript behavior, and the frozen imperative migration interpreter. This packet adds no authoring exemption, production rule, pure emitter, or repair to the frozen interpreter.",
    producer: record(fileURLToPath(import.meta.url)), observations: record(join(here, "results/observations.json")), gates: record(join(here, "gates.json")), manifest: record(join(here, "fixtures/manifest.json")),
    frozenDependencies: aggregate.frozenBefore, frozenDependenciesUnchanged: true, summary: aggregate.summary, fixtures, history,
    case08MinimalChange: { finalBodyEqualsInitialBody: true, bodySha256: createHash("sha256").update(finalBody).digest("hex"),
        finalEdits: "Wrap the type-only import and name the number|string scalar union referenced by the widened cell tuple. The original executable body is retained byte-for-byte; no ANF local, assertion, generic carrier, or added runtime value remains." },
    method: [
        "Each fixture has named ordinary TypeScript signatures without assertions, suppressions, or synthetic carrier values. Official scoped check, build, and lint are separate retained gates.",
        "The observation harness verifies current source and emitted hashes, obtains structural migration admission and the full lossless IR/schema, verifies source-to-built import mapping, then imports the emitted program.",
        "The native program receives fresh mutable tuples. The migration program receives equivalent explicit tuple locations through inert wire data; the correlated-tuple control also checks returned-input alias identity where a normal result is available.",
        "Type observations query the actual TypeScript compiler using the officially rendered tsconfig; binder identities and source locations join reads, writes, aliases, calls and result schemas. These queries are evidence about assigned static types, not a preservation proof.",
        "The universal Number wire preserves native scalar values. Every expected outcome is an assertion in the retained runner, and the final report hashes its raw evidence.",
    ],
    conclusions: [
        "Successful official checking does not by itself establish allocation invariants, whole-product relationships, interprocedural write preservation, or the actual Number domain of later mutable reads.",
        "The frozen migration grammar admits all these source shapes. Its runtime result and numeric bounds then reject some normally terminating emitted-source executions. Structural admission plus successful TypeScript checking is therefore insufficient to claim correspondence for all inputs in the declared source domain.",
        "An untyped value-preserving interpreter may model more source behavior, but generating a narrow typed pure machine requires discharging the corresponding storage/value-flow obligations or refusing that lowering. This packet does not use a broad runtime escape to assert those obligations.",
        "Contextual void is distinct from runtime undefined. The passing control confirms that the frozen migration engine preserves this distinction for the selected source.",
    ],
    failureBoundary: {
        native: "All retained native calls complete normally; none of these observations is a source exception.",
        migration: "RETURN_DOMAIN and NUMERIC_DOMAIN are thrown inspector errors from the frozen migration engine. They are not modeled Raised completions, and their Error objects do not carry the latest transient world.",
        world: "The caller's initial world is unchanged because it is persistent. That fact does not establish rollback or absence of prior writes in the transient execution; after a fault this API does not expose that transient world.",
        authoring: "Migration admission is not pure-source admission. Production lint outcomes are reported per exact fixture, independently of the migration and compiler outcomes.",
    },
    limits: [
        "Eight small synthetic fixtures and nine selected executions establish counterexamples and controls, not exhaustive behavior of SWR or all TypeScript programs.",
        "A fixture rejected by the production linter is not claimed to be a production-lint bypass. Any exact full-lint passing fixture has its separate check/build/lint evidence and unchanged executable outcome.",
        "Native Node execution, the TypeScript compiler, the frozen source extractor/interpreter, and this observation harness remain trusted measurement components; no formal extractor or compiler theorem is asserted.",
        "The generic/opaque schema limitations and resource limits of the frozen migration engine remain in effect. No request/reply, scheduler or external-effect mechanism is added by this packet.",
        "No production or SWR source, existing checker, frozen migration packet, or authoring grammar was changed.",
    ],
};
const path = join(root, "source-typing-obligations-report.json");
writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: record(path), summary: report.summary }));
