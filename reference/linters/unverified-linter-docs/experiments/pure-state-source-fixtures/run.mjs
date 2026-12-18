import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectStateSourceProject } from "../pure-state-source.mjs";
import { stringifyWire, encodeWire } from "../pure-number-wire.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "..");
const output = join(root, "results"); mkdirSync(output, { recursive: true });
const hash = value => createHash("sha256").update(value).digest("hex");
const fingerprint = path => ({ file: relative(experiments, path), sha256: hash(readFileSync(path)) });
const saveWire = (file, value) => { const path = join(output, file); writeFileSync(path, stringifyWire(value) + "\n"); return fingerprint(path); };
const manifest = JSON.parse(readFileSync(join(root, "controls/manifest.json"), "utf8"));
const official = JSON.parse(readFileSync(join(root, "controls/gates.json"), "utf8"));
const startKernel = fingerprint(join(experiments, "pure-state-source.mjs"));
const dependencies = ["pure-state-source.mjs", "pure-number-wire.mjs", "pure-ts-checker.mjs"].map(file => fingerprint(join(experiments, file)));
const startManifest = fingerprint(join(root, "controls/manifest.json"));
const startGates = fingerprint(join(root, "controls/gates.json"));
const summaries = [];

for (const fixture of manifest.fixtures) {
    const directory = join(root, fixture.directory);
    const checked = inspectStateSourceProject(directory);
    assert.equal(checked.result.accepted, fixture.expectedAdmission, fixture.name + JSON.stringify(checked.result.issues));
    const admission = saveWire(`${fixture.name}.admission.wire.json`, checked.result);
    const ir = saveWire(`${fixture.name}.ir.wire.json`, checked.ir);
    const record = { name: fixture.name, accepted: checked.result.accepted, admission, ir, scenarios: [], checks: [] };
    summaries.push(record);
    if (!checked.result.accepted) continue;
    const beforeBuilt = checked.verifyBuiltImports();
    record.builtImports = beforeBuilt;
    const native = await import(pathToFileURL(join(directory, "dist/probe/probe.js")).href);
    const factoryKey = "src/probe/probe.ts#factory";
    if (fixture.name === "17-host-result-schema") {
        const created = checked.createWorld(stringifyWire({ cells: [], roots: [] }));
        const request = checked.call(created.world, factoryKey, stringifyWire([{ capability: "clock" }]));
        assert.equal(request.kind, "request");
        for (const number of [0, -0, 0.25, NaN, Infinity, -Infinity]) {
            const completed = checked.resume(request, request.world, stringifyWire({ kind: "normal", value: number }));
            assert.equal(completed.kind, "done"); assert.ok(Object.is(completed.value, native.factory(() => number)));
            record.scenarios.push({ mode: "typed-host-return", result: encodeWire(number), matches: true });
        }
        assert.throws(() => checked.resume(request, request.world, stringifyWire({ kind: "normal", value: "wrong-number-reply" })), error => error.code === "REPLY_DOMAIN");
        const raised = checked.resume(request, request.world, stringifyWire({ kind: "throw", value: "host-failure" }));
        assert.equal(raised.kind, "raised"); assert.equal(raised.error, "host-failure");
        assert.throws(() => native.factory(() => { throw "host-failure"; }), error => error === "host-failure");
        record.scenarios.push({ mode: "typed-host-throw", result: "host-failure", matches: true });
        record.checks.push("invalid-normal-host-reply-rejected-as-protocol-error");
        assert.deepEqual(checked.verifyBuiltImports(), beforeBuilt);
        continue;
    }
    if (Number(fixture.name.slice(0, 2)) > 5) {
        // Additional numeric/import controls are handled below once their manifest is present.
        for (const initial of [0, -0, 0.25, -0.25, Number.MAX_VALUE, NaN, Infinity, -Infinity]) {
            const created = checked.createWorld(stringifyWire({ cells: [], roots: [] }));
            const actual = checked.call(created.world, factoryKey, stringifyWire([initial]));
            assert.equal(actual.kind, "done");
            const emitted = native.factory(initial);
            const decode = value => value && typeof value === "object" && "ref" in value ? checked.observe(actual.world, value).items.map(decode) : value;
            assert.deepEqual(decode(actual.value), emitted);
            record.scenarios.push({ name: "numeric", input: encodeWire(initial), result: encodeWire(emitted), matches: true });
        }
        assert.deepEqual(checked.verifyBuiltImports(), beforeBuilt);
        continue;
    }
    for (const mode of ["normal", "throw", "reentry", "reentry-throw", "ignored-return"]) {
        for (const initial of [1, -0, 0.25, Number.MAX_VALUE, NaN, Infinity, -Infinity]) {
            const number = Number(fixture.name.slice(0, 2));
            const member = number === 4;
            const created = checked.createWorld(stringifyWire({ cells: member ? [{ id: "reporter", items: [{ capability: "report" }] }] : [], roots: member ? [{ ref: "reporter" }] : [] }));
            let pending, depth = 0, nativeCallbacks, modelCallbacks;
            const objectToRef = new Map(), refToObject = new Map(), hostEvents = [];
            const marker = "reporter-failed";
            const pair = (nativeValue, modelValue, world, seen = new Set()) => {
                if (nativeValue === reporter) { assert.deepEqual(modelValue, { capability: "report" }); return; }
                if (nativeValue === undefined) { assert.deepEqual(modelValue, { undefined: true }); return; }
                if (nativeValue === null || ["string", "number", "boolean"].includes(typeof nativeValue)) { assert.ok(Object.is(nativeValue, modelValue), `Scalar mismatch ${String(nativeValue)} / ${String(modelValue)}`); return; }
                assert.ok(modelValue && Number.isSafeInteger(modelValue.ref));
                if (objectToRef.has(nativeValue)) assert.equal(objectToRef.get(nativeValue), modelValue.ref, "One native object must retain one model location");
                if (refToObject.has(modelValue.ref)) assert.equal(refToObject.get(modelValue.ref), nativeValue, "Distinct native objects must retain distinct locations");
                objectToRef.set(nativeValue, modelValue.ref); refToObject.set(modelValue.ref, nativeValue);
                if (seen.has(nativeValue)) return; seen.add(nativeValue);
                const cell = checked.observe(world, modelValue);
                if (typeof nativeValue === "function") { assert.equal(cell.kind, "closure"); return; }
                assert.ok(Array.isArray(nativeValue)); assert.equal(cell.kind, "tuple"); assert.equal(cell.items.length, nativeValue.length);
                nativeValue.forEach((item, index) => pair(item, cell.items[index], world, seen));
            };
            function reporter(...args) {
                const request = pending;
                assert.equal(request.kind, "request"); assert.equal(request.request.capability, "report");
                pair(this, request.request.receiver, request.world);
                args.forEach((item, index) => pair(item, request.request.arguments[index], request.world));
                hostEvents.push({ depth, receiver: request.request.receiver, arguments: request.request.arguments,
                    cellAtCall: checked.observe(request.world, request.request.arguments[0]).items, scalar: args[1] });
                if (mode === "throw" || mode === "reentry-throw" && depth === 1) {
                    pending = checked.resume(request, request.world, stringifyWire({ kind: "throw", value: marker }));
                    throw marker;
                }
                if ((mode === "reentry" || mode === "reentry-throw") && depth === 0) {
                    depth += 1;
                    pending = checked.call(request.world, modelCallbacks.at(-1), stringifyWire([10]));
                    try {
                        const child = nativeCallbacks.at(-1)(10);
                        assert.equal(pending.kind, "done"); pair(child, pending.value, pending.world);
                    } catch (error) {
                        assert.equal(mode, "reentry-throw"); assert.equal(error, marker); assert.equal(pending.kind, "raised");
                    }
                    depth -= 1;
                    // The outer host swallows the child failure; its current heap survives.
                    pending = checked.resume(request, pending.world, stringifyWire({ kind: "normal", value: { undefined: true } }));
                } else pending = checked.resume(request, request.world, stringifyWire({ kind: "normal", value: mode === "ignored-return" ? { opaque: "ignored-host-return" } : { undefined: true } }));
                return mode === "ignored-return" ? Promise.resolve("ignored") : undefined;
            }
            const nativeCapability = member ? [reporter] : reporter;
            const modelCapability = member ? created.roots[0] : { capability: "report" };
            const modelFactory = checked.call(created.world, factoryKey, stringifyWire([initial, modelCapability]));
            assert.equal(modelFactory.kind, "done");
            const nativeFactory = native.factory(initial, nativeCapability);
            pair(nativeFactory, modelFactory.value, modelFactory.world);
            const modelValues = checked.observe(modelFactory.world, modelFactory.value).items;
            nativeCallbacks = nativeFactory.filter(item => typeof item === "function");
            modelCallbacks = modelValues.filter(item => checked.observe(modelFactory.world, item).kind === "closure");
            pending = checked.call(modelFactory.world, modelCallbacks[0], stringifyWire([2]));
            let nativeOutcome;
            try { const value = nativeCallbacks[0](2); nativeOutcome = "done"; assert.equal(pending.kind, "done"); pair(value, pending.value, pending.world); }
            catch (error) { if (error !== marker) throw error; nativeOutcome = "raised"; assert.equal(pending.kind, "raised"); assert.equal(pending.error, marker); }
            pair(nativeFactory, modelFactory.value, pending.world);
            if (number === 3 && initial === 1 && ["normal", "ignored-return", "throw"].includes(mode)) assert.deepEqual(checked.observe(pending.world, modelValues[0]).items, [4]);
            const witness = { fixture: fixture.name, mode, initial, sourceOutcome: pending.kind, nativeOutcome, hostEvents,
                finalWorld: pending.world, sourceValue: pending.kind === "done" ? pending.value : pending.error,
                objectRelations: [...refToObject.keys()].map(ref => ({ ref, kind: typeof refToObject.get(ref) === "function" ? "closure" : "tuple" })), matches: true };
            const artifact = saveWire(`${fixture.name}-${mode}-${record.scenarios.length}.wire.json`, witness);
            record.scenarios.push({ mode, input: encodeWire(initial), requests: hostEvents.length, outcome: pending.kind, matches: true, artifact });
        }
    }
    // Explicit alias graph and API-integrity controls. They do not run arbitrary host objects.
    assert.throws(() => checked.createWorld(stringifyWire({ cells: [], roots: [{ ref: "missing" }] })), error => error.code === "VALUE_REFERENCE");
    assert.throws(() => checked.createWorld(stringifyWire({ cells: [{ id: "x", items: [] }, { id: "x", items: [] }], roots: [] })), error => error.code === "GRAPH_DOMAIN");
    const base = checked.createWorld(stringifyWire({ cells: [], roots: [] }));
    assert.throws(() => checked.call(base.world, Object.freeze({ ref: 0 }), stringifyWire([])), error => error.code === "CALL_TARGET");
    assert.throws(() => checked.resume({}, base.world, stringifyWire({ kind: "normal", value: null })), error => error.code === "REQUEST_PROVENANCE");
    assert.throws(() => { base.world.heap.push(null); }, TypeError);
    record.checks.push("dangling-reference-rejected", "duplicate-allocation-id-rejected", "forged-target-rejected", "forged-request-rejected", "world-frozen");
    if (fixture.name === "01-shared-cell") {
        const one = checked.call(base.world, factoryKey, stringifyWire([1, { capability: "report" }]));
        const two = checked.call(base.world, factoryKey, stringifyWire([2, { capability: "report" }]));
        const left = checked.observe(one.world, one.value).items[1];
        assert.throws(() => checked.call(two.world, left, stringifyWire([1])), error => error.code === "VALUE_REFERENCE");
        const request = checked.call(one.world, left, stringifyWire([1]));
        assert.throws(() => checked.resume(request, two.world, stringifyWire({ kind: "normal", value: { undefined: true } })), error => error.code === "WORLD_LINEAGE");
        record.checks.push("sibling-allocation-reference-rejected", "divergent-world-resume-rejected", "nested-throw-no-write-resume-regression-in-scenarios");
    }
    assert.deepEqual(checked.verifyBuiltImports(), beforeBuilt);
    console.log(JSON.stringify({ fixture: fixture.name, accepted: true, scenarios: record.scenarios.length }));
}
assert.deepEqual(fingerprint(join(experiments, "pure-state-source.mjs")), startKernel, "Kernel changed during run");
for (const dependency of dependencies) assert.deepEqual(fingerprint(join(experiments, dependency.file)), dependency, "Dependency changed during run");
assert.deepEqual(fingerprint(join(root, "controls/manifest.json")), startManifest);
assert.deepEqual(fingerprint(join(root, "controls/gates.json")), startGates);
const inheritedRejects = ["negative-ambient", "negative-await-using"].map(name => {
    const checked = inspectStateSourceProject(join(experiments, "pure-ts-fixtures", name));
    assert.equal(checked.result.accepted, false);
    return { name, admission: saveWire(`inherited-${name}.admission.wire.json`, checked.result) };
});
const summary = { schemaVersion: 1, recordedAt: new Date().toISOString(), scope: "Source migration semantics; not a pure-authoring certificate",
    kernel: startKernel, dependencies, inheritedRejects, runner: fingerprint(fileURLToPath(import.meta.url)), manifest: startManifest, officialGates: startGates,
    counts: { fixtures: summaries.length, admitted: summaries.filter(item => item.accepted).length, rejected: summaries.filter(item => !item.accepted).length,
        comparedScenarios: summaries.reduce((n, item) => n + item.scenarios.length, 0), comparisonsMatched: true }, fixtures: summaries };
writeFileSync(join(output, "run-results.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary.counts));
