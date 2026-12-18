import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectStateSourceProject } from "../../pure-state-source.mjs";
import { encodeWire, stringifyWire } from "../../pure-number-wire.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(here, "../..");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const file = path => ({ file: relative(experiments, path), sha256: hash(readFileSync(path)) });
const write = (path, data) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(data, null, 2) + "\n"); return file(path); };
const frozenPaths = ["pure-state-source.mjs", "pure-state-source-results.json", "pure-number-wire.mjs", "pure-ts-checker.mjs"];
const frozenBefore = frozenPaths.map(path => file(join(experiments, path)));
const manifestPath = join(here, "fixtures/manifest.json");
const gatesPath = join(here, "gates.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const gates = JSON.parse(readFileSync(gatesPath, "utf8"));
assert.equal(gates.manifest.sha256, hash(readFileSync(manifestPath)));
const selected = process.argv[2];
const prior = selected ? JSON.parse(readFileSync(join(here, "results/observations.json"), "utf8")) : null;
if (selected) assert.ok(manifest.fixtures.some(fixture => fixture.name === selected));
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Use the scoped experiments Nix shell");
const compiler = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compiler);
const expected = {
    "01-direct-alias": { input: [0], native: 1, migration: "RETURN_DOMAIN", obligation: "allocation-wide view preservation" },
    "02-helper-alias": { input: [0], native: 1, migration: "RETURN_DOMAIN", obligation: "interprocedural alias/write preservation" },
    "03-string-plus": { input: ["left", "right"], native: "leftright", migration: "NUMERIC_DOMAIN", obligation: "operator operand domain" },
    "04-broad-cell": { input: [0], native: 1, migration: "done", obligation: "honest broad-cell positive control" },
    "05-fresh-copy": { input: [0], native: 0, migration: "done", obligation: "allocation separation positive control" },
    "06-correlated-discriminant": { input: [["number", 1]], native: ["text", 1], migration: "RETURN_DOMAIN", obligation: "whole-product invariant preservation" },
    "07-contextual-void": { input: [], native: false, migration: "done", obligation: "void is not runtime undefined" },
    "08-numeric-heap-flow": { input: [0], native: "x1", migration: "NUMERIC_DOMAIN", obligation: "numeric use-site type needs heap value-flow preservation" },
};
function typedSource(directory) {
    const configPath = join(directory, "tsconfig.json");
    const read = ts.readConfigFile(configPath, ts.sys.readFile);
    assert.equal(read.error, undefined);
    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, directory);
    assert.equal(parsed.errors.length, 0);
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const checker = program.getTypeChecker();
    const observations = [];
    const at = node => { const source = node.getSourceFile(); const point = source.getLineAndCharacterOfPosition(node.getStart()); return { file: relative(directory, source.fileName), line: point.line + 1, column: point.character + 1, offset: node.getStart() }; };
    const type = node => checker.typeToString(checker.getTypeAtLocation(node));
    for (const source of program.getSourceFiles().filter(source => source.fileName.startsWith(join(directory, "src") + "/"))) {
        const visit = node => {
            if (ts.isVariableDeclaration(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node)
                || ts.isBinaryExpression(node) || ts.isArrowFunction(node) || ts.isReturnStatement(node)) {
                const record = { kind: ts.SyntaxKind[node.kind], ...at(node), text: node.getText(), type: type(node) };
                if (ts.isVariableDeclaration(node)) record.binding = `${record.file}:${node.getStart()}`;
                if (ts.isBinaryExpression(node)) Object.assign(record, { operator: node.operatorToken.getText(), leftType: type(node.left), rightType: type(node.right) });
                if (ts.isCallExpression(node)) record.resultType = type(node);
                if (ts.isReturnStatement(node) && node.expression) record.expressionType = type(node.expression);
                observations.push(record);
            }
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    return { compiler: { path: compiler, sha256: hash(readFileSync(compiler)), version: ts.version }, config: file(configPath), observations };
}
function graphFor(args) {
    const cells = [], seen = new Map();
    const value = item => {
        if (!Array.isArray(item)) return item;
        if (seen.has(item)) return { ref: seen.get(item) };
        const id = `cell-${cells.length}`;
        seen.set(item, id);
        const cell = { id, items: [] }; cells.push(cell);
        cell.items = item.map(value);
        return { ref: id };
    };
    return { cells, roots: args.map(value) };
}
function materialize(checked, world, value) {
    if (value && typeof value === "object" && Object.hasOwn(value, "ref")) {
        const observed = checked.observe(world, value);
        assert.equal(observed.kind, "tuple", "Only data results are observed by this harness");
        return observed.items.map(item => materialize(checked, world, item));
    }
    return value;
}
const matches = [];
for (const fixture of manifest.fixtures) {
    const spec = expected[fixture.name]; assert.ok(spec);
    const directory = resolve(here, fixture.directory);
    const output = join(here, "results", fixture.name);
    const gate = gates.fixtures.find(gate => gate.name === fixture.name); assert.ok(gate);
    for (const entry of gate.sourceHashes) assert.equal(hash(readFileSync(join(directory, entry.file))), entry.sha256);
    for (const entry of gate.emittedFiles) assert.equal(hash(readFileSync(join(directory, entry.file))), entry.sha256);
    for (const command of ["check", "build"]) assert.equal(gate.gates.find(gate => gate.command === command).exitCode, 0);
    if (selected && fixture.name !== selected) {
        const previous = prior.fixtures.find(row => row.name === fixture.name); assert.ok(previous);
        for (const artifact of Object.values(previous.artifacts)) assert.equal(hash(readFileSync(join(experiments, artifact.file))), artifact.sha256);
        const sourceRecord = JSON.parse(readFileSync(join(experiments, previous.artifacts.observations.file), "utf8"));
        for (const entry of sourceRecord.sourceHashes) assert.equal(hash(readFileSync(join(directory, entry.file))), entry.sha256);
        assert.deepEqual(previous.gates, gate.gates.map(({command, exitCode, signal}) => ({command, exitCode, signal})));
        const producer = previous.producer ?? file(join(here, "history/08-before-formatting/run-observations.mjs"));
        assert.equal(producer.sha256, previous.producer?.sha256 ?? prior.producer.sha256);
        matches.push({ ...previous, producer });
        continue;
    }
    const checked = inspectStateSourceProject(directory);
    const admission = write(join(output, "admission.json"), checked.result);
    const ir = write(join(output, "ir.wire.json"), encodeWire(checked.ir));
    assert.equal(hash(stringifyWire(checked.ir)), checked.result.irSha256);
    const types = write(join(output, "type-observations.json"), typedSource(directory));
    assert.equal(checked.result.accepted, true, `Expected structurally admitted migration fixture ${fixture.name}`);
    const builtBefore = checked.verifyBuiltImports();
    const emitted = await import(pathToFileURL(join(directory, "dist/probe/probe.js")));
    const scenarios = [{ name: "primary", ...spec }];
    if (fixture.name === "06-correlated-discriminant") scenarios.push({ name: "already-text", input: [["text", "payload"]], native: ["text", "payload"], migration: "done" });
    const observed = [];
    for (const scenario of scenarios) {
        const nativeArgs = structuredClone(scenario.input);
        const nativeInput = encodeWire(nativeArgs);
        let nativeResult;
        try {
            const value = emitted.probe(...nativeArgs);
            nativeResult = { kind: "done", valueWire: encodeWire(value), argumentsAfterWire: encodeWire(nativeArgs), returnsArgumentZero: Array.isArray(value) && value === nativeArgs[0] };
            assert.deepEqual(encodeWire(value), encodeWire(scenario.native));
        } catch (error) {
            nativeResult = { kind: "threw", errorName: error.name, message: error.message, argumentsAfterWire: encodeWire(nativeArgs) };
            throw error;
        }
        const graph = graphFor(scenario.input);
        const created = checked.createWorld(stringifyWire(graph));
        const initialWorldWire = encodeWire(created.world);
        let migration;
        try {
            const result = checked.call(created.world, `${fixture.sourceFile}#${fixture.exportName}`, stringifyWire(created.roots));
            migration = { kind: result.kind, completionWire: encodeWire(result), initialWorldUnchanged: stringifyWire(created.world) === JSON.stringify(initialWorldWire) };
            if (result.kind === "done") {
                migration.valueWire = encodeWire(materialize(checked, result.world, result.value));
                migration.argumentsAfterWire = encodeWire(created.roots.map(item => materialize(checked, result.world, item)));
                migration.returnsArgumentZero = Boolean(result.value && typeof result.value === "object" && Object.hasOwn(result.value, "ref") && result.value.ref === created.roots[0]?.ref);
                assert.deepEqual(migration.valueWire, nativeResult.valueWire);
                assert.deepEqual(migration.argumentsAfterWire, nativeResult.argumentsAfterWire);
                assert.equal(migration.returnsArgumentZero, nativeResult.returnsArgumentZero);
            }
            assert.equal(result.kind, scenario.migration);
        } catch (error) {
            if (!error.code || error.code === "ERR_ASSERTION") throw error;
            migration = { kind: "inspector-fault", code: error.code, message: error.message, ownProperties: Object.getOwnPropertyNames(error),
                returnsCurrentWorld: Object.hasOwn(error, "world"), initialWorldUnchanged: stringifyWire(created.world) === JSON.stringify(initialWorldWire),
                classification: "Migration-domain rejection, not a modeled source Raised completion. The frozen API throws without exposing the transient latest world." };
            assert.equal(error.code, scenario.migration);
            assert.equal(migration.returnsCurrentWorld, false);
        }
        assert.equal(migration.initialWorldUnchanged, true);
        observed.push({ name: scenario.name, inputWire: nativeInput, graphWire: encodeWire(graph), initialWorldWire, native: nativeResult, migration,
            expectationMatched: true, relation: migration.kind === "done" ? "same decoded output, post-input data, and selected alias identity" : "native finishes; frozen migration fails its operation/result bound" });
    }
    assert.deepEqual(checked.verifyBuiltImports(), builtBefore);
    const nodePaths = checked.ir.nodes.map((node, id) => ({ id, kind: node.kind, source: node.source, termWire: encodeWire(node),
        sourceLine: readFileSync(join(directory, node.source.file), "utf8").split("\n")[node.source.line - 1] }));
    const body = { name: fixture.name, obligation: spec.obligation, sourceHashes: checked.result.sourceHashes, configHashes: checked.result.configHashes,
        declaredResult: fixture.declaredResult, officialGates: gate.gates.map(({command, exitCode, signal}) => ({command, exitCode, signal})),
        builtImports: builtBefore, sourcePaths: nodePaths, scenarios: observed };
    const artifact = write(join(output, "observations.json"), body);
    matches.push({ name: fixture.name, obligation: spec.obligation, producer: file(fileURLToPath(import.meta.url)), gates: body.officialGates, admissionAccepted: checked.result.accepted, irSha256: checked.result.irSha256,
        artifacts: { admission, ir, types, observations: artifact }, scenarios: observed.map(item => ({ name: item.name, nativeKind: item.native.kind, migrationKind: item.migration.kind,
            migrationCode: item.migration.code ?? null, expectationMatched: item.expectationMatched })) });
    console.log(JSON.stringify({name: fixture.name, observations: matches.at(-1).scenarios}));
}
assert.deepEqual(frozenPaths.map(path => file(join(experiments, path))), frozenBefore);
const aggregate = { schemaVersion: 1, recordedAt: new Date().toISOString(), node: { path: process.execPath, version: process.version, sha256: hash(readFileSync(process.execPath)) },
    manifest: file(manifestPath), gates: file(gatesPath), producer: file(fileURLToPath(import.meta.url)), frozenBefore, frozenAfter: frozenBefore,
    summary: { fixtures: matches.length, officialCheckPass: gates.summary.checkPass, officialBuildPass: gates.summary.buildPass, officialLintPass: gates.summary.lintPass,
        migrationAdmitted: matches.filter(item => item.admissionAccepted).length, scenarios: matches.reduce((sum, item) => sum + item.scenarios.length, 0),
        nativeDone: matches.flatMap(item => item.scenarios).filter(item => item.nativeKind === "done").length,
        migrationDone: matches.flatMap(item => item.scenarios).filter(item => item.migrationKind === "done").length,
        migrationFaults: matches.flatMap(item => item.scenarios).filter(item => item.migrationKind === "inspector-fault").length }, fixtures: matches };
const artifact = write(join(here, "results/observations.json"), aggregate);
console.log(JSON.stringify({artifact, summary: aggregate.summary}));
