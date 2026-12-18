import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { nativeDispatch } from "./native-oracle.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/56-dispatch-source");
const frozenRoot = resolve(root, "../47-live-dispatch-transition");
const frozenResults = resolve(experiments, "results/47-live-dispatch-transition");
mkdirSync(out, { recursive: true });
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = file => hash(readFileSync(file));
const readJson = file => JSON.parse(readFileSync(file, "utf8"));
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const save = (name, value) => writeFileSync(resolve(out, name), JSON.stringify(value, null, 2) + "\n");
const list = values => values.length === 0
    ? ["nil"] : ["cons", values[0], list(values.slice(1))];
const items = value => value[0] === "nil"
    ? [] : [value[1], ...items(value[2])];
const freeze = value => {
    if (value !== null && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
    }
    return value;
};
const deepFrozen = value => value === null || typeof value !== "object" ||
    Object.isFrozen(value) && Object.values(value).every(deepFrozen);
const inputOf = scenario => list(scenario.rules.map(rule =>
    [rule.id, rule.listener, rule.event, list(rule.actions)]));

const rule = (id, listener, event, actions) => ({ id, listener, event, actions });
const scenario = (name, initial, rules, event = "outer") => ({ name, initial, rules, event });
const named = [
    scenario("baseline", ["A", "B"], []),
    scenario("duplicate-initial-registration", ["A", "A", "B"], []),
    scenario("delete-unvisited-listener", ["A", "B"], [rule("r0", "A", "outer", [["delete", "B"]])]),
    scenario("add-new-listener", ["A", "B"], [rule("r0", "A", "outer", [["add", "C"]])]),
    scenario("delete-readd-unvisited-moves-to-end", ["A", "B", "C"], [rule("r0", "A", "outer", [["delete", "B"], ["add", "B"]])]),
    scenario("delete-readd-self-revisits", ["A", "B"], [rule("r0", "A", "outer", [["delete", "A"], ["add", "A"]])]),
    scenario("add-existing-is-idempotent", ["A", "B"], [rule("r0", "A", "outer", [["add", "B"]])]),
    scenario("delete-readd-visited-listener", ["A", "B"], [rule("r0", "B", "outer", [["delete", "A"], ["add", "A"]])]),
    scenario("synchronous-reentrant-dispatch", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]])]),
    scenario("same-event-synchronous-reentry", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "outer"]])]),
    scenario("inner-add-visible-to-both-cursors", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["add", "C"]])]),
    scenario("inner-delete-visible-to-outer-cursor", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["delete", "B"]])]),
    scenario("nested-reentry-depth-three", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["dispatch", "deep"]])]),
    scenario("outer-resumes-after-inner-readd", ["A", "B", "C"], [rule("r0", "A", "outer", [["delete", "B"], ["dispatch", "inner"], ["add", "B"]])]),
    scenario("two-once-rules-for-readded-self", ["A", "B"], [rule("r0", "A", "outer", [["delete", "A"], ["add", "A"]]), rule("r1", "A", "outer", [["add", "C"]])]),
];
const atoms = [
    ["add", "A"], ["add", "B"], ["add", "C"],
    ["delete", "A"], ["delete", "B"], ["delete", "C"],
    ["dispatch", "inner"], ["dispatch", "outer"],
];
const sequences = [[], ...atoms.map(action => [action]),
    ...atoms.flatMap(first => atoms.map(second => [first, second]))];
const generated = [];
for (const initial of [["A"], ["A", "B"], ["A", "B", "C"]]) {
    for (const listener of ["A", "B"]) {
        for (const actions of sequences) {
            for (const mode of ["none", "inner-add", "inner-readd"]) {
                const rules = [rule("r0", listener, "outer", actions)];
                if (mode === "inner-add") rules.push(rule("r1", "A", "inner", [["add", "C"]]));
                if (mode === "inner-readd") rules.push(rule("r1", "B", "inner", [["delete", "A"], ["add", "A"]]));
                generated.push(scenario(`generated-${generated.length}`, initial, rules));
            }
        }
    }
}
const cases = [...named, ...generated];
const evidence = [];

const main = async () => {
    const baseline = readJson(resolve(frozenResults, "all-traces.json"));
    assert.equal(cases.length, 1329);
    assert.equal(named.length, 15);
    assert.equal(generated.length, 1314);
    assert.ok(same(cases, baseline.map(item => item.scenario)), "Corpus differs from frozen case47");
    assert.ok(baseline.every(item => item.equal), "Frozen baseline contains a correspondence failure");
    assert.equal(fileHash(resolve(root, "native-oracle.mjs")), fileHash(resolve(frozenRoot, "native-oracle.mjs")), "Native oracle must remain byte-identical");
    const corpusBlock = text => text.slice(text.indexOf("const rule ="), text.indexOf("const evidence ="));
    assert.equal(corpusBlock(readFileSync(resolve(root, "verify-dispatch.mjs"), "utf8")), corpusBlock(readFileSync(resolve(frozenRoot, "verify-dispatch.mjs"), "utf8")), "Corpus constructor must remain verbatim");
    const checkerPath = resolve(experiments, "pure-adt-checker.mjs");
    const bridgePath = resolve(experiments, "pure-ts-checker.mjs");
    const checkerBefore = fileHash(checkerPath);
    const bridgeBefore = fileHash(bridgePath);
    const { inspectAdtProject, verifyBuiltImports } = await import(pathToFileURL(checkerPath));
    const checked = inspectAdtProject(root);
    save("source-admission.json", checked.result);
    assert.ok(checked.result.accepted, JSON.stringify(checked.result.issues));
    const builtImports = verifyBuiltImports(root, checked.result);
    save("built-imports.json", builtImports);
    const compiled = await import(pathToFileURL(resolve(root, "dist/dispatch/dispatch.js")));
    const schemas = {};
    const sourceHashSets = {};
    const declaredSchemaHashes = {};
    for (const name of ["begin", "step"]) {
        const schema = checked.schema("src/dispatch/dispatch.ts", name);
        const digest = hash(JSON.stringify(schema));
        schemas[digest] = schema;
        declaredSchemaHashes[name] = digest;
    }
    const declaredSourceHashes = hash(JSON.stringify(checked.result.sourceHashes));
    sourceHashSets[declaredSourceHashes] = checked.result.sourceHashes;
    const callsPath = resolve(out, "admission-calls.jsonl");
    writeFileSync(callsPath, "");
    let callCount = 0;
    let equalCallCount = 0;
    let maxInterpreterSteps = 0;
    const invoke = (scenario, transition, name, args) => {
        const id = callCount++;
        const ingressText = JSON.stringify(args);
        let interpreted;
        try {
            interpreted = checked.runJson("src/dispatch/dispatch.ts", name, ingressText);
        } catch (error) {
            appendFileSync(callsPath, JSON.stringify({ id, scenario, transition, name, ingressText,
                entry: { file: "src/dispatch/dispatch.ts", name },
                schemaSha256: declaredSchemaHashes[name], sourceHashesSha256: declaredSourceHashes,
                phase: "runJson", status: error.code === "RESOURCE_LIMIT" ? "resource-limited" : "failed",
                error: { code: error.code ?? null, message: error.message } }) + "\n");
            throw error;
        }
        const schemaSha256 = hash(JSON.stringify(interpreted.schema));
        const sourceHashesSha256 = hash(JSON.stringify(interpreted.sourceHashes));
        schemas[schemaSha256] = interpreted.schema;
        sourceHashSets[sourceHashesSha256] = interpreted.sourceHashes;
        const record = { id, scenario, transition, name, entry: interpreted.entry, ingressText,
            input: interpreted.input, interpreted: interpreted.output, branchTrace: interpreted.branchTrace,
            steps: interpreted.steps, schemaSha256, sourceHashesSha256,
            decodedInputDeepFrozen: deepFrozen(interpreted.input), interpretedOutputDeepFrozen: deepFrozen(interpreted.output) };
        let emitted;
        try {
            assert.ok(record.decodedInputDeepFrozen && record.interpretedOutputDeepFrozen, "Decoded values must be deeply frozen");
            emitted = compiled[name](...interpreted.input);
        } catch (error) {
            appendFileSync(callsPath, JSON.stringify({ ...record,
                phase: record.decodedInputDeepFrozen && record.interpretedOutputDeepFrozen ? "emitted" : "decoded-freeze", status: "failed",
                error: { code: error.code ?? null, message: error.message } }) + "\n");
            throw error;
        }
        const equal = same(interpreted.output, emitted);
        appendFileSync(callsPath, JSON.stringify({ ...record, emitted, equal, status: equal ? "equal" : "mismatch" }) + "\n");
        if (equal) equalCallCount += 1;
        maxInterpreterSteps = Math.max(maxInterpreterSteps, interpreted.steps);
        assert.ok(equal, `${scenario}:${name}:${transition} interpreted/emitted mismatch`);
        return freeze(interpreted.output);
    };
    const runModel = scenario => {
        const encoded = freeze([list(scenario.initial), inputOf(scenario), scenario.event]);
        let state = invoke(scenario.name, -1, "begin", [encoded]);
        for (let transitions = 0; transitions < 10000; transitions += 1) {
            const next = invoke(scenario.name, transitions, "step", [encoded, state]);
            if (next[0] === "done") return { trace: items(state[3]),
                listeners: items(state[0]).filter(slot => slot[1]).map(slot => slot[0]),
                used: items(state[2]).sort(), transitions };
            state = next[1];
        }
        const error = new Error("Model transition budget exhausted");
        error.code = "MODEL_TRANSITION_LIMIT";
        throw error;
    };
    for (const [index, candidate] of cases.entries()) {
        const firstCall = callCount;
        const oracle = nativeDispatch(candidate);
        const baselineOracleEqual = same(oracle, baseline[index].oracle);
        try {
            const model = runModel(candidate);
            const observations = { trace: model.trace, listeners: model.listeners, used: model.used };
            const equal = same(observations, oracle);
            const baselineEqual = same(observations, baseline[index].model);
            evidence.push({ scenario: candidate, status: equal && baselineEqual && baselineOracleEqual ? "equal" : "mismatch",
                equal, baselineEqual, baselineOracleEqual, transitions: model.transitions,
                baselineTransitions: baseline[index].transitions,
                baselineTransitionCountEqual: model.transitions === baseline[index].transitions,
                calls: { first: firstCall, count: callCount - firstCall }, model: observations, oracle });
        } catch (error) {
            evidence.push({ scenario: candidate, status: error.code === "RESOURCE_LIMIT" ? "resource-limited" : "failed",
                equal: false, baselineEqual: false, baselineOracleEqual,
                calls: { first: firstCall, count: callCount - firstCall }, oracle,
                error: { code: error.code ?? null, message: error.message } });
        }
        if ((index + 1) % 200 === 0) console.log(JSON.stringify({ completed: index + 1, cases: cases.length, calls: callCount }));
    }
    save("schema-links.json", { schemas, sourceHashSets });
    writeFileSync(resolve(out, "all-traces.json"), JSON.stringify(evidence) + "\n");
    const checkerAfter = fileHash(checkerPath);
    const bridgeAfter = fileHash(bridgePath);
    assert.equal(checkerBefore, checkerAfter, "Frozen ADT checker changed during experiment");
    assert.equal(bridgeBefore, bridgeAfter, "Frozen runtime import bridge changed during experiment");
    for (const item of checked.result.sourceHashes) assert.equal(fileHash(resolve(root, item.file)), item.sha256, "Source changed after admission");
    for (const item of builtImports.emittedHashes) assert.equal(fileHash(resolve(root, item.file)), item.sha256, "Emitted code changed during experiment");
    const failures = evidence.filter(item => item.status !== "equal");
    const summary = {
        recordedAt: new Date().toISOString(), cases: cases.length, namedCases: named.length,
        generatedCases: generated.length, equalCases: evidence.filter(item => item.equal).length,
        baselineEqualCases: evidence.filter(item => item.baselineEqual).length,
        baselineOracleEqualCases: evidence.filter(item => item.baselineOracleEqual).length,
        baselineTransitionCountEqualCases: evidence.filter(item => item.baselineTransitionCountEqual).length,
        failures: failures.length, resourceLimitedCases: evidence.filter(item => item.status === "resource-limited").length,
        calls: callCount, equalCalls: equalCallCount, maxInterpreterSteps,
        maxTransitions: Math.max(0, ...evidence.map(item => item.transitions ?? 0)),
        namedEvidence: evidence.slice(0, named.length), failingEvidence: failures,
        admission: { accepted: checked.result.accepted, sourceFiles: checked.result.sourceHashes.length,
            functions: checked.result.functions.length, resourcePolicy: checked.result.resourcePolicy },
        checker: { path: checkerPath, sha256Before: checkerBefore, sha256After: checkerAfter },
        runtimeBridge: { path: bridgePath, sha256Before: bridgeBefore, sha256After: bridgeAfter },
        preservedBaseline: { fixture: "cases/47-live-dispatch-transition", corpusConstructorVerbatim: true,
            scenarioJsonSha256: hash(JSON.stringify(cases)), nativeOracleByteIdentical: true,
            files: ["verify-dispatch.mjs", "native-oracle.mjs", "src/dispatch/dispatch.ts", "src/dispatch/dispatch.types.ts"]
                .map(path => ({ path: resolve(frozenRoot, path), sha256: fileHash(resolve(frozenRoot, path)) })),
            recordedTraces: { path: resolve(frozenResults, "all-traces.json"), sha256: fileHash(resolve(frozenResults, "all-traces.json")) } },
        inputDiscipline: "Every begin/step call passes through runJson JSON parsing, closed-schema decoding and freezing; emitted TypeScript receives that exact decoded input. Interpreter results are validated against the declared output schema. Call records link ingress text, decoded input, both outputs, branch trace, schema and source hashes.",
        observation: "Exact ordered enter/leave/visit/add/delete trace, final active-listener insertion order and sorted used-rule IDs. Model transition counts are retained and checked against frozen47, not identified with native implementation steps.",
        limits: ["Finite differential evidence; no universal equivalence theorem or arbitrary SWR implementation proof.",
            "Closed listener IDs A/B/C, event IDs outer/inner/deep and finite once-per-rule scripts; no arbitrary host callbacks, exceptions, asynchronous callbacks, microtask ordering or general alias identity.",
            "The checker resource policy is unchanged. RESOURCE_LIMIT is reported separately from data-domain rejection; no fallback evaluator runs a rejected call.",
            "Research source admission and official TypeScript compilation are distinct from current production lint acceptance.",
            "The copied independent native oracle is rerun; frozen47 recorded observations are additionally compared. Frozen47 emitted JavaScript is not executed by this harness."]
    };
    save("dispatch-results.json", summary);
    console.log(JSON.stringify({ cases: summary.cases, equalCases: summary.equalCases,
        calls: summary.calls, equalCalls: summary.equalCalls, failures: summary.failures,
        resourceLimitedCases: summary.resourceLimitedCases, maxInterpreterSteps: summary.maxInterpreterSteps }));
    if (failures.length || callCount !== equalCallCount) process.exitCode = 1;
};

try { await main(); }
catch (error) {
    save("failure.json", { code: error.code ?? null, message: error.message, stack: error.stack });
    console.error(error);
    process.exitCode = 1;
}
