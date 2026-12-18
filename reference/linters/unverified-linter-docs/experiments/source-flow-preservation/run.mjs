import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSourceFlow, verifyFlowCertificate } from "../source-flow-preservation.mjs";
import { runDomainTests } from "./domain-tests.mjs";
import { observeCounterexamples } from "./observe.mjs";

const here = dirname(fileURLToPath(import.meta.url)), root = dirname(here);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const digest = value => hash(JSON.stringify(value));
const read = file => JSON.parse(readFileSync(join(root, file), "utf8"));
const artifact = file => ({ file: relative(root, file), sha256: hash(readFileSync(file)) });
const retain = (file, value, compact = false) => {
    const absolute = join(here, file); mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, `${JSON.stringify(value, null, compact ? undefined : 2)}\n`); return artifact(absolute);
};
const requireArtifact = (base, record) => {
    const absolute = join(base, record.file); assert.equal(hash(readFileSync(absolute)), record.sha256, `Retained artifact changed: ${absolute}`);
    return artifact(absolute);
};
const kernels = ["source-flow-preservation.mjs", "source-flow-preservation/domain.mjs", "source-flow-preservation/domain-tests.mjs", "source-flow-preservation/observe.mjs", "source-flow-preservation/run.mjs", "source-lowering-analysis.mjs", "pure-state-source.mjs", "pure-number-wire.mjs", "pure-ts-checker.mjs"];
const before = kernels.map(file => artifact(join(root, file)));
const projects = new Map(), records = [], certificates = new Map(), controls = [];
const E = "established-for-supplied-views", R = "refuted-by-concrete-source-transfer", U = "unknown";
const suites = [
    { number: 60, directory: "cases/60-source-typing-obligations", report: "source-typing-obligations-report.json", expected: [R, R, E, E, E, R, E, R] },
    { number: 61, directory: "cases/61-flow-preservation-controls", report: "flow-preservation-controls-report.json", expected: [R, R, E, U, E, E, U, U] },
];

function fixtureEvidence(suite, fixture, observed) {
    const base = join(root, suite.directory), project = join(base, "fixtures", fixture.name);
    for (const command of ["check", "build"]) assert.equal(fixture.gates.find(item => item.command === command)?.exitCode, 0);
    const sourceAndConfig = [...fixture.sourceHashes, ...fixture.renderedCompilerInputs].map(item => requireArtifact(project, item));
    const emitted = fixture.emittedFiles.map(item => requireArtifact(project, item));
    const logs = fixture.gates.flatMap(item => [requireArtifact(base, item.stdout), requireArtifact(base, item.stderr)]);
    const observations = Object.values(observed.artifacts).map(item => requireArtifact(root, item));
    return { project: relative(root, project), directory: project, sourceAndConfig, emitted, logs, observations,
        expectedIRSha256: observed.irSha256, gates: fixture.gates.map(({ command, exitCode, signal }) => ({ command, exitCode, signal })),
        retainedReport: artifact(join(root, suite.report)), retainedGates: artifact(join(base, "gates.json")),
        retainedObservations: artifact(join(base, "results/observations.json")),
        gateScope: "Previously executed official check/build/lint gates are hash-joined; this analysis does not rerun or replace them." };
}

async function analyze(id, project, entry, expected, evidence) {
    const certificate = analyzeSourceFlow(project, { entry });
    const verified = verifyFlowCertificate(certificate), p = certificate.payload;
    assert.equal(p.status, expected, `${id} outcome`);
    assert.equal(p.identities.irSha256, evidence.expectedIRSha256, `${id} retained IR join`);
    const certificateFile = retain(`certificates/${id}.json`, certificate, true);
    assert.deepEqual(verifyFlowCertificate(read(certificateFile.file)), verified, "Retained certificate replay differs");
    const verifierFile = retain(`verified/${id}.json`, verified, true);
    let observation = null;
    if (p.counterexamples.length) {
        observation = await observeCounterexamples(project, certificate, {
            artifacts: evidence.emitted.map(item => ({ file: join(root, item.file), sha256: item.sha256 })), gates: evidence.gates,
        });
        assert.equal(observation.status, "observed", `${id} actual compiled counterexample observation`);
    }
    const observationFile = observation ? retain(`native/${id}.json`, observation) : null;
    const record = { id, project: relative(root, project), entry: p.entry, expected, status: p.status, certificate: certificateFile,
        certificateSha256: certificate.certificateSha256, verified: verifierFile, verifierStatus: verified.status,
        completeInputCover: verified.completeInputCover, coverStatus: p.cover.status, coverCases: p.cover.cases.length,
        analyzedCases: p.cases.length, proofNodes: p.cases.reduce((sum, item) => sum + item.proof.steps.length, 0),
        counterexamples: p.counterexamples.length, counterexampleObservation: observationFile,
        reasons: p.reasons, summaryStatuses: p.cases.map(item => item.summary.status),
        suppliedViewScope: p.cases.map(item => item.summary.suppliedViewScope),
        modularComposition: p.cases.map(item => item.summary.modularComposition),
        allCasesNoPublicWrites: p.cases.length > 0 && p.cases.every(item => item.summary.noPublicWrites),
        allCasesNoExternalCalls: p.cases.length > 0 && p.cases.every(item => item.summary.noExternalCalls),
        sourceAndIR: p.identities, evidenceProject: evidence.project };
    records.push(record); certificates.set(id, certificate); projects.set(evidence.project, evidence);
    process.stdout.write(`${id}: ${p.status}; ${p.cases.length} cases; ${p.counterexamples.length} concrete counterexamples\n`);
}

for (const suite of suites) {
    const gates = read(`${suite.directory}/gates.json`), observations = read(`${suite.directory}/results/observations.json`);
    assert.equal(gates.fixtures.length, 8);
    for (const [index, fixture] of gates.fixtures.entries()) {
        const observed = observations.fixtures.find(item => item.name === fixture.name); assert.ok(observed);
        const evidence = fixtureEvidence(suite, fixture, observed);
        await analyze(`${suite.number}-${fixture.name}`, evidence.directory, { file: "src/probe/probe.ts", exportName: suite.number === 61 && index === 3 ? "make" : "probe" }, suite.expected[index], evidence);
    }
}

const progressReport = read("progress-state-report.json"), progressBase = join(root, "cases/59-progress-state");
const progressDirectory = join(progressBase, "migration");
const progressHashes = Object.entries(progressReport.hashes).filter(([file]) => file.startsWith("migration/"))
    .map(([file, sha256]) => requireArtifact(progressBase, { file, sha256 }));
const progressCommands = progressReport.commands.filter(item => item.directory === "cases/59-progress-state/migration");
for (const command of ["check", "build"]) assert.equal(progressCommands.find(item => item.command === command)?.exitCode, 0);
const progressEvidence = {
    project: "cases/59-progress-state/migration", directory: progressDirectory,
    sourceAndConfig: progressHashes.filter(item => !item.file.includes("/dist/")), emitted: progressHashes.filter(item => item.file.includes("/dist/")),
    gates: progressCommands.map(({ command, exitCode, signal }) => ({ command, exitCode, signal })),
    expectedIRSha256: progressReport.migration.admission.irSha256,
    retainedReport: artifact(join(root, "progress-state-report.json")),
    gateScope: "Official source migration check/build/lint, admission, IR, and logs are retained in the frozen progress-state report; no rerun.",
};
const actualEntries = [{ code: 0 }, { code: 1 }, { code: 2 }, { file: "src/oracle/oracle.ts", exportName: "progressReporterFor" }, { code: 4 },
    { file: "src/oracle/oracle.ts", exportName: "progressSend" }, { file: "src/oracle/oracle.ts", exportName: "transferCompleteFor" }, { code: 7 }];
for (let code = 0; code < actualEntries.length; code++) await analyze(`59-code${code}`, progressDirectory, actualEntries[code], code < 3 ? E : U, progressEvidence);

const check = (name, body) => { body(); controls.push({ name, status: "passed" }); };
check("all three internal source59 helpers establish only their supplied closed entries", () => {
    for (const id of ["59-code0", "59-code1", "59-code2"]) {
        const p = certificates.get(id).payload; assert.equal(p.entry.kind, "selected-internal-owned-code");
        assert.ok(p.cases.every(item => item.summary.noPublicWrites && item.summary.noExternalCalls && item.summary.escapedClosures.length === 0));
    }
});
check("source59 exports and captured bodies are all represented with unknown obligations", () => {
    for (const code of [3, 4, 5, 6, 7]) assert.equal(certificates.get(`59-code${code}`).payload.status, U);
    for (const code of [3, 5, 6]) assert.equal(certificates.get(`59-code${code}`).payload.entry.kind, "exported-owned-code");
});
check("public alias partition coverage includes separately named shared arguments", () => assert.equal(certificates.get("61-01-public-alias").payload.cover.cases.length, 3));
check("whole-product repair preserves supplied input views after transient mismatch", () => assert.equal(certificates.get("61-03-branch-repair").payload.status, E));
check("public writes do not prove unseen caller refinement preservation", () => {
    const p = certificates.get("61-03-branch-repair").payload;
    assert.ok(p.cases.some(item => !item.summary.noPublicWrites));
    assert.ok(p.cases.every(item => item.summary.modularComposition.includes("unknown")));
});
check("actual owned return flow remains present under contextual void", () => assert.equal(certificates.get("60-07-contextual-void").payload.status, E));
check("compound old value and callee target remain ordered before later mutation", () => {
    for (const id of ["61-05-compound-order", "61-06-callee-order"]) assert.equal(certificates.get(id).payload.status, E);
});
check("source string concatenation is modeled without claiming frozen interpreter correspondence", () => {
    assert.equal(certificates.get("60-03-string-plus").payload.status, E);
    assert.equal(certificates.get("60-08-numeric-heap-flow").payload.status, R);
});
check("persistent captures, opaque callbacks and unresolved generic entry stay unknown", () => {
    for (const id of ["61-04-captured-storage", "61-07-callback-reentry", "61-08-actual-generic"]) assert.equal(certificates.get(id).payload.status, U);
});
const resourceCertificate = analyzeSourceFlow(progressDirectory, { entry: { code: 0 }, maxProofNodes: 0 });
const resourceVerified = verifyFlowCertificate(resourceCertificate);
check("analysis resource exhaustion is unknown, not rejection of an application state", () => {
    assert.equal(resourceCertificate.payload.status, U); assert.equal(resourceVerified.completeInputCover, false);
    assert.ok(resourceCertificate.payload.reasons.some(item => item.reason === "analysis-resource-limit"));
});
const resourceControl = { certificate: retain("resource-certificate.json", resourceCertificate, true), verified: retain("resource-verified.json", resourceVerified) };

const tamperControls = [];
function tamper(name, id, changes) {
    const baseline = read(records.find(item => item.id === id).certificate.file), modified = structuredClone(baseline);
    for (const change of changes) {
        let target = modified;
        for (const key of change.path.slice(0, -1)) target = target[key];
        const key = change.path.at(-1);
        if (change.action === "delete") Array.isArray(target) ? target.splice(key, 1) : delete target[key];
        else target[key] = change.value;
    }
    modified.certificateSha256 = digest(modified.payload);
    let failure;
    try { verifyFlowCertificate(modified); } catch (error) { failure = { name: error.name, code: error.code ?? null, message: error.message.slice(0, 1500) }; }
    assert.ok(failure, `Tamper accepted: ${name}`);
    tamperControls.push({ name, baseline: records.find(item => item.id === id).certificate, changes, mutatedCertificateSha256: modified.certificateSha256, rejected: true, failure });
}
tamper("changed source/IR identity", "59-code0", [{ path: ["payload", "identities", "irSha256"], value: "0".repeat(64) }]);
tamper("omitted compatible input alias case", "61-01-public-alias", [{ path: ["payload", "cover", "cases", 1], action: "delete" }]);
tamper("changed initial heap allocation counter", "59-code0", [{ path: ["payload", "cases", 0, "proof", "states", 0, "nextAllocation"], value: 100 }]);
tamper("changed source node in local rule premise", "59-code0", [{ path: ["payload", "cases", 0, "proof", "steps", 1, "request", "node"], value: -1 }]);
tamper("omitted required child derivation", "59-code0", [{ path: ["payload", "cases", 0, "proof", "steps", 0, "children", 0], action: "delete" }]);
const branchProof = certificates.get("59-code0").payload.cases[0].proof;
const branchStep = branchProof.steps.findIndex(step => step.outputs.length > 1); assert.ok(branchStep >= 0);
tamper("discarded possible branch outcome", "59-code0", [{ path: ["payload", "cases", 0, "proof", "steps", branchStep, "outputs", 0], action: "delete" }]);
tamper("forged public write summary", "61-03-branch-repair", [{ path: ["payload", "cases", 0, "summary", "noPublicWrites"], value: true }]);
tamper("forged established verdict for unknown callback", "61-07-callback-reentry", [{ path: ["payload", "status"], value: E }]);
tamper("erased required generic/capability reason", "61-08-actual-generic", [{ path: ["payload", "reasons"], value: [] }]);
tamper("changed concrete counterexample scalar domain", "60-01-direct-alias", [{ path: ["payload", "counterexamples", 0, "concreteInput", "heap", 0, "items", 0, "domain"], value: { kind: "number" } }]);
tamper("forged exported label for internal helper", "59-code0", [{ path: ["payload", "entry", "kind"], value: "exported-owned-code" }]);
const domainTests = runDomainTests(), domainFile = retain("domain-results.json", domainTests);
const after = kernels.map(file => artifact(join(root, file))); assert.deepEqual(after, before);
const report = {
    schema: "source-flow-preservation-evidence/1", status: "frozen-for-independent-review",
    producer: before.find(item => item.file === "source-flow-preservation.mjs"), harness: before.find(item => item.file === "source-flow-preservation/run.mjs"),
    dependencies: before, dependenciesUnchanged: true, runtime: { node: process.version },
    command: "nix develop path:. --command node source-flow-preservation/run.mjs", projects: [...projects.values()], entries: records,
    counts: { projects: projects.size, entries: records.length,
        established: records.filter(item => item.status === E).length, refuted: records.filter(item => item.status === R).length, unknown: records.filter(item => item.status === U).length,
        analyzedInputCases: records.reduce((sum, item) => sum + item.analyzedCases, 0), proofNodes: records.reduce((sum, item) => sum + item.proofNodes, 0),
        concreteCounterexamples: records.reduce((sum, item) => sum + item.counterexamples, 0), verifiedCertificates: records.length,
        officialCheckBuildProjects: projects.size, officialLintPassingProjects: [...projects.values()].filter(item => item.gates.find(gate => gate.command === "lint")?.exitCode === 0).length,
        domainTests: domainTests.tests.length, sourceSchemaDomainJoins: domainTests.certificateJoins.length, semanticControls: controls.length, tamperControls: tamperControls.length },
    controls, tamperControls, domainTests: domainFile, resourceControl,
    withdrawnReview: artifact(join(here, "withdrawn-review.json")),
    contract: "Supplied-entry-view preservation over the complete represented plain finite tuple/scalar input domain and compatible aliases, conditional on the disclosed source/type/cover/transfer-rule premises. Concrete witnesses refute supplied contracts; finite samples do not establish positives.",
    method: ["Read actual heap values, retaining whole-product alternatives and alias identities; never use read-site TypeScript annotation as a value invariant.",
        "Local verifier checks every source-linked premise, requested subderivation, resulting state and conclusion, plus complete input cover; producer and verifier share the explicitly trusted transfer-rule kernel.",
        "Public input writes retain a separate unknown modular-composition obligation for unseen narrower caller aliases. Fresh private cells and read-only inputs are reported separately.",
        "Constant/symbolic primitive Number semantics preserve source order, NaN and signed zero; no algebraic reassociation or reflexivity shortcut is assumed.",
        "Native compiled executions validate only the six concrete counterexample witnesses and identity graphs. Existing broader native controls and official gates remain separate linked evidence."],
    limits: ["No general TypeScript soundness theorem, emitted pure target or runtime guard wrapper.",
        "Plain entry tuple graphs exclude arbitrary getters/proxies; aliases to module/captured lifetime storage need a joint lifecycle proof and otherwise remain unknown.",
        "Recursive input covers, call cycles, unresolved generic or callable input domains, external/reentrant calls and escaped closure lifecycle remain unknown. Finite recursive result unfolding can succeed; cyclic repeated location/type obligations remain unknown.",
        "Source59 positives are three selected internal helpers; its exported factories/callbacks and nested captured bodies are explicitly represented as unresolved, not certified as a whole.",
        "New string-concatenation/truthiness source transfer rules do not assert correspondence to the frozen Number/Boolean-only migration evaluator.",
        "Analysis resource exhaustion returns unknown; a produced result is not proof of unlimited resource closure.",
        "Official compiler configuration and the frozen source metadata compiler configuration retain separate identities; matching runtime/package is not evidence that these configurations are identical."],
};
retain("results.json", report);
process.stdout.write(`${JSON.stringify(report.counts)}\n`);
