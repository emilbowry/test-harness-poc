import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/56-dispatch-source");
const read = path => JSON.parse(readFileSync(path, "utf8"));
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = path => hash(readFileSync(path));
const status = read(resolve(out, "status.json"));
const results = existsSync(resolve(out, "dispatch-results.json")) ? read(resolve(out, "dispatch-results.json")) : null;
const admission = existsSync(resolve(out, "source-admission.json")) ? read(resolve(out, "source-admission.json")) : null;
const fatal = existsSync(resolve(out, "failure.json")) ? read(resolve(out, "failure.json")) : null;
const typeControlPath = resolve(root, "type-control-results.json");
const typeControls = existsSync(typeControlPath) ? { path: typeControlPath, sha256: fileHash(typeControlPath), result: read(typeControlPath) } : null;
const workControlPath = resolve(root, "work-comparison.json");
const workControls = existsSync(workControlPath) ? { path: workControlPath, sha256: fileHash(workControlPath), result: read(workControlPath) } : null;
const getStatus = label => status.commands.find(item => item.label === label)?.status ?? null;
const validation = { sourceHashesChecked: false, callRecordsChecked: false, corpusChecked: false,
    typeControlHashesChecked: false, workControlHashesChecked: false };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const item of status.sourceFiles) assert.equal(fileHash(resolve(root, item.path)), item.sha256);
for (const item of status.harnessFiles.filter(item => item.path !== "write-report.mjs")) assert.equal(fileHash(resolve(root, item.path)), item.sha256);
for (const item of status.frozenFiles) assert.equal(fileHash(item.path), item.sha256);
assert.ok(status.sourceUnchanged && status.harnessUnchanged && status.checkerUnchanged);
validation.sourceHashesChecked = true;
if (typeControls) {
    assert.equal(fileHash(resolve(root, "verify-types.mjs")), typeControls.result.runnerSha256);
    for (const item of typeControls.result.sourceFiles) assert.equal(fileHash(resolve(root, item.path)), item.sha256);
    for (const control of typeControls.result.cases) {
        assert.equal(control.accepted, control.expectedAccepted);
        assert.equal(control.accepted, control.gate.exitCode === 0);
        for (const item of control.sourceFiles) assert.equal(fileHash(resolve(root, control.project, item.path)), item.sha256);
    }
    assert.equal(typeControls.result.passed, typeControls.result.cases.length);
    assert.equal(typeControls.result.failed, 0);
    validation.typeControlHashesChecked = true;
}
if (workControls) {
    assert.equal(fileHash(resolve(root, "verify-work.mjs")), workControls.result.runnerSha256);
    assert.ok(workControls.result.selectedAdmission.accepted && workControls.result.nonselectedAdmission.accepted);
    for (const item of workControls.result.selectedAdmission.sourceHashes) assert.equal(fileHash(resolve(root, item.file)), item.sha256);
    for (const item of workControls.result.nonselectedAdmission.sourceHashes) assert.equal(fileHash(resolve(root, "attempts/eager-fold", item.file)), item.sha256);
    assert.equal(workControls.result.nonselectedCheck.exitCode, 0);
    const [prefix, firstRule] = workControls.result.cases;
    assert.equal(prefix.selected.status, "returned");
    assert.equal(prefix.nonselected.status, "returned");
    assert.ok(same(prefix.selected.output, prefix.nonselected.output));
    assert.ok(prefix.nonselected.steps > prefix.selected.steps * 10);
    assert.equal(firstRule.selected.status, "returned");
    assert.equal(firstRule.nonselected.status, "resource-limit");
    assert.equal(firstRule.nonselected.code, "RESOURCE_LIMIT");
    validation.workControlHashesChecked = true;
}
let evidence = [], callRecords = 0, successfulCallRecords = 0, failedCallRecords = 0;
let schemaLinkCount = 0;
if (results) {
    evidence = read(resolve(out, "all-traces.json"));
    const links = read(resolve(out, "schema-links.json"));
    const built = read(resolve(out, "built-imports.json"));
    schemaLinkCount = Object.keys(links.schemas).length;
    for (const [digest, schema] of Object.entries(links.schemas)) assert.equal(hash(JSON.stringify(schema)), digest);
    for (const [digest, hashes] of Object.entries(links.sourceHashSets)) {
        assert.equal(hash(JSON.stringify(hashes)), digest);
        for (const item of hashes) assert.equal(fileHash(resolve(root, item.file)), item.sha256);
    }
    for (const item of built.emittedHashes) assert.equal(fileHash(resolve(root, item.file)), item.sha256);
    assert.equal(fileHash(resolve(root, "package.json")), built.packageSha256);
    assert.equal(fileHash(resolve(root, "tsconfig.json")), built.typecheckConfigSha256);
    assert.equal(fileHash(resolve(root, "tsconfig.build.json")), built.buildConfigSha256);
    const lines = createInterface({ input: createReadStream(resolve(out, "admission-calls.jsonl")), crlfDelay: Infinity });
    for await (const line of lines) {
        if (!line) continue;
        const call = JSON.parse(line);
        assert.equal(call.id, callRecords++);
        if (call.status === "equal") {
            successfulCallRecords += 1;
            assert.ok(call.equal && same(call.interpreted, call.emitted));
            assert.ok(call.decodedInputDeepFrozen && call.interpretedOutputDeepFrozen);
            assert.ok(same(JSON.parse(call.ingressText), call.input));
            assert.ok(links.schemas[call.schemaSha256]);
            assert.ok(links.sourceHashSets[call.sourceHashesSha256]);
            assert.equal(call.entry.file, "src/dispatch/dispatch.ts");
            assert.equal(call.entry.name, call.name);
            assert.ok(Array.isArray(call.branchTrace));
        } else failedCallRecords += 1;
    }
    assert.equal(callRecords, results.calls);
    assert.equal(successfulCallRecords, results.equalCalls);
    validation.callRecordsChecked = true;
    const baseline = read(results.preservedBaseline.recordedTraces.path);
    assert.equal(fileHash(results.preservedBaseline.recordedTraces.path), results.preservedBaseline.recordedTraces.sha256);
    assert.equal(hash(JSON.stringify(evidence.map(item => item.scenario))), results.preservedBaseline.scenarioJsonSha256);
    assert.ok(same(evidence.map(item => item.scenario), baseline.map(item => item.scenario)));
    assert.equal(evidence.length, 1329);
    for (const [index, item] of evidence.entries()) {
        assert.ok(same(item.oracle, baseline[index].oracle));
        if (item.status === "equal") assert.ok(same(item.model, item.oracle) && same(item.model, baseline[index].model));
    }
    for (const item of results.preservedBaseline.files) assert.equal(fileHash(item.path), item.sha256);
    assert.equal(fileHash(resolve(root, "native-oracle.mjs")), fileHash(resolve(root, "../47-live-dispatch-transition/native-oracle.mjs")));
    assert.equal(fileHash(results.checker.path), results.checker.sha256Before);
    assert.equal(results.checker.sha256Before, results.checker.sha256After);
    assert.equal(fileHash(results.runtimeBridge.path), results.runtimeBridge.sha256Before);
    assert.equal(results.runtimeBridge.sha256Before, results.runtimeBridge.sha256After);
    validation.corpusChecked = true;
}
const lint = readFileSync(resolve(out, "lint.stdout.txt"), "utf8") + readFileSync(resolve(out, "lint.stderr.txt"), "utf8");
const lintDiagnostics = lint.split("\n").flatMap(line => {
    const match = line.match(/^(.+\.tsx?):(\d+) (.+)$/);
    return match ? [{ file: match[1], line: Number(match[2]), message: match[3] }] : [];
});
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item =>
    item.isDirectory() ? walk(resolve(directory, item.name)) : [resolve(directory, item.name)]);
const artifacts = ["CONFIG.pkl", "package.json", "native-oracle.mjs", "verify-dispatch.mjs", "run-evidence.mjs", "write-report.mjs", "tsconfig.json", "tsconfig.build.json"]
    .concat(["verify-types.mjs", "type-control-results.json", "verify-work.mjs", "work-comparison.json"])
    .map(path => resolve(root, path)).filter(existsSync).concat(walk(resolve(root, "src")),
        existsSync(resolve(root, "dist")) ? walk(resolve(root, "dist")) : [],
        existsSync(resolve(root, "type-controls")) ? walk(resolve(root, "type-controls")) : [],
        existsSync(resolve(root, "attempts/eager-fold")) ? walk(resolve(root, "attempts/eager-fold")) : [])
    .map(path => ({ path, sha256: fileHash(path) }));
const resultFiles = readdirSync(out).sort().map(name => ({ path: resolve(out, name), sha256: fileHash(resolve(out, name)) }));
const report = {
    schemaVersion: 1, title: "Case56: source-admitted live Set dispatch transition correspondence",
    recordedAt: new Date().toISOString(), fixture: "cases/56-dispatch-source",
    status: results && results.failures === 0 && results.calls === results.equalCalls && admission?.accepted && getStatus("runtime-and-admission") === 0
        ? "Bounded source admission and decoded/interpreted/emitted/native correspondence passed"
        : "Experiment incomplete or rejected; retained failures determine the boundary",
    result: results ? { cases: results.cases, namedCases: results.namedCases, generatedCases: results.generatedCases,
        nativeEqualCases: results.equalCases, frozen47EqualCases: results.baselineEqualCases,
        frozen47OracleEqualCases: results.baselineOracleEqualCases,
        frozen47TransitionCountEqualCases: results.baselineTransitionCountEqualCases,
        calls: results.calls, equalCalls: results.equalCalls, failedCallRecords,
        failures: results.failures, resourceLimitedCases: results.resourceLimitedCases,
        maxTransitions: results.maxTransitions, maxInterpreterSteps: results.maxInterpreterSteps,
        sourceAdmitted: admission.accepted, admittedFunctions: admission.functions.length,
        sourceFiles: admission.sourceHashes.length, schemaLinks: schemaLinkCount } : null,
    fatal,
    typeControls,
    workControls,
    officialCommands: status.commands, runtimeIdentity: status.runtimeIdentity,
    productionLint: { accepted: getStatus("lint") === 0, exit: getStatus("lint"),
        findings: lint.match(/(\d+) finding\(s\)/)?.[1] ? Number(lint.match(/(\d+) finding\(s\)/)[1]) : null,
        selectedSourceFindings: lintDiagnostics.filter(item => item.file.startsWith("src/")).length,
        preservedAttemptFindings: lintDiagnostics.filter(item => item.file.startsWith("attempts/")).length,
        diagnostics: lintDiagnostics,
        scopeAtExecution: "Official lint ran after the eager predecessor was retained, before type-control projects were generated. Its full-tree result includes selected src and the preserved attempt; later controls are separately checked, not included in this captured lint run.",
        interpretation: "Official lint outcome is recorded independently; research ADT source admission does not imply current production-linter acceptance." },
    representation: { source: "src/dispatch/dispatch.ts", types: "src/dispatch/dispatch.types.ts",
        runtimeShape: "begin(scenario) returns [slots, stack, used, trace]; step(scenario,state) returns [done,state] or [step,state]. Scenario is [initial-listeners,rules,event].",
        state: "Immutable tagged lists represent insertion-ordered listener slots with tombstones, explicit nested-dispatch continuation frames, used rule IDs and trace entries.",
        callbacks: "Finite closed listener IDs select once-only declarative scripts. No native listener function or executable callback is carried in model data." },
    inputDiscipline: results?.inputDiscipline ?? null,
    observation: results?.observation ?? "Exact ordered trace, final active-listener insertion order and sorted used-rule IDs.",
    nativeOracle: { path: resolve(root, "native-oracle.mjs"), sha256: fileHash(resolve(root, "native-oracle.mjs")),
        unchangedFrom: resolve(root, "../47-live-dispatch-transition/native-oracle.mjs"),
        implementation: "Independent JavaScript real Set of stable function objects, live native for-of traversal, native add/delete, and direct synchronous recursive dispatch; imports no model implementation." },
    frozenBaseline: results?.preservedBaseline ?? null,
    namedEvidence: evidence.slice(0, 15),
    checker: results?.checker ?? null, runtimeBridge: results?.runtimeBridge ?? null,
    resourcePolicy: admission?.resourcePolicy ?? null,
    limits: results?.limits ?? ["No successful complete run is claimed."],
    retainedEvidence: { callFormat: "admission-calls.jsonl: one complete record per begin/step invocation; schema-links.json deduplicates schemas and source-hash sets by SHA256 without discarding per-call linkage.", artifacts, resultFiles },
    reportWriter: { currentSha256: fileHash(fileURLToPath(import.meta.url)),
        gateTimeSnapshotSha256: status.harnessFiles.find(item => item.path === "write-report.mjs")?.sha256 ?? null,
        provenance: "The report writer is executed after runtime evidence and subsequent type/work controls. It is outside the executed runtime harness. The native oracle, runtime verifier, gate runner, selected TypeScript and frozen checker hashes are verified against their gate-time snapshots." },
    validation,
};
const target = resolve(experiments, "dispatch-source-report.json");
writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: target, sha256: fileHash(target), result: report.result, productionLint: report.productionLint, status: report.status }));
