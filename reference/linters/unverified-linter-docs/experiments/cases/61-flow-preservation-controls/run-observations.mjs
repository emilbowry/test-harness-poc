import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectStateSourceProject } from "../../pure-state-source.mjs";
import { encodeWire, stringifyWire } from "../../pure-number-wire.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const file = path => ({ file: relative(root, path), sha256: hash(readFileSync(path)) });
const read = path => JSON.parse(readFileSync(path, "utf8"));
const save = (path, value) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(value, null, 2) + "\n"); return file(path); };
const manifestPath = join(here, "fixtures/manifest.json");
const gatesPath = join(here, "gates.json");
const manifest = read(manifestPath), gates = read(gatesPath);
assert.equal(gates.manifest.sha256, hash(readFileSync(manifestPath)));
const frozen = ["pure-state-source.mjs", "pure-state-source-results.json", "pure-number-wire.mjs", "pure-ts-checker.mjs", "source-typing-obligations-report.json",
    "cases/59-progress-state/migration/src/oracle/oracle.ts"].map(path => file(join(root, path)));
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"));
const compiler = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compiler);
const U = { undefined: true };

function typeEvidence(directory) {
    const config = join(directory, "tsconfig.json");
    const read = ts.readConfigFile(config, ts.sys.readFile); assert.equal(read.error, undefined);
    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, directory); assert.equal(parsed.errors.length, 0);
    const program = ts.createProgram(parsed.fileNames, parsed.options), checker = program.getTypeChecker(), observations = [];
    const at = node => { const sf = node.getSourceFile(), point = sf.getLineAndCharacterOfPosition(node.getStart()); return { file: relative(directory, sf.fileName), offset: node.getStart(), line: point.line + 1, column: point.character + 1 }; };
    const type = node => checker.typeToString(checker.getTypeAtLocation(node));
    for (const sf of program.getSourceFiles().filter(sf => sf.fileName.startsWith(join(directory, "src") + "/"))) {
        const visit = node => {
            if (ts.isVariableDeclaration(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node) || ts.isBinaryExpression(node) || ts.isReturnStatement(node)) {
                const row = { ...at(node), kind: ts.SyntaxKind[node.kind], text: node.getText(), type: type(node) };
                if (ts.isBinaryExpression(node)) Object.assign(row, { operator: node.operatorToken.getText(), leftType: type(node.left), rightType: type(node.right) });
                if (ts.isCallExpression(node)) Object.assign(row, { argumentTypes: node.arguments.map(type), explicitTypeArguments: node.typeArguments?.map(arg => ({ text: arg.getText(), type: type(arg) })) ?? [] });
                if (ts.isReturnStatement(node) && node.expression) row.expressionType = type(node.expression);
                observations.push(row);
            }
            ts.forEachChild(node, visit);
        }; visit(sf);
    }
    return { compiler: { path: compiler, sha256: hash(readFileSync(compiler)), version: ts.version }, config: file(config), observations };
}
function nativeGraph(values, capabilities = new Map(), opaque = new Map()) {
    const cells = [], seen = new Map();
    const value = item => {
        if (item === undefined) return U;
        if (capabilities.has(item)) return { capability: capabilities.get(item) };
        if (opaque.has(item)) return { opaque: opaque.get(item) };
        if (!Array.isArray(item)) { assert.ok(item === null || ["number", "string", "boolean"].includes(typeof item)); return item; }
        if (seen.has(item)) return { ref: seen.get(item) };
        const id = `cell-${cells.length}`, cell = { id, items: [] };
        seen.set(item, id); cells.push(cell); cell.items = item.map(value); return { ref: id };
    };
    return { cells, roots: values.map(value) };
}
function modelGraph(checked, world, values) {
    const cells = [], seen = new Map();
    const value = item => {
        if (!item || typeof item !== "object" || !Object.hasOwn(item, "ref")) return item;
        if (seen.has(item.ref)) return { ref: seen.get(item.ref) };
        const observed = checked.observe(world, item); assert.equal(observed.kind, "tuple");
        const id = `cell-${cells.length}`, cell = { id, items: [] };
        seen.set(item.ref, id); cells.push(cell); cell.items = observed.items.map(value); return { ref: id };
    };
    return { cells, roots: values.map(value) };
}
function execute(checked, world, target, args, handler) {
    let knownWorld = world;
    const events = [];
    try {
        let result = checked.call(world, target, stringifyWire(args));
        while (result.kind === "request") {
            knownWorld = result.world;
            events.push({ kind: "request", suspensionWire: encodeWire(result) });
            assert.ok(handler, "Unexpected request in a closed control");
            const reply = handler(result, events);
            knownWorld = reply.world;
            events.push({ kind: "reply", worldWire: encodeWire(reply.world), completionWire: encodeWire(reply.completion) });
            result = checked.resume(result, reply.world, stringifyWire(reply.completion));
        }
        knownWorld = result.world;
        return { kind: result.kind, result, world: knownWorld, events, evidence: { kind: result.kind, completionWire: encodeWire(result), events } };
    } catch (error) {
        if (!error.code || error.code === "ERR_ASSERTION") throw error;
        return { kind: "inspector-fault", world: knownWorld, events, evidence: { kind: "inspector-fault", code: error.code, message: error.message,
            ownProperties: Object.getOwnPropertyNames(error), carriesCurrentWorld: Object.hasOwn(error, "world"), lastObservableWorldWire: encodeWire(knownWorld), events,
            classification: "Frozen migration-domain error, not a source Raised completion. Last observable world is not a claimed final fault world." } };
    }
}
const entry = name => `src/probe/probe.ts#${name}`;
const fixtureRows = [];
for (const fixture of manifest.fixtures) {
    const directory = resolve(here, fixture.directory), output = join(here, "results", fixture.name);
    const gate = gates.fixtures.find(row => row.name === fixture.name); assert.ok(gate);
    for (const item of [...gate.sourceHashes, ...gate.renderedCompilerInputs, ...gate.emittedFiles]) assert.equal(hash(readFileSync(join(directory, item.file))), item.sha256);
    for (const command of ["check", "build"]) assert.equal(gate.gates.find(row => row.command === command).exitCode, 0);
    const checked = inspectStateSourceProject(directory);
    const admission = save(join(output, "admission.json"), checked.result);
    const ir = save(join(output, "ir.wire.json"), encodeWire(checked.ir));
    assert.equal(hash(stringifyWire(checked.ir)), checked.result.irSha256);
    const types = save(join(output, "type-observations.json"), typeEvidence(directory));
    assert.equal(checked.result.accepted, true, `Migration structural admission failed: ${fixture.name}`);
    const built = checked.verifyBuiltImports();
    const emitted = await import(pathToFileURL(join(directory, "dist/probe/probe.js")));
    const scenarios = [];
    function ordinary(name, args, expectedValue, expectedModel, options = {}) {
        const graph = nativeGraph(args, options.capabilities, options.opaque);
        const created = checked.createWorld(stringifyWire(graph));
        const nativeEvents = options.nativeEvents ?? [];
        const value = emitted.probe(...args);
        assert.deepEqual(encodeWire(value), encodeWire(expectedValue));
        const native = { kind: "done", valueWire: encodeWire(value), argumentsAndResultGraphWire: encodeWire(nativeGraph([...args, value], options.capabilities, options.opaque)), events: nativeEvents };
        const model = execute(checked, created.world, entry("probe"), created.roots, options.handler && ((request, events) => options.handler(checked, request, events)));
        if (expectedModel === "done") {
            assert.equal(model.kind, "done");
            const actual = encodeWire(modelGraph(checked, model.world, [...created.roots, model.result.value]));
            assert.deepEqual(actual, native.argumentsAndResultGraphWire);
            model.evidence.argumentsAndResultGraphWire = actual;
        } else {
            assert.equal(model.kind, "inspector-fault"); assert.equal(model.evidence.code, expectedModel);
            assert.equal(model.evidence.carriesCurrentWorld, false);
        }
        scenarios.push({ name, ingressGraphWire: encodeWire(graph), initialWorldWire: encodeWire(created.world), native, migration: model.evidence,
            expectationMatched: true, scope: expectedModel === "done" ? "Observed output and caller-visible alias graph agree" : "Native completes normally; frozen migration rejects an operation/result domain" });
    }
    if (fixture.name === "01-public-alias") {
        const shared = [0]; ordinary("same-public-cell", [shared, shared], "x1", "NUMERIC_DOMAIN");
        ordinary("distinct-public-cells", [[0], [0]], 1, "done");
    } else if (fixture.name === "02-reference-copy") ordinary("fresh-outer-shared-inner", [0], "x1", "NUMERIC_DOMAIN");
    else if (fixture.name === "03-branch-repair") {
        for (const initial of [["number", 2], ["text", "old"]]) for (const flag of [false, true]) {
            ordinary(`${initial[0]}-to-${flag ? "text" : "number"}`, [structuredClone(initial), flag], flag ? ["text", "payload"] : ["number", 1], "done");
        }
    } else if (fixture.name === "04-captured-storage") {
        const created = checked.createWorld(stringifyWire({ cells: [], roots: [] }));
        let world = created.world;
        const steps = [];
        const nativeA = emitted.make(0), nativeB = emitted.make(10);
        const modelA = execute(checked, world, entry("make"), [0]); assert.equal(modelA.kind, "done"); world = modelA.world;
        const modelB = execute(checked, world, entry("make"), [10]); assert.equal(modelB.kind, "done"); world = modelB.world;
        const pairA = checked.observe(world, modelA.result.value).items, pairB = checked.observe(world, modelB.result.value).items;
        assert.notEqual(nativeA, nativeB); assert.notEqual(nativeA[0], nativeB[0]); assert.notEqual(nativeA[1], nativeB[1]);
        assert.notEqual(modelA.result.value.ref, modelB.result.value.ref); assert.notEqual(pairA[0].ref, pairB[0].ref); assert.notEqual(pairA[1].ref, pairB[1].ref);
        for (const [name, nativeTarget, modelTarget, expectedValue, expectedModel] of [
            ["read-A-before", nativeA[0], pairA[0], 1, "done"],
            ["read-B-before", nativeB[0], pairB[0], 11, "done"],
            ["write-A", nativeA[1], pairA[1], 0, "done"],
            ["read-A-after", nativeA[0], pairA[0], "x1", "NUMERIC_DOMAIN"],
            ["read-B-after", nativeB[0], pairB[0], 11, "done"],
            ["read-A-again", nativeA[0], pairA[0], "x1", "NUMERIC_DOMAIN"],
        ]) {
            const value = nativeTarget(); assert.deepEqual(encodeWire(value), encodeWire(expectedValue));
            const model = execute(checked, world, modelTarget, []);
            if (expectedModel === "done") { assert.equal(model.kind, "done"); assert.deepEqual(encodeWire(model.result.value), encodeWire(value)); world = model.world; }
            else { assert.equal(model.kind, "inspector-fault"); assert.equal(model.evidence.code, expectedModel); }
            steps.push({ name, native: { kind: "done", valueWire: encodeWire(value) }, migration: model.evidence, expectationMatched: true });
        }
        scenarios.push({ name: "two-factories-and-persistent-captures", nativeAllocationsDistinct: true,
            modelReferences: { pairA: modelA.result.value.ref, pairB: modelB.result.value.ref, readA: pairA[0].ref, readB: pairB[0].ref, writeA: pairA[1].ref, writeB: pairB[1].ref },
            factoryA: modelA.evidence, factoryB: modelB.evidence, steps, expectationMatched: true,
            faultContinuationScope: "Later calls use the last successful world. The failing reader has no write; this does not establish general recovery from interpreter faults or return a missing transient world.",
            scope: "Repeated factories allocate distinct live tuples; repeated closures retain the same captured locations. Universal lifecycle certification is a separate solver obligation." });
    } else if (fixture.name === "05-compound-order") ordinary("old-one-before-rhs-ten", [[1]], 3, "done");
    else if (fixture.name === "06-callee-order") ordinary("old-callee-before-replacement", [], [11, 21], "done");
    else if (fixture.name === "07-callback-reentry") {
        for (const mutate of [false, true]) {
            const nativeEvents = [];
            const callback = function (cell) { nativeEvents.push({ callback: mutate ? "owned-mutate" : "no-op", beforeWire: encodeWire(cell), receiverGraphWire: encodeWire(nativeGraph([this], capabilities)) });
                const result = mutate ? emitted.mutate(cell) : 0;
                nativeEvents.push({ returnedWire: encodeWire(result), afterWire: encodeWire(cell) }); return result; };
            const capabilities = new Map([[callback, "callback"]]);
            ordinary(mutate ? "reentrant-owned-write" : "no-op-callback", [[0], callback], mutate ? "x1" : 1, mutate ? "NUMERIC_DOMAIN" : "done", {
                capabilities, nativeEvents,
                handler: (checked, request, events) => {
                    assert.equal(request.request.capability, "callback");
                    const receiverGraphWire = encodeWire(modelGraph(checked, request.world, [request.request.receiver]));
                    assert.deepEqual(receiverGraphWire, nativeEvents[0].receiverGraphWire);
                    events.push({ kind: "receiver-correspondence", receiverGraphWire });
                    if (!mutate) return { world: request.world, completion: { kind: "normal", value: 0 } };
                    const inner = execute(checked, request.world, entry("mutate"), request.request.arguments);
                    assert.equal(inner.kind, "done"); events.push({ kind: "owned-reentry", evidence: inner.evidence });
                    return { world: inner.world, completion: { kind: "normal", value: inner.result.value } };
                },
            });
        }
    } else if (fixture.name === "08-actual-generic") {
        assert.equal(hash(readFileSync(join(directory, "src/oracle/oracle.ts"))), hash(readFileSync(join(root, "cases/59-progress-state/migration/src/oracle/oracle.ts"))));
        const nativeEvents = [];
        const client = { trackProgress: () => 0, downloadTo: () => Promise.resolve({ code: 200, message: "unused" }) };
        const reporter = function (...args) { nativeEvents.push({ reporterArgumentsWire: encodeWire(args), receiverGraphWire: encodeWire(nativeGraph([this], capabilities, opaque)) }); };
        const capabilities = new Map([[reporter, "reporter"]]), opaque = new Map([[client, "client"]]);
        ordinary("literal-count-refinement", [client, ["file", "path", 7], reporter, [9, 0, 5, 0, 100, 0, 0, 0]], 1, "RETURN_DOMAIN", {
            capabilities, opaque, nativeEvents,
            handler: (checked, request, events) => {
                assert.equal(request.request.capability, "reporter");
                const receiverGraphWire = encodeWire(modelGraph(checked, request.world, [request.request.receiver]));
                assert.deepEqual(receiverGraphWire, nativeEvents[0].receiverGraphWire);
                assert.deepEqual(encodeWire(request.request.arguments), nativeEvents[0].reporterArgumentsWire);
                events.push({ kind: "reporter-state", argumentsWire: encodeWire(request.request.arguments), receiverGraphWire });
                return { world: request.world, completion: { kind: "normal", value: U } };
            },
        });
    } else throw new Error(`Unexpected fixture ${fixture.name}`);
    assert.deepEqual(checked.verifyBuiltImports(), built);
    const body = { name: fixture.name, sourceHashes: checked.result.sourceHashes, configHashes: checked.result.configHashes, builtImports: built,
        sourceSites: checked.ir.nodes.map((node, id) => ({ id, kind: node.kind, source: node.source, termWire: encodeWire(node) })), scenarios };
    const observation = save(join(output, "observations.json"), body);
    fixtureRows.push({ name: fixture.name, directory: relative(root, directory), admissionAccepted: checked.result.accepted, irSha256: checked.result.irSha256,
        artifacts: { admission, ir, types, observations: observation }, gates: gate.gates.map(({command, exitCode, signal}) => ({command, exitCode, signal})),
        scenarioCount: scenarios.length, allExpectationsMatched: scenarios.every(item => item.expectationMatched) });
    console.log(JSON.stringify({ name: fixture.name, scenarios: scenarios.length, allExpectationsMatched: true }));
}
assert.deepEqual(frozen.map(item => file(join(root, item.file))), frozen);
const aggregate = { schemaVersion: 1, recordedAt: new Date().toISOString(), producer: file(fileURLToPath(import.meta.url)), manifest: file(manifestPath), gates: file(gatesPath),
    node: { path: process.execPath, version: process.version, sha256: hash(readFileSync(process.execPath)) }, frozenBefore: frozen, frozenAfter: frozen,
    summary: { fixtures: fixtureRows.length, officialCheckPass: gates.summary.checkPass, officialBuildPass: gates.summary.buildPass, officialLintPass: gates.summary.lintPass,
        migrationAdmitted: fixtureRows.filter(item => item.admissionAccepted).length, scenarios: fixtureRows.reduce((sum, item) => sum + item.scenarioCount, 0),
        allExpectationsMatched: fixtureRows.every(item => item.allExpectationsMatched) }, fixtures: fixtureRows };
console.log(JSON.stringify({ aggregate: save(join(here, "results/observations.json"), aggregate), summary: aggregate.summary }));
