import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSourceLowering, replaySourceLoweringAnalysis, IR_PRODUCTIONS } from "../source-lowering-analysis.mjs";

// This harness queries/replays metadata and joins retained official gate evidence.
// It does not emit or execute a target, rerun old suites, or certify preservation.
const folder = dirname(fileURLToPath(import.meta.url));
const root = dirname(folder);
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = file => hash(readFileSync(file));
const identity = file => ({ file: relative(root, file), sha256: fileHash(file) });
const read = file => JSON.parse(readFileSync(file, "utf8"));
const write = (file, value) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 2) + "\n"); return identity(file); };
const frozenFiles = ["pure-state-source.mjs", "pure-state-source-results.json", "pure-number-wire.mjs", "pure-adt-number.mjs", "pure-adt-checker.mjs", "pure-ts-checker.mjs"];
const dependenciesBefore = frozenFiles.map(file => identity(join(root, file)));
const producer = identity(fileURLToPath(import.meta.url));
const analyzer = identity(join(root, "source-lowering-analysis.mjs"));
const gate60Path = join(root, "cases/60-source-typing-obligations/gates.json");
const observation60Path = join(root, "cases/60-source-typing-obligations/results/observations.json");
const progressPath = join(root, "progress-state-report.json");
const sourceReports = [progressPath, gate60Path, observation60Path, join(root, "source-typing-obligations-report.json")].map(identity);
const gates60 = read(gate60Path), observations60 = read(observation60Path), progress = read(progressPath);
assert.equal(observations60.gates.sha256, fileHash(gate60Path));
const records = [], certificates = new Map();

function verifiedFiles(directory, items) {
    return items.map(item => { const path = resolve(directory, item.file); assert.equal(fileHash(path), item.sha256, `Retained file changed: ${path}`); return identity(path); });
}
function sameFiles(left, right) {
    const sort = values => [...values].sort((a, b) => a.file.localeCompare(b.file));
    assert.deepEqual(sort(left), sort(right));
}
function observeTypes(certificate, artifact) {
    assert.equal(fileHash(join(root, artifact.file)), artifact.sha256);
    const retained = read(join(root, artifact.file));
    const p = certificate.payload;
    assert.equal(retained.compiler.sha256, p.identities.compiler.sha256);
    assert.equal(fileHash(join(root, retained.config.file)), retained.config.sha256);
    const candidates = [
        ...p.nodes.filter(item => item.type !== null).map(item => ({ source: item.source, type: item.type, relation: "expression", node: item.id })),
        ...p.declarations.map(item => ({ source: item.source, type: item.declaredType, relation: "declaration", node: item.node })),
        ...p.functions.map(item => ({ source: item.source, type: item.implementationType, relation: "implementation-arrow", code: item.code })),
        ...p.storageViews.map(item => ({ source: item.source, type: item.slotType, relation: "tuple-slot-view", node: item.node }))
    ];
    const comparisons = [], unrepresented = [];
    for (const [index, observed] of retained.observations.entries()) {
        const matching = candidates.filter(item => item.source.file === observed.file && item.source.start === observed.offset && item.source.syntaxKind === observed.kind && item.source.textSha256 === hash(observed.text));
        if (matching.length) {
            const views = matching.map(item => ({ relation: item.relation, node: item.node ?? null, code: item.code ?? null, type: item.type, display: p.typeGraph[item.type].display }));
            for (const item of views) assert.equal(item.display, observed.type, `Rendered-config type observation differs at ${observed.file}:${observed.offset}`);
            comparisons.push({ observation: index, source: matching[0].source, renderedConfigDisplay: observed.type, views, sameDisplay: true });
        } else if (observed.kind === "ReturnStatement" && observed.expressionType !== undefined) {
            const matches = p.nodes.filter(item => item.kind === "return" && item.source.file === observed.file && item.source.start === observed.offset && item.source.textSha256 === hash(observed.text));
            assert.equal(matches.length, 1);
            const site = p.functions.flatMap(item => item.returnSites).find(item => item.node === matches[0].id);
            assert.ok(site && site.valueType !== null);
            assert.equal(p.typeGraph[site.valueType].display, observed.expressionType);
            comparisons.push({ observation: index, source: matches[0].source, renderedConfigDisplay: observed.expressionType, views: [{ relation: "return-expression", node: site.valueNode, type: site.valueType, display: p.typeGraph[site.valueType].display }], sameDisplay: true });
        } else unrepresented.push({ observation: index, kind: observed.kind, file: observed.file, offset: observed.offset, reason: "No direct expression/declaration view is represented for this AST role" });
    }
    return { artifact, compilerSha256: retained.compiler.sha256, config: retained.config, comparisons, unrepresented,
        scope: "Diagnostic display comparison at identical source spans against retained queries using rendered official tsconfig. Display equality is not type equivalence, generic substitution, or value preservation; structured graph IDs remain authoritative metadata." };
}
function addProject(name, directory, evidence, observedTypes = null) {
    const certificate = analyzeSourceLowering(directory);
    const p = certificate.payload;
    sameFiles(p.identities.sourceHashes, evidence.sourceHashes);
    sameFiles(p.identities.configurationHashes, evidence.configurationHashes);
    if (evidence.baseIRSha256) assert.equal(p.identities.baseIRSha256, evidence.baseIRSha256);
    assert.equal(p.joins.exact, p.joins.total);
    assert.equal(p.status, "prerequisite-metadata-only");
    assert.equal(p.obligations.find(item => item.topic === "allocation/alias/whole-product invariant").status, "unknown");
    assert.equal(p.obligations.find(item => item.topic === "target generation and source equivalence").status, "not-implemented");
    assert.ok(p.numericObligations.every(item => item.executionPrecondition.status === "unknown"));
    assert.ok(p.storageViews.every(item => item.allocationIdentity.status === "unknown" && item.invariantRegion.status === "unknown"));
    assert.ok(p.functions.every(item => item.argumentCaptureSeparation.status === "unknown"));
    const replay = replaySourceLoweringAnalysis(certificate);
    const artifact = write(join(folder, "certificates", `${name}.json`), certificate);
    const typeComparison = observedTypes ? observeTypes(certificate, observedTypes) : null;
    const record = { name, directory: relative(root, directory), status: p.status, certificate: artifact, certificateSha256: certificate.certificateSha256,
        baseIRSha256: p.identities.baseIRSha256, metrics: { irNodes: p.joins.total, exactJoins: p.joins.exact, functions: p.functions.length,
            typeNodes: p.typeGraph.length, signatures: p.signatureGraph.length, genericBinders: p.genericBinders.length, calls: p.calls.length,
            lexicalCaptureRelations: p.functions.reduce((n, item) => n + item.lexicalLocalCaptures.length, 0), numericSites: p.numericObligations.length,
            storageViews: p.storageViews.length }, replay, officialEvidence: evidence, renderedConfigTypeComparisons: typeComparison };
    records.push(record); certificates.set(name, certificate);
    process.stdout.write(`${name}: ${p.joins.exact}/${p.joins.total} exact joins; replay passed\n`);
}

const progressRoot = join(root, "cases/59-progress-state");
const migrationDirectory = join(progressRoot, "migration");
const migrationAdmission = progress.migration.admission;
const progressFiles = Object.entries(progress.hashes).filter(([file]) => file.startsWith("migration/")).map(([file, sha256]) => ({ file, sha256 }));
const migrationEvidence = {
    retainedReport: identity(progressPath), commands: progress.commands.filter(item => item.directory === "cases/59-progress-state/migration").map(item => ({ command: item.command, exitCode: item.exitCode, signal: item.signal, stdoutSha256: hash(item.stdout), stderrSha256: hash(item.stderr) })),
    sourceHashes: migrationAdmission.sourceHashes, configurationHashes: migrationAdmission.configHashes,
    baseIRSha256: migrationAdmission.irSha256, retainedFiles: verifiedFiles(progressRoot, progressFiles),
    scope: "Prior official check/build/lint from the retained report; no old suite rerun or new runtime equivalence claim" };
assert.equal(migrationEvidence.commands.find(item => item.command === "check").exitCode, 0);
assert.equal(migrationEvidence.commands.find(item => item.command === "build").exitCode, 0);
addProject("59-progress-migration", migrationDirectory, migrationEvidence);

for (const fixture of gates60.fixtures) {
    const directory = join(root, "cases/60-source-typing-obligations/fixtures", fixture.name);
    const retained = observations60.fixtures.find(item => item.name === fixture.name); assert.ok(retained);
    const admission = read(join(root, retained.artifacts.admission.file));
    assert.equal(fileHash(join(root, retained.artifacts.admission.file)), retained.artifacts.admission.sha256);
    const retainedArtifacts = verifiedFiles(root, Object.values(retained.artifacts));
    const files = verifiedFiles(directory, [...fixture.sourceHashes, ...fixture.renderedCompilerInputs, ...fixture.emittedFiles]);
    const logs = verifiedFiles(dirname(gate60Path), fixture.gates.flatMap(item => [item.stdout, item.stderr]));
    const evidence = { retainedGates: identity(gate60Path), retainedObservations: identity(observation60Path), commands: fixture.gates.map(({ command, exitCode, signal }) => ({ command, exitCode, signal })),
        sourceHashes: admission.sourceHashes, configurationHashes: admission.configHashes, baseIRSha256: retained.irSha256,
        retainedFiles: files, logs, retainedArtifacts, observedScenarios: retained.scenarios,
        scope: "Retained official gates and emitted/native/migration observations are source-hash joined; metadata analysis neither reruns nor repairs the source interpreter" };
    assert.equal(evidence.commands.find(item => item.command === "check").exitCode, 0);
    assert.equal(evidence.commands.find(item => item.command === "build").exitCode, 0);
    addProject(`60-${fixture.name}`, directory, evidence, retained.artifacts.types);
}

const coverageDirectory = join(folder, "projects/coverage");
const coverageGatePath = join(coverageDirectory, "gates.json");
const coverageGates = read(coverageGatePath);
const coverageEvidence = {
    retainedGates: identity(coverageGatePath), commands: coverageGates.commands,
    sourceHashes: coverageGates.sourceHashes,
    configurationHashes: coverageGates.configurationHashes,
    retainedFiles: verifiedFiles(coverageDirectory, [...coverageGates.sourceHashes, ...coverageGates.configurationHashes, ...coverageGates.emittedFiles]),
    logs: verifiedFiles(coverageDirectory, coverageGates.commands.flatMap(item => [item.stdout, item.stderr])),
    retainedArtifacts: verifiedFiles(coverageDirectory, [coverageGates.migrationArtifacts.admission, coverageGates.migrationArtifacts.ir]),
    baseIRSha256: coverageGates.migrationArtifacts.irSha256,
    scope: "One new source fixture for missing IR productions and ambiguous-origin joins; official gates retained separately from metadata coverage" };
assert.equal(coverageEvidence.commands.find(item => item.command === "check").exitCode, 0);
assert.equal(coverageEvidence.commands.find(item => item.command === "build").exitCode, 0);
addProject("coverage", coverageDirectory, coverageEvidence);

const coverage = Object.fromEntries(IR_PRODUCTIONS.map(kind => [kind, records.flatMap(record => certificates.get(record.name).payload.joins.coverage[kind].map(node => ({ project: record.name, node })))]));
assert.ok(Object.values(coverage).every(items => items.length > 0), "Every admitted IR production must be joined in real source");
const controls = [];
const assertControl = (name, check, detail) => { check(); controls.push({ name, passed: true, ...detail }); };
const number = certificates.get("60-08-numeric-heap-flow").payload;
const arithmetic = number.numericObligations.find(item => item.operation === "+");
const observationFor = name => {
    const artifact = observations60.fixtures.find(item => item.name === name).artifacts.observations;
    assert.equal(fileHash(join(root, artifact.file)), artifact.sha256);
    return { artifact, observation: read(join(root, artifact.file)) };
};
const numberObservation = observationFor("08-numeric-heap-flow");
assertControl("Number types are static facts, not execution certificates", () => {
    assert.equal(arithmetic.staticPrecondition, "satisfied-by-source-types-only");
    assert.equal(arithmetic.executionPrecondition.status, "unknown");
    assert.ok(arithmetic.operands.every(item => item.staticPrimitiveNumber));
    assert.deepEqual(numberObservation.observation.scenarios[0].native.valueWire, ["text", "x1"]);
    assert.equal(numberObservation.observation.scenarios[0].migration.code, "NUMERIC_DOMAIN");
    assert.equal(records.find(item => item.name === "60-08-numeric-heap-flow").officialEvidence.commands.find(item => item.command === "lint").exitCode, 0);
    const assignments = certificates.get("59-progress-migration").payload.numericObligations.filter(item => item.operation.endsWith("=") && ["+=", "-=", "*=", "/="].includes(item.operation));
    assert.ok(assignments.length > 0);
    assert.ok(assignments.every(item => item.targetSyntax.startsWith("Compound assignment syntax is excluded") && item.executionPrecondition.status === "unknown"));
}, { project: "60-08-numeric-heap-flow", node: arithmetic.node, retainedObservation: numberObservation.artifact, nativeObservation: "x1", migrationObservation: "NUMERIC_DOMAIN", officialLint: 0 });
const voidProject = certificates.get("60-07-contextual-void").payload;
const voidFunction = voidProject.functions.find(item => voidProject.typeGraph[voidProject.signatureGraph[item.implementationSignature].result].name === "number"
    && item.contextualType !== null && voidProject.typeGraph[item.contextualType].callSignatures?.some(id => voidProject.typeGraph[voidProject.signatureGraph[id].result].name === "void"));
assertControl("Contextual void remains separate from implementation return", () => {
    assert.ok(voidFunction);
    assert.ok(voidFunction.returnSites.some(site => voidProject.typeGraph[site.valueType]?.kind === "number-literal" && voidProject.typeGraph[site.valueType].atom === "7"));
    assert.ok(voidProject.calls.some(item => voidProject.typeGraph[item.staticResultType].name === "void"));
    assert.deepEqual(observationFor("07-contextual-void").observation.scenarios[0].native.valueWire, ["boolean", false]);
}, { project: "60-07-contextual-void", code: voidFunction?.code, nativeObservation: false });
assertControl("String plus does not acquire a Number premise", () => {
    assert.ok(certificates.get("60-03-string-plus").payload.numericObligations.some(item => item.staticPrecondition === "not-established-as-primitive-Number"));
}, { project: "60-03-string-plus" });
const gap = certificates.get("coverage").payload;
const collisionGroups = Object.values(Object.groupBy(gap.nodes, item => `${item.source.file}:${item.source.start}:${item.source.syntaxKind}`)).filter(items => new Set(items.map(item => item.source.end)).size > 1);
assertControl("Parent-child zipper resolves same-start AST collisions", () => assert.ok(collisionGroups.length > 0), { project: "coverage", groups: collisionGroups.map(items => items.map(item => ({ node: item.id, start: item.source.start, end: item.source.end, kind: item.source.syntaxKind }))) });
assertControl("Synthetic return roles are explicit", () => {
    assert.ok(gap.nodes.some(item => item.role === "concise-arrow-return"));
    assert.ok(gap.nodes.some(item => item.role === "bare-return-undefined" && item.syntheticValue?.name === "undefined" && item.type === null));
}, { project: "coverage" });
const genericNames = Object.groupBy(gap.genericBinders, item => item.name);
assertControl("Same-spelled generic binders retain distinct declaration identities", () => {
    assert.ok(Object.values(genericNames).some(items => items.length > 1 && new Set(items.map(item => item.id)).size === items.length));
}, { project: "coverage", binders: gap.genericBinders });
assertControl("Explicit substitution and inferred unknown remain separate", () => {
    assert.ok(gap.calls.some(item => item.substitutions.status === "explicit-source-substitution" && item.substitutions.mapping.length > 0));
    assert.ok([...certificates.values()].some(certificate => certificate.payload.calls.some(item => item.sourceGenericBinders.length > 0 && item.substitutions.status === "unknown")));
}, { explicit: gap.calls.filter(item => item.substitutions.status === "explicit-source-substitution").map(item => ({ node: item.node, substitutions: item.substitutions })) });
assertControl("Required lexical capture is not an alias/value target solution", () => {
    assert.ok(gap.functions.some(item => item.lexicalLocalCaptures.length > 0));
    assert.ok(gap.functions.every(item => item.lexicalLocalCaptures.every(capture => capture.valueTargets.status === "unknown")));
}, { project: "coverage", codeCaptures: gap.functions.filter(item => item.lexicalLocalCaptures.length > 0).map(item => ({ code: item.code, bindings: item.lexicalLocalCaptures.map(capture => capture.binding) })) });

const tamperControls = [];
function tamper(name, baseName, mutate, expectedCode, resign = true) {
    const base = certificates.get(baseName), changed = structuredClone(base);
    const change = mutate(changed);
    if (resign) changed.certificateSha256 = hash(JSON.stringify(changed.payload));
    let code = null;
    try { replaySourceLoweringAnalysis(changed); } catch (error) { code = error.code; }
    assert.equal(code, expectedCode, name);
    tamperControls.push({ name, baseProject: baseName, baseCertificateSha256: base.certificateSha256, change,
        resigned: resign, modifiedCertificateSha256: changed.certificateSha256, rejectedWith: code, passed: true });
}
tamper("Unresigned mutation fails digest", "60-04-broad-cell", item => { item.payload.status = "lowering-ready"; return { path: "payload.status", after: "lowering-ready" }; }, "CERTIFICATE_HASH", false);
tamper("Rehashed IR identity fails source replay", "60-04-broad-cell", item => { item.payload.identities.baseIRSha256 = "0".repeat(64); return { path: "payload.identities.baseIRSha256", after: "0".repeat(64) }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed source span fails structural replay", "60-04-broad-cell", item => { item.payload.nodes[0].source.end++; return { path: "payload.nodes[0].source.end", after: item.payload.nodes[0].source.end }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed source identity fails replay", "60-04-broad-cell", item => { item.payload.identities.sourceHashes[0].sha256 = "0".repeat(64); return { path: "payload.identities.sourceHashes[0].sha256", after: "0".repeat(64) }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed compiler identity fails replay", "60-04-broad-cell", item => { item.payload.identities.compiler.sha256 = "0".repeat(64); return { path: "payload.identities.compiler.sha256", after: "0".repeat(64) }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed static type graph fails replay", "60-04-broad-cell", item => { item.payload.typeGraph[0].display = "invented"; return { path: "payload.typeGraph[0].display", after: "invented" }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed numeric proof claim fails replay", "60-08-numeric-heap-flow", item => { item.payload.numericObligations[0].executionPrecondition.status = "proved"; return { path: "payload.numericObligations[0].executionPrecondition.status", after: "proved" }; }, "CERTIFICATE_REPLAY");
tamper("Rehashed capture deletion fails replay", "coverage", item => { const index = item.payload.functions.findIndex(fn => fn.lexicalLocalCaptures.length); assert.ok(index >= 0); item.payload.functions[index].lexicalLocalCaptures = []; return { path: `payload.functions[${index}].lexicalLocalCaptures`, after: [] }; }, "CERTIFICATE_REPLAY");
assertControl("Public certificate graph is deeply frozen", () => {
    const certificate = certificates.get("60-04-broad-cell");
    assert.throws(() => { certificate.payload.typeGraph[0].display = "changed"; }, TypeError);
    assert.equal(replaySourceLoweringAnalysis(certificate).status, "exact-replay");
}, { project: "60-04-broad-cell" });

const dependenciesAfter = frozenFiles.map(file => identity(join(root, file)));
assert.deepEqual(dependenciesAfter, dependenciesBefore);
assert.deepEqual(identity(fileURLToPath(import.meta.url)), producer);
assert.deepEqual(identity(join(root, "source-lowering-analysis.mjs")), analyzer);
assert.deepEqual(sourceReports.map(item => identity(join(root, item.file))), sourceReports);
const summary = {
    projects: records.length, sourceFiles: records.reduce((n, item) => n + certificates.get(item.name).payload.identities.sourceHashes.length, 0),
    irNodes: records.reduce((n, item) => n + item.metrics.irNodes, 0), exactJoins: records.reduce((n, item) => n + item.metrics.exactJoins, 0),
    coveredProductions: Object.values(coverage).filter(items => items.length).length, functions: records.reduce((n, item) => n + item.metrics.functions, 0),
    typeNodes: records.reduce((n, item) => n + item.metrics.typeNodes, 0), genericBinders: records.reduce((n, item) => n + item.metrics.genericBinders, 0),
    lexicalCaptureRelations: records.reduce((n, item) => n + item.metrics.lexicalCaptureRelations, 0),
    signatures: records.reduce((n, item) => n + item.metrics.signatures, 0),
    calls: records.reduce((n, item) => n + item.metrics.calls, 0), numericSites: records.reduce((n, item) => n + item.metrics.numericSites, 0),
    storageViews: records.reduce((n, item) => n + item.metrics.storageViews, 0), exactReplays: records.length,
    renderedConfigTypeComparisons: records.reduce((n, item) => n + (item.renderedConfigTypeComparisons?.comparisons.length ?? 0), 0),
    regressionControls: controls.length, rejectedTamperControls: tamperControls.length,
    officialCheckPass: records.filter(item => item.officialEvidence.commands.find(command => command.command === "check").exitCode === 0).length,
    officialBuildPass: records.filter(item => item.officialEvidence.commands.find(command => command.command === "build").exitCode === 0).length,
    officialLintPass: records.filter(item => item.officialEvidence.commands.find(command => command.command === "lint").exitCode === 0).length
};
const report = { schemaVersion: 1, status: "source-linked prerequisite metadata; no lowering or preservation certificate", recordedAt: new Date().toISOString(),
    producer, analyzer, command: "nix develop path:. --command node source-lowering-analysis-fixtures/run.mjs", node: { version: process.version, path: process.execPath, sha256: fileHash(process.execPath) },
    dependenciesBefore, dependenciesAfter, frozenDependenciesUnchanged: true, sourceReports, summary, projects: records, coverage, controls, tamperControls,
    limits: [
        "No runtime target emitter, pure target admission, source equivalence proof, allocation region solver, value flow, alias separation, whole-product write invariant or generic parametricity certificate is implemented.",
        "Compiler AST/type queries use the pinned migration compiler options recorded in each certificate. Official rendered-config queries are compared separately only at retained matching observation sites; type display equality is not a semantic or substitution proof.",
        "Every source/IR join is structurally checked for these admitted files and all 18 productions are covered by actual source. This is finite implementation validation, not a proof for every possible AST.",
        "Source call signatures, exact lexical binders and direct code edges do not determine runtime callable/heap targets. Public arguments/captures may alias. Inferred substitutions and opaque/conditional type graphs remain explicitly unknown.",
        "Static Number operand facts are not execution admission: final full-lint-passing case60-08 emits x1 and the frozen migration reports NUMERIC_DOMAIN. Contextual void does not discard the actual implementation return value.",
        "No original project gates or native suites were rerun here. Their retained evidence is joined by exact source/config/emitted/log hashes; the coverage project has its own official gates.",
        "Replay detects changed source/compiler/IR/metadata against the same local analyzer. Self-consistency is not an independent semantic correctness proof. The type graph has an explicit 10000-node analysis resource bound."
    ] };
write(join(root, "source-lowering-analysis-results.json"), report);
process.stdout.write(JSON.stringify(summary) + "\n");
