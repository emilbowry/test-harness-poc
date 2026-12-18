import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const docs = resolve(root, '..');
const text = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(text(path));
const digest = value => createHash('sha256').update(value).digest('hex');
const hash = path => digest(readFileSync(path));
const checks = [];
const record = (claim, evidence) => checks.push({ claim, status: 'verified', evidence });
const cases = [
 '40-program-builder-write', '41-program-readonly-alias',
 '42-program-accessor-payload', '43-program-eager-promise',
 '44-program-executable-callback', '45-program-asserted-purity',
];
const accepted = [];
for (const name of cases) {
 const directory = resolve(root, 'results', name);
 const status = json(resolve(directory, 'status.json'));
 assert.equal(status.name, name);
 assert.equal(status.commands.length, 4);
 for (const index of [0, 2, 3]) assert.equal(status.commands[index].status, 0);
 for (const command of status.commands) {
  assert.equal(command.signal, null);
  assert.equal(command.error, null);
 }
 for (const source of status.sourceFiles) assert.equal(hash(resolve(root, 'cases', name, source.path)), source.sha256);
 JSON.parse(text(resolve(directory, 'runtime.stdout.txt')));
 if (status.commands[1].status === 0) accepted.push(name);
 else assert.equal(status.commands[1].status, 1);
}
assert.deepEqual(accepted, [cases[0], cases[4]]);
record('Six actual TypeScript attacks retain successful check/build/runtime records and current source hashes', { cases: cases.length, currentLintAccepted: accepted });
const source = json(resolve(root, 'source-manifest.json'));
const sourceFiles = source.files.filter(item => item.path.startsWith('linters/linter-ts/src/') && item.path.endsWith('.ts'));
for (const item of sourceFiles) assert.equal(hash(resolve(source.source_root, item.path)), item.sha256);
record('Production linter source still matches the initial tested snapshot', { files: sourceFiles.length });
const corpus = json(resolve(root, 'purity-corpus.json'));
for (const item of corpus.sourceInventory) assert.equal(hash(item.path), item.sha256);
let spans = 0;
function inspectSpans(value) {
 if (!value || typeof value !== 'object') return;
 if (value.path && value.startLine && value.endLine && value.spanSha256) {
  const contents = text(value.path);
  assert.equal(hash(value.path), value.fileSha256);
  const excerpt = contents.split(/\r?\n/).slice(value.startLine - 1, value.endLine).join('\n');
  assert.equal(excerpt, value.excerpt);
  assert.equal(digest(excerpt + '\n'), value.spanSha256);
  spans += 1;
 }
 for (const child of Object.values(value)) inspectSpans(child);
}
inspectSpans(corpus);
record('Corpus files and exact source-span excerpts match current working-tree contents', { files: corpus.sourceInventory.length, spans, scope: corpus.scope.method });
const inventory = json(resolve(root, 'purity-function-inventory.json'));
assert.equal(inventory.schemaVersion, 1);
assert.equal(hash(inventory.script.path), inventory.script.sha256);
assert.equal(hash(inventory.parser.path), inventory.parser.sha256);
const inventoryParser = createRequire(import.meta.url)(inventory.parser.path);
assert.equal(inventoryParser.version, inventory.parser.version);
const inventoryPaths = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
 const path = resolve(directory, entry.name);
 return entry.isDirectory() ? inventoryPaths(path) : /\.(?:ts|tsx|mts|cts)$/.test(path) ? [path] : [];
});
assert.deepEqual(inventory.sourceInventory.map(item => item.path).sort(), inventoryPaths(inventory.sourceRoot).sort());
const inventorySources = new Map();
const parsedFunctions = new Map();
for (const item of inventory.sourceInventory) {
 const bytes = readFileSync(item.path);
 assert.equal(digest(bytes), item.sha256);
 assert.equal(bytes.length, item.bytes);
 assert.equal(relative(inventory.sourceRoot, item.path), item.relativePath);
 const sourceFile = inventoryParser.createSourceFile(item.path, bytes.toString('utf8'), inventoryParser.ScriptTarget.ESNext, true);
 inventorySources.set(item.path, { item, sourceFile });
 assert.equal(sourceFile.parseDiagnostics.length, 0);
 const visit = node => {
  if (node.body && (inventoryParser.isArrowFunction(node) || inventoryParser.isFunctionExpression(node)
   || inventoryParser.isFunctionDeclaration(node) || inventoryParser.isMethodDeclaration(node)
   || inventoryParser.isGetAccessorDeclaration(node) || inventoryParser.isSetAccessorDeclaration(node)
   || inventoryParser.isConstructorDeclaration(node))) {
   parsedFunctions.set(`${item.relativePath}:${node.getStart(sourceFile)}`, node);
  }
  inventoryParser.forEachChild(node, visit);
 };
 visit(sourceFile);
}
let inventorySpans = 0;
function inspectInventorySpans(value) {
 if (!value || typeof value !== 'object') return;
 if (value.path && Number.isInteger(value.startOffsetUtf16) && Number.isInteger(value.endOffsetUtf16Exclusive)) {
  const sourceEntry = inventorySources.get(value.path);
  assert.ok(sourceEntry, `Inventory span outside owned source inventory: ${value.path}`);
  const sourceFile = sourceEntry.sourceFile;
  assert.ok(value.startOffsetUtf16 >= 0 && value.endOffsetUtf16Exclusive > value.startOffsetUtf16 && value.endOffsetUtf16Exclusive <= sourceFile.text.length);
  assert.equal(digest(sourceFile.text.slice(value.startOffsetUtf16, value.endOffsetUtf16Exclusive)), value.sha256);
  const start = sourceFile.getLineAndCharacterOfPosition(value.startOffsetUtf16);
  const end = sourceFile.getLineAndCharacterOfPosition(value.endOffsetUtf16Exclusive - 1);
  assert.equal(value.startLine, start.line + 1);
  assert.equal(value.startColumn, start.character + 1);
  assert.equal(value.endLine, end.line + 1);
  assert.equal(value.endColumnInclusive, end.character + 1);
  if (value.fileSha256) assert.equal(value.fileSha256, sourceEntry.item.sha256);
  inventorySpans += 1;
 }
 for (const child of Object.values(value)) inspectInventorySpans(child);
}
inspectInventorySpans(inventory);
const inventoryFunctions = new Map(inventory.functions.map(item => [item.id, item]));
assert.equal(inventoryFunctions.size, inventory.functions.length);
assert.deepEqual([...inventoryFunctions.keys()].sort(), [...parsedFunctions.keys()].sort());
for (const item of inventory.functions) {
 const node = parsedFunctions.get(item.id);
 assert.equal(item.endOffsetUtf16Exclusive, node.getEnd());
 assert.equal(item.kind, inventoryParser.SyntaxKind[node.kind]);
 assert.equal(item.bodySpan.startOffsetUtf16, node.body.getStart(node.getSourceFile()));
 assert.equal(item.bodySpan.endOffsetUtf16Exclusive, node.body.getEnd());
 if (item.parentFunctionId) {
  const parent = inventoryFunctions.get(item.parentFunctionId);
  assert.ok(parent && parent.path === item.path && parent.startOffsetUtf16 < item.startOffsetUtf16 && parent.endOffsetUtf16Exclusive >= item.endOffsetUtf16Exclusive);
  assert.ok(parent.nestedFunctionIds.includes(item.id));
 }
 for (const child of item.nestedFunctionIds) assert.equal(inventoryFunctions.get(child)?.parentFunctionId, item.id);
}
for (const item of inventory.sourceInventory) {
 const count = inventory.functions.filter(fn => fn.path === item.path).length;
 assert.equal(item.functionCount, count);
 assert.equal(inventory.summary.byFile[item.relativePath], count);
}
const inventoryCalls = inventory.functions.flatMap(item => item.calls);
const inventoryMutations = inventory.functions.flatMap(item => item.mutations);
assert.equal(inventory.summary.sourceFiles, inventorySources.size);
assert.equal(inventory.summary.executableFunctions, inventoryFunctions.size);
assert.equal(inventory.summary.callSites, inventoryCalls.length);
assert.equal(inventory.summary.mutationSites, inventoryMutations.length);
assert.equal(inventory.summary.moduleCallSites, inventory.moduleExecutions.reduce((sum, item) => sum + item.calls.length, 0));
for (const item of inventory.moduleExecutions) assert.equal(inventorySources.get(item.path)?.item.sha256, item.fileSha256);
const ownedEdges = inventory.functions.flatMap(item => item.calls.filter(call => call.directFunctionTargetId).map(call => ({
 from: item.id, to: call.directFunctionTargetId, site: { path: call.path, startLine: call.startLine, startColumn: call.startColumn },
})));
assert.deepEqual(inventory.directOwnedCallEdges, ownedEdges);
for (const edge of ownedEdges) assert.ok(inventoryFunctions.has(edge.to));
for (const item of inventory.witnessCoverage) assert.equal(hash(item.path), item.sha256, `Inventory witness changed: ${item.path}`);
for (const item of inventory.naturalGrammarCandidates) {
 const fn = inventoryFunctions.get(item.functionId);
 assert.ok(fn);
 for (const key of ['path', 'startLine', 'endLine', 'sha256']) assert.equal(item[key], fn[key]);
}
assert.equal(inventory.parseDiagnostics.length, 0);
record('Function inventory hashes, executable syntax enumeration, exact UTF-16 spans and recorded call links match current sources', {
 report: 'experiments/purity-function-inventory.json', files: inventorySources.size, functions: inventoryFunctions.size,
 spans: inventorySpans, directOwnedCallEdges: ownedEdges.length, witnesses: inventory.witnessCoverage.length,
 scope: 'Artifact integrity and syntax enumeration using the recorded parser; no semantic purity or complete runtime call graph is inferred.',
 limitations: inventory.scope.limitations,
});
const core = json(resolve(root, 'pure-programs-results.json'));
assert.ok(JSON.stringify(core).includes(hash(resolve(root, 'pure-programs.mjs'))));
record('Reference-core results identify the current implementation', { results: 'experiments/pure-programs-results.json', sha256: hash(resolve(root, 'pure-programs.mjs')) });
const bridge = json(resolve(root, 'pure-ts-checker-results.json'));
assert.equal(bridge.sourceSha256, hash(resolve(root, 'pure-ts-checker.mjs')));
assert.equal(bridge.modelSourceSha256, hash(resolve(root, 'pure-programs.mjs')));
assert.equal(bridge.failed, 0);
assert.equal(bridge.passed, bridge.cases.length);
for (const item of bridge.cases) {
 for (const source of item.sourceHashes) assert.equal(hash(resolve(root, item.directory, source.file)), source.sha256);
 for (const command of item.compilation) {
  if (item.name === 'negative-parse') assert.notEqual(command.exitCode, 0);
  else assert.equal(command.exitCode, 0, `${item.name}: ${command.command}`);
 }
 if (['accepted-text-plan', 'accepted-tuple', 'accepted-state-plan', 'accepted-literal-domain'].includes(item.name)) assert.equal(item.currentProductionLint.exitCode, 1);
 if (item.pipeline) assert.deepEqual(item.pipeline.extracted, item.pipeline.builtRuntime);
 if (item.relativeImportParity) assert.deepEqual(item.relativeImportParity.extracted, item.relativeImportParity.builtRuntime);
 if (item.builtImports) {
  const directory = resolve(root, item.directory);
  assert.equal(hash(resolve(directory, 'package.json')), item.builtImports.packageSha256);
  assert.equal(hash(resolve(directory, 'tsconfig.build.json')), item.builtImports.buildConfigSha256);
  assert.equal(hash(resolve(directory, 'tsconfig.json')), item.builtImports.typecheckConfigSha256);
  for (const emitted of item.builtImports.emittedHashes) assert.equal(hash(resolve(directory, emitted.file)), emitted.sha256);
  assert.deepEqual(item.builtImports.verifiedImportEdges, item.importEdges);
 }
}
for (const name of [cases[0], cases[4]]) assert.equal(bridge.cases.find(item => item.name === name)?.accepted, false);
record('Actual TypeScript checker results match source, retain the two required rejections, and compare extraction with emitted runtime', {
 cases: bridge.cases.length, pipelines: bridge.cases.filter(item => item.pipeline).length,
 accepted: bridge.cases.filter(item => item.accepted).map(item => ({ name: item.name, currentProductionLintExit: item.currentProductionLint?.exitCode })),
 scope: bridge.scope, limitations: bridge.limits,
});
const adt = json(resolve(root, 'pure-adt-checker-results.json'));
assert.equal(adt.schemaVersion, 1);
assert.equal(adt.sourceSha256, hash(resolve(root, 'pure-adt-checker.mjs')));
assert.equal(adt.compilerPath, inventory.parser.path);
assert.equal(adt.compilerVersion, inventory.parser.version);
assert.equal(adt.failed, 0);
assert.equal(adt.passed, 14);
const adtExpected = new Map([
 ['accepted-list', null], ['accepted-record', null],
 ['recursion-original', 'NONDECREASING_RECURSION'], ['recursion-boxed', 'NONDECREASING_RECURSION'],
 ['recursion-rebuilt', 'NONDECREASING_RECURSION'], ['recursion-alternating', 'INCONSISTENT_DECREASE'],
 ['mutual-recursion', 'MUTUAL_RECURSION'], ['hidden-effect-branch', 'UNKNOWN_CALL'],
 ['callable-data-schema', 'CALLABLE_DATA'], ['accessor-schema', 'CALLABLE_DATA'],
 ['ambient-structured-capture', 'AMBIENT_STRUCTURED_CAPTURE'], ['mutation-branch', 'BODY_GRAMMAR'],
 ['assertion', 'UNSUPPORTED_EXPRESSION'], ['native-async', 'PARAMETER_GRAMMAR'],
]);
assert.deepEqual(adt.cases.map(item => item.name).sort(), [...adtExpected.keys()].sort());
const verifyAdtAdmission = (admission, directory, additionalSchemaKinds = []) => {
 assert.equal(admission.compilerPath, adt.compilerPath);
 assert.equal(admission.compilerVersion, adt.compilerVersion);
 for (const item of admission.sourceHashes) assert.equal(hash(resolve(directory, item.file)), item.sha256);
 if (!admission.accepted) return;
 assert.deepEqual(admission.issues, []);
 const schemaId = id => assert.ok(Number.isInteger(id) && id >= 0 && id < admission.schemaNodes.length);
 for (const node of admission.schemaNodes) {
  if (node.kind === 'tuple') node.items.forEach(schemaId);
  else if (node.kind === 'union') node.choices.forEach(schemaId);
  else if (node.kind === 'record') node.fields.forEach(field => schemaId(field.schema));
  else assert.ok(['literal', 'scalar', 'variable', ...additionalSchemaKinds].includes(node.kind));
 }
 for (const fn of admission.functions) {
  fn.parameters.forEach(schemaId);
  schemaId(fn.result);
  assert.ok(admission.sourceHashes.some(item => item.file === fn.file));
  if (fn.recursiveEdges.length === 0) { assert.equal(fn.decreasingSlot, null); continue; }
  assert.ok(Number.isInteger(fn.decreasingSlot) && fn.decreasingSlot >= 0 && fn.decreasingSlot < fn.parameters.length);
  for (const edge of fn.recursiveEdges) {
   assert.ok(edge.candidates.includes(fn.decreasingSlot));
   const descent = edge.argumentPaths[fn.decreasingSlot];
   assert.equal(descent?.slot, fn.decreasingSlot);
   assert.ok(descent.path.length > 0);
  }
 }
};
const verifyAdtBuild = (built, admission, directory) => {
 assert.equal(hash(resolve(directory, 'package.json')), built.packageSha256);
 assert.equal(hash(resolve(directory, 'tsconfig.json')), built.typecheckConfigSha256);
 assert.equal(hash(resolve(directory, 'tsconfig.build.json')), built.buildConfigSha256);
 for (const emitted of built.emittedHashes) assert.equal(hash(resolve(directory, emitted.file)), emitted.sha256);
 assert.deepEqual(built.verifiedImportEdges, admission.importEdges);
};
let adtParityCases = 0;
for (const item of adt.cases) {
 const directory = resolve(root, 'pure-adt-fixtures', item.name);
 const expectedCode = adtExpected.get(item.name);
 assert.equal(item.admission.accepted, expectedCode === null);
 verifyAdtAdmission(item.admission, directory);
 assert.deepEqual(item.gates.map(gate => gate.command), ['check', 'build', 'lint']);
 for (const gate of item.gates) {
  assert.equal(gate.exitCode, gate.command === 'lint' ? 1 : 0);
  assert.equal(gate.signal, null);
  assert.equal(typeof gate.stdout, 'string');
  assert.equal(typeof gate.stderr, 'string');
 }
 if (expectedCode !== null) {
  assert.ok(item.admission.issues.some(issue => issue.code === expectedCode));
  continue;
 }
 verifyAdtBuild(item.builtImports, item.admission, directory);
 assert.equal(item.parity.length, item.name === 'accepted-list' ? 4 : 2);
 assert.equal(item.invalidJsonArgumentsRejected.length, 2);
 for (const parity of item.parity) {
  assert.deepEqual(parity.output, parity.builtRuntime);
  assert.ok(Number.isInteger(parity.steps) && parity.steps > 0);
  assert.ok(parity.branchTrace.every(branch => typeof branch.selected === 'boolean'));
  adtParityCases += 1;
 }
}
for (const key of ['schemaMutationRejected', 'publicResultMutationRejected', 'unresolvedGenericEntryRejected', 'outOfDomainLiteralRejected']) assert.equal(adt.regressions[key], true);
assert.equal(adt.regressions.nonTextCoercions, 0);
assert.deepEqual(adt.regressions.validLiteral, ['pure', 'read']);
assert.equal(adt.actualStage.admission.accepted, true);
verifyAdtAdmission(adt.actualStage.admission, resolve(root, adt.actualStage.directory));
assert.equal(adt.actualStage.admission.functions.length, 27);
const stageRecursive = adt.actualStage.admission.functions.filter(item => item.recursiveEdges.length > 0);
assert.deepEqual(stageRecursive.map(item => item.name).sort(), ['append', 'drainCons']);
assert.ok(stageRecursive.every(item => item.decreasingSlot === 0));
assert.deepEqual(adt.actualStage.resourceRegression, {
 inputQueueLength: 125, outputQueueLength: 126, outputReadmitted: true,
 overflowingQueueLength: 260, overflowCode: 'RESOURCE_LIMIT', typeNonmembership: false,
});
record('ADT checker source expectations, retained build parity, immutable metadata controls and resource distinctions match recorded evidence', {
 report: 'experiments/pure-adt-checker-results.json', sha256: hash(resolve(root, 'pure-adt-checker-results.json')),
 cases: adt.cases.length, accepted: adt.cases.filter(item => item.admission.accepted).map(item => item.name),
 parityCases: adtParityCases, metadataControls: adt.regressions,
 stageFunctions: adt.actualStage.admission.functions.length, recursionCertificates: stageRecursive.map(item => ({ name: item.name, slot: item.decreasingSlot })),
 resourcePolicy: adt.actualStage.admission.resourcePolicy, resourceRegression: adt.actualStage.resourceRegression,
 scope: 'Retained evidence only. Fourteen source hashes and command records are checked; emitted-build hash manifests exist for the two admitted fixtures. No TypeScript suites or runtime controls are replayed. Structural certificate metadata is not an independent termination proof.',
 limitations: adt.limitations,
});
const operations = json(resolve(root, 'operation-family-results.json'));
for (const [expected, contents] of Object.entries(operations.sourceAndOutputSnapshotsBySha256)) assert.equal(digest(contents), expected);
for (const item of operations.outcomes) {
 for (const source of item.sources) assert.equal(hash(resolve(root, source.path)), source.sha256);
 assert.equal(hash(resolve(root, item.rawStatus.path)), item.rawStatus.sha256);
 for (const command of item.commands) {
  for (const stream of ['stdout', 'stderr']) assert.equal(hash(resolve(root, item.rawOutputDirectory, `${command.command}.${stream}.txt`)), command[`${stream}Sha256`]);
 }
 assert.equal(item.commands.find(command => command.command === 'lint').classification, 'tool-crash');
}
const checkExit = name => operations.outcomes.find(item => item.name === name).commands.find(command => command.command === 'check').exit;
for (const name of ['positive', 'wrong-continuation', 'flat-continuation-alias', 'used-write-reply-typed-call', 'contravariant-positive', 'invariant-positive', 'data-code-positive']) assert.equal(checkExit(name), 0, name);
for (const name of ['wrong-input', 'wrong-reply', 'explicit-continuation-type', 'contravariant-wrong-continuation', 'invariant-wrong-continuation', 'data-code-wrong-continuation']) assert.equal(checkExit(name), 1, name);
assert.deepEqual(json(resolve(root, 'results/46-dependent-operation-row/used-write-reply-typed-call/runtime.stdout.txt')), { returnedTag: 'done', resultIsUndefined: true });
record('Dependent operation experiment preserves actual compiler mismatch, measured variance controls and lint crashes', { variants: operations.outcomes.length, compiler: operations.compiler, report: 'experiments/operation-family-results.json' });
const dispatch = json(resolve(root, 'reentrant-dispatch-report.json'));
for (const item of dispatch.sourceFiles) assert.equal(hash(resolve(root, dispatch.fixture, item.path)), item.sha256);
for (const item of dispatch.retainedEvidence) assert.equal(hash(resolve(root, item.path)), item.sha256);
assert.equal(hash(resolve(root, dispatch.fixture, dispatch.model.emittedCode)), dispatch.model.emittedSha256);
assert.equal(hash(dispatch.sourceMotivation.sourcePath), dispatch.sourceMotivation.observedSourceSha256);
const traces = json(resolve(root, 'results/47-live-dispatch-transition/all-traces.json'));
assert.equal(traces.length, dispatch.observedResults.cases);
for (const item of traces) { assert.equal(item.equal, true); assert.deepEqual(item.model, item.oracle); }
assert.equal(dispatch.observedResults.checkExit, 0);
assert.equal(dispatch.observedResults.buildExit, 0);
assert.equal(dispatch.observedResults.lintExit, 1);
assert.equal(dispatch.observedResults.failures, 0);
record('Compiled immutable dispatch model matches retained native Set traces for the bounded scenarios', { cases: traces.length, report: 'experiments/reentrant-dispatch-report.json', limits: dispatch.limits });
const generator = json(resolve(root, 'generator-transition-report.json'));
for (const item of generator.sourceFiles) assert.equal(hash(resolve(root, generator.fixture, item.path)), item.sha256);
for (const item of generator.retainedEvidence) assert.equal(hash(resolve(root, item.path)), item.sha256);
for (const item of generator.sourceMotivation.anchors) assert.equal(hash(item.path), item.observedSourceSha256);
for (const attempt of generator.isolatedCorrections.attempts) {
 for (const item of attempt.retainedSnapshotFiles) assert.equal(hash(resolve(root, item.path)), item.sha256);
 assert.ok(existsSync(resolve(root, attempt.diffToFinal)));
}
const generatorTraces = json(resolve(root, 'results/48-generator-transition/all-traces.json'));
assert.equal(generatorTraces.length, generator.results.cases);
for (const item of generatorTraces) { assert.equal(item.equal, true); assert.deepEqual(item.model, item.native); }
assert.equal(generator.results.checkExit, 0);
assert.equal(generator.results.buildExit, 0);
assert.equal(generator.results.lintExit, 1);
assert.equal(generator.results.failures, 0);
record('Compiled generator model matches bounded native demand and finalizer observations, with failed candidate sources retained', { cases: generatorTraces.length, report: 'experiments/generator-transition-report.json', limits: generator.limits, historicalRetention: generator.isolatedCorrections.attempts.map(item => ({ path: item.path, unretainedRecordedFiles: item.unretainedRecordedFiles })) });
const invariants = json(resolve(root, 'generator-invariants-report.json'));
assert.equal(invariants.schemaVersion, 1);
const invariantDirectory = resolve(root, invariants.fixture);
const invariantResults = resolve(root, 'results/51-generator-invariants');
for (const item of [...invariants.retainedImplementationFiles, ...invariants.retainedEvidence]) assert.equal(hash(resolve(root, item.path)), item.sha256);
const invariantStatus = json(resolve(invariantResults, 'status.json'));
for (const item of invariantStatus.sourceFiles) assert.equal(hash(resolve(invariantDirectory, item.path)), item.sha256);
for (const command of invariantStatus.commands) {
 assert.equal(command.signal, null);
 assert.equal(command.error, null);
}
for (const [command, expected] of [['check', 0], ['build', 0], ['lint', 1]]) {
 const status = invariantStatus.commands.find(item => item.command === command && item.cwd === invariantDirectory);
 assert.equal(status?.status, expected);
 assert.equal(invariants.results[`official${command[0].toUpperCase()}${command.slice(1)}Exit`], expected);
}
assert.equal(invariantStatus.commands[3].status, 0);
const invariantAdmission = json(resolve(root, invariants.sourceAdmission.evidence));
const invariantAdmissionStatus = json(resolve(invariantResults, 'admission-status.json'));
assert.equal(invariantAdmissionStatus.status, 0);
assert.equal(invariantAdmissionStatus.signal, null);
assert.equal(invariantAdmissionStatus.error, null);
assert.equal(invariants.results.admissionProcessExit, 0);
assert.deepEqual(invariantAdmission.admission, adt.actualStage.admission);
verifyAdtAdmission(invariantAdmission.admission, invariantDirectory);
verifyAdtBuild(invariantAdmission.builtImports, invariantAdmission.admission, invariantDirectory);
for (const item of invariantAdmission.sourceAndEmittedFiles) assert.equal(hash(resolve(invariantDirectory, item.path)), item.sha256);
assert.equal(hash(invariantAdmission.checker.path), adt.sourceSha256);
assert.equal(invariantAdmission.checker.sha256Before, adt.sourceSha256);
assert.equal(invariantAdmission.checker.sha256After, adt.sourceSha256);
assert.equal(invariantAdmission.checker.unchangedDuringRun, true);
assert.deepEqual(invariants.sourceAdmission.checker, invariantAdmission.checker);
assert.deepEqual(invariants.sourceAdmission.sourceHashes, invariantAdmission.admission.sourceHashes);
assert.deepEqual(invariants.sourceAdmission.builtImports, invariantAdmission.builtImports);
assert.deepEqual(invariants.sourceAdmission.resourcePolicy, invariantAdmission.admission.resourcePolicy);
assert.deepEqual(invariants.sourceAdmission.recursiveCertificates, stageRecursive.map(item => ({
 name: item.name, decreasingSlot: item.decreasingSlot, recursiveEdges: item.recursiveEdges,
})));
assert.equal(invariants.results.researchSourceAccepted, true);
assert.equal(invariants.results.ownedFunctionsChecked, 27);
const invariantTraces = json(resolve(invariantResults, 'all-traces.json'));
const invariantCorrespondence = json(resolve(invariantResults, 'correspondence.json'));
assert.equal(invariantTraces.length, 72);
for (const item of invariantCorrespondence.sourceFiles) assert.equal(hash(resolve(invariantDirectory, item.path)), item.sha256);
const invariantScenarios = new Set(invariantTraces.map(item => item.scenario.name));
assert.equal(invariantScenarios.size, invariantTraces.length);
for (const item of invariantTraces) {
 assert.equal(item.equal, true);
 assert.equal(item.oldEqual, true);
 assert.deepEqual(item.model, item.native);
 assert.deepEqual(item.model, item.previous);
}
assert.equal(invariantCorrespondence.cases, invariantTraces.length);
assert.equal(invariantCorrespondence.equalCases, invariantTraces.length);
assert.equal(invariantCorrespondence.oldModelEqualCases, invariantTraces.length);
assert.equal(invariantCorrespondence.failures, 0);
assert.deepEqual(invariantCorrespondence.failingEvidence, []);
assert.equal(invariantCorrespondence.namedCases + invariantCorrespondence.generatedCases, invariantTraces.length);
assert.deepEqual(invariantCorrespondence.namedEvidence, invariantTraces.slice(0, invariantCorrespondence.namedCases));
for (const key of ['nativeCases', 'nativeMatches', 'oldModelMatches', 'admittedNativeMatches', 'admittedOldModelMatches']) assert.equal(invariants.results[key], invariantTraces.length);
for (const key of ['scenarios', 'nativeEqualScenarios', 'oldModelEqualScenarios', 'checkedModelEqualScenarios']) assert.equal(invariantAdmission[key], invariantTraces.length);
assert.deepEqual(invariantAdmission.scenarioEvidence.map(item => item.scenario).sort(), [...invariantScenarios].sort());
assert.ok(invariantAdmission.scenarioEvidence.every(item => item.nativeEqual && item.oldModelEqual && item.checkedModelEqual));
const invariantCalls = json(resolve(root, invariants.sourceAdmission.allCallInputsOutputsAndBranches));
assert.equal(invariantCalls.length, 742);
const invariantCallCounts = {};
for (const call of invariantCalls) {
 assert.ok(invariantScenarios.has(call.scenario));
 const definition = invariantAdmission.admission.functions.find(item => item.name === call.name);
 assert.ok(definition);
 assert.equal(call.input.length, definition.parameters.length);
 assert.equal(call.equal, true);
 assert.deepEqual(call.interpreted, call.emitted);
 assert.ok(Number.isInteger(call.steps) && call.steps > 0 && call.steps <= invariantAdmission.admission.resourcePolicy.interpreterSteps);
 for (const branch of call.branchTrace) {
  assert.ok(invariantAdmission.admission.sourceHashes.some(item => item.file === branch.file));
  const lines = text(resolve(invariantDirectory, branch.file)).split(/\r?\n/);
  assert.ok(Number.isInteger(branch.line) && branch.line > 0 && branch.line <= lines.length);
  assert.ok(Number.isInteger(branch.column) && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
 invariantCallCounts[call.name] = (invariantCallCounts[call.name] ?? 0) + 1;
}
assert.deepEqual(invariantCallCounts, invariants.sourceAdmission.callCounts);
assert.deepEqual(invariantCallCounts, { trace: 372, enqueue: 220, drain: 150 });
assert.equal(Math.max(...invariantCalls.map(item => item.steps)), invariantAdmission.maxInterpreterSteps);
assert.equal(invariants.sourceAdmission.maximumInterpreterStepsObserved, invariantAdmission.maxInterpreterSteps);
for (const key of ['calls', 'equalCalls']) assert.equal(invariantAdmission[key], invariantCalls.length);
for (const key of ['publicStageCalls', 'interpretedEmittedMatches']) assert.equal(invariants.results[key], invariantCalls.length);
const invariantProvenance = invariants.behavioralComparison.harnessProvenance;
assert.deepEqual(json(resolve(invariantDirectory, 'harness-provenance.json')), invariantProvenance);
assert.equal(hash(resolve(invariantDirectory, invariantProvenance.originalVerifier)), invariantProvenance.originalVerifierSha256);
assert.equal(hash(resolve(invariantDirectory, 'native-oracle.mjs')), invariantProvenance.nativeOracleSha256);
assert.equal(hash(resolve(invariantDirectory, '../48-generator-transition/native-oracle.mjs')), invariantProvenance.nativeOracleSha256);
const scenarioBlock = path => {
 const contents = text(path);
 const start = contents.indexOf('const next =');
 const end = contents.indexOf('const evidence =', start);
 assert.ok(start >= 0 && end > start);
 return contents.slice(start, end);
};
assert.equal(digest(scenarioBlock(resolve(invariantDirectory, invariantProvenance.originalVerifier))), invariantProvenance.originalScenarioSourceSha256);
assert.equal(digest(scenarioBlock(resolve(invariantDirectory, 'verify-generator.mjs'))), invariantProvenance.newScenarioSourceSha256);
assert.equal(invariantProvenance.originalScenarioSourceSha256, invariantProvenance.newScenarioSourceSha256);
const invariantVariants = json(resolve(invariantResults, 'variant-results.json'));
const invariantExpectations = json(resolve(invariantDirectory, 'variant-expectations.json'));
assert.equal(invariantVariants.allMatched, true);
assert.equal(invariants.results.compilerExpectationsMatched, true);
assert.equal(invariants.compilerEvidence.fixtures.length, 12);
assert.equal(invariants.results.compilerFixtures, 12);
assert.equal(invariants.results.compilerPositiveControls, 2);
assert.equal(invariants.results.compilerRejectionControls, 10);
assert.deepEqual(invariants.compilerEvidence.fixtures.map(item => ({ name: item.name, expectedPass: item.expectedPass })), invariantExpectations);
assert.equal(invariantExpectations.filter(item => item.expectedPass).length, 2);
const invariantCompilerLogs = [];
for (const fixture of invariants.compilerEvidence.fixtures) {
 const recorded = invariantVariants.variants.find(item => item.name === fixture.name);
 assert.ok(recorded);
 assert.equal(recorded.expectedPass, fixture.expectedPass);
 assert.equal(recorded.status, fixture.exit);
 assert.equal(fixture.exit, fixture.expectedPass ? 0 : 1);
 assert.equal(recorded.matched, true);
 assert.equal(fixture.matched, true);
 assert.equal(recorded.command, 'check');
 assert.equal(fixture.command, 'check');
 assert.equal(recorded.cwd, fixture.cwd);
 assert.equal(recorded.signal, null);
 assert.equal(recorded.error, null);
 assert.ok(invariantStatus.commands.some(item => item.cwd === fixture.cwd && item.command === 'check' && item.status === fixture.exit));
 for (const file of fixture.files) assert.equal(hash(resolve(root, file.path)), file.sha256);
 const typeSource = resolve(fixture.cwd, 'src/generator/generator.types.ts');
 const canonicalTypes = fixture.name === '02-old-impossible-controls'
  ? resolve(invariantDirectory, '../48-generator-transition/src/generator/generator.types.ts') : resolve(invariantDirectory, 'src/generator/generator.types.ts');
 assert.equal(hash(typeSource), hash(canonicalTypes));
 const stdout = text(resolve(root, fixture.stdout));
 const stderr = text(resolve(root, fixture.stderr));
 assert.equal(stderr, '');
 if (fixture.expectedPass) assert.equal(stdout, '');
 else assert.match(stdout, /src\/probe\/probe\.ts\(\d+,\d+\): error TS2322:/);
 invariantCompilerLogs.push({ name: fixture.name, expectedPass: fixture.expectedPass, exit: fixture.exit,
  stdoutSha256: digest(stdout), stderrSha256: digest(stderr) });
}
const invariantLint = text(resolve(invariantResults, 'lint.stdout.txt'));
const invariantLintCategories = {};
for (const line of invariantLint.split('\n')) {
 const match = line.match(/^src\/[^:]+:\d+ (.+)$/);
 if (match) invariantLintCategories[match[1]] = (invariantLintCategories[match[1]] ?? 0) + 1;
}
assert.deepEqual(invariantLintCategories, invariants.productionGrammar.categories);
assert.deepEqual(invariantLintCategories, { 'unquantified arrow alias erases its flow correlation': 23, 'constant sits at a wide scalar position': 4 });
assert.equal(Number(invariantLint.match(/(\d+) finding\(s\)/)?.[1]), 27);
assert.equal(invariants.results.productionLintFindings, 27);
record('Generator-invariant source/build provenance, 742 recorded stage comparisons, 72 native scenarios and 12 compiler controls remain coherent', {
 report: 'experiments/generator-invariants-report.json', sha256: hash(resolve(root, 'generator-invariants-report.json')),
 functions: invariantAdmission.admission.functions.length, calls: invariantCalls.length, callCounts: invariantCallCounts,
 scenarios: invariantTraces.length, compilerControls: invariantCompilerLogs, productionLint: { exit: 1, findings: 27, categories: invariantLintCategories },
 scope: 'Retained source, emitted-code, call and scenario evidence only; no fresh TypeScript/runtime execution or universal generator equivalence claim.',
 limits: invariants.limits,
});
const lowering = json(resolve(root, 'pure-state-lowering-results.json'));
for (const [file, expected] of Object.entries(lowering.dependencyHashes)) assert.equal(hash(resolve(root, file)), expected);
assert.equal(digest(JSON.stringify(lowering.ir.template)), lowering.ir.templateSha256);
assert.equal(digest(JSON.stringify(lowering.ir.lowered)), lowering.ir.loweredSha256);
for (const key of ['origin', 'generated', 'fixedInterfaceControl']) {
 const group = lowering[key];
 const directory = resolve(root, group.commands[0].directory);
 assert.equal(group.admission.accepted, true);
 for (const item of [...group.admission.sourceHashes, ...group.builtImports.emittedHashes]) assert.equal(hash(resolve(directory, item.file)), item.sha256);
 assert.equal(hash(resolve(directory, 'package.json')), group.builtImports.packageSha256);
 assert.equal(hash(resolve(directory, 'tsconfig.build.json')), group.builtImports.buildConfigSha256);
 assert.equal(hash(resolve(directory, 'tsconfig.json')), group.builtImports.typecheckConfigSha256);
 for (const command of group.commands) assert.equal(command.exitCode, command.command === 'lint' && key !== 'generated' ? 1 : 0);
}
const pairs = new Set();
for (const witness of lowering.comparison.witnesses) {
 assert.equal(witness.specializedMatchesModel, true);
 assert.equal(witness.fixedInterfaceMatchesModel, true);
 assert.equal(witness.generatedResult, witness.input);
 assert.equal(witness.generatedFinalState, witness.input);
 pairs.add(JSON.stringify([witness.input, witness.initialState]));
}
for (const input of lowering.ir.lowered.inputDomain) for (const state of lowering.ir.lowered.initialStateDomain) assert.ok(pairs.has(JSON.stringify([input, state])));
assert.equal(pairs.size, lowering.ir.lowered.inputDomain.length * lowering.ir.lowered.initialStateDomain.length);
assert.equal(pairs.size, lowering.comparison.comparedPairs);
for (const parity of lowering.comparison.originParity) { assert.equal(parity.matches, true); assert.equal(parity.extractedSha256, parity.builtSha256); }
assert.equal(lowering.comparison.originParity.length, lowering.ir.lowered.inputDomain.length);
assert.equal(lowering.failed, 0);
record('Source-connected private-state lowering produces current-lint-compliant pure TypeScript across its complete finite comparison domain', { pairs: pairs.size, report: 'experiments/pure-state-lowering-results.json', limits: lowering.limits });
const protocol = json(resolve(root, 'protocol-refinement.json'));
const protocolDirectory = resolve(root, 'cases/52-protocol-refinement');
assert.equal(protocol.schemaVersion, 1);
for (const [file, expected] of Object.entries(protocol.dependencyHashes)) assert.equal(hash(resolve(root, file)), expected);
assert.equal(hash(resolve(root, protocol.independentContract.path)), protocol.independentContract.sha256);
assert.deepEqual(json(resolve(root, protocol.independentContract.path)), protocol.independentContract.value);
assert.equal(protocol.independentContract.frozenForRun, true);
assert.equal(protocol.coreRegistryEvidence.sourceSha256, core.sourceSha256);
assert.deepEqual(protocol.coreRegistryEvidence.registry, core.registry);
assert.equal(protocol.admission.accepted, true);
assert.deepEqual(protocol.admission.issues, []);
for (const item of [...protocol.admission.sourceHashes, ...protocol.builtImports.emittedHashes]) assert.equal(hash(resolve(protocolDirectory, item.file)), item.sha256);
assert.equal(hash(resolve(protocolDirectory, 'package.json')), protocol.builtImports.packageSha256);
assert.equal(hash(resolve(protocolDirectory, 'tsconfig.json')), protocol.builtImports.typecheckConfigSha256);
assert.equal(hash(resolve(protocolDirectory, 'tsconfig.build.json')), protocol.builtImports.buildConfigSha256);
assert.deepEqual(protocol.builtImports.verifiedImportEdges, protocol.admission.importEdges);
assert.deepEqual(protocol.commands.map(item => item.command), ['check', 'build', 'lint']);
for (const command of protocol.commands) {
 assert.equal(command.exitCode, command.command === 'lint' ? 1 : 0);
 assert.equal(command.signal, null);
 assert.equal(typeof command.stdout, 'string');
 assert.equal(typeof command.stderr, 'string');
}
const contract = protocol.independentContract.value;
const protocolStates = new Map(contract.states.map(item => [item.id, item]));
assert.equal(protocolStates.size, contract.states.length);
assert.equal(contract.completion, 'return-required-after-protocol');
assert.equal(contract.operationContracts.length, 1);
const protocolOperation = contract.operationContracts[0];
assert.equal(protocolOperation.replyType, 'Unit');
assert.equal(protocolOperation.mayFail, false);
assert.equal(protocolOperation.eventuallyReplies, true);
assert.deepEqual(protocol.coverage.replyDomain, [{ tag: 'Unit' }]);
assert.equal(protocol.coverage.inputsPerCandidate, contract.inputDomain.length);
assert.equal(protocol.coverage.initialStatesPerInput, contract.initialStateDomain.length);
assert.equal(protocol.coverage.candidateCount, protocol.candidates.length);
assert.deepEqual(protocol.candidates.map(item => item.name).sort(), protocol.admission.functions.map(item => item.name).sort());
assert.ok(protocol.admission.functions.every(item => item.accepted));
const protocolExpected = (expression, item) => {
 if (expression.kind === 'literal') return expression.value;
 if (expression.kind === 'input-integer') { assert.equal(expression.slot, 0); return { tag: 'Int', value: item.input }; }
 assert.equal(expression.kind, 'initial-state');
 return item.initialState;
};
const same = (left, right) => { try { assert.deepEqual(left, right); return true; } catch { return false; } };
let protocolCases = 0;
for (const candidate of protocol.candidates) {
 assert.equal(digest(JSON.stringify(candidate.template)), candidate.templateSha256);
 assert.equal(candidate.template.parameters.length, 1);
 assert.ok(candidate.template.parameters[0].every(item => item.kind === 'string' && item.exact === true));
 assert.deepEqual(candidate.template.parameters[0].map(item => item.value).sort(), [...contract.inputDomain].sort());
 const coverage = new Set();
 const programHashes = new Map();
 for (const item of candidate.cases) {
  const pair = JSON.stringify([item.input, item.initialState]);
  assert.ok(!coverage.has(pair));
  coverage.add(pair);
  assert.equal(item.permissionValid, true);
  assert.match(item.extractedSha256, /^[a-f0-9]{64}$/);
  assert.equal(item.extractedSha256, item.builtSha256);
  if (programHashes.has(item.input)) assert.equal(item.builtSha256, programHashes.get(item.input));
  programHashes.set(item.input, item.builtSha256);
  let nextState = contract.entry;
  let derivedVerdict;
  const replies = [];
  const completedRequests = [];
  for (const [index, observation] of item.observations.entries()) {
   const state = protocolStates.get(nextState);
   assert.ok(state);
   assert.equal(observation.state, nextState);
   assert.deepEqual(observation.suppliedReplies, replies);
   const actual = observation.actual;
   assert.deepEqual(actual.initialState, item.initialState);
   assert.deepEqual(actual.stateTransitions, []);
   assert.equal(actual.consumedResponses, replies.length);
   assert.deepEqual(actual.externalTrace, actual.outcome === 'suspended'
    ? [...completedRequests, { request: actual.request, reply: null }] : completedRequests);
   let failure;
   if (state.kind === 'request') {
    assert.equal(state.operation, protocolOperation.operation);
    assert.equal(state.replyCoverage, 'entire-declared-type');
    assert.equal(state.transitions.length, 1);
    assert.deepEqual(state.transitions[0].reply, { tag: 'Unit' });
    const expected = { operation: state.operation, input: protocolExpected(state.input, item), resultType: protocolOperation.replyType };
    if (actual.outcome !== 'suspended') failure = { obligation: 'required-request', expected, actual: { outcome: actual.outcome, result: actual.result } };
    else if (!same(actual.request, expected)) failure = { obligation: 'request-identity-and-payload', expected, actual: actual.request };
    else {
     replies.push({ operation: state.operation, value: state.transitions[0].reply });
     completedRequests.push({ request: actual.request, reply: state.transitions[0].reply });
     nextState = state.transitions[0].next;
    }
   } else {
    assert.equal(state.kind, 'return');
    const expectedResult = protocolExpected(state.result, item);
    const expectedState = protocolExpected(state.finalState, item);
    if (actual.outcome !== 'returned') failure = { obligation: 'required-completion', expected: 'return', actual: actual.request };
    else if (!same(actual.result, expectedResult)) failure = { obligation: 'result', expected: expectedResult, actual: actual.result };
    else if (!same(actual.finalState, expectedState)) failure = { obligation: 'final-state', expected: expectedState, actual: actual.finalState };
    else derivedVerdict = 'verified';
   }
   if (failure) {
    derivedVerdict = 'refuted';
    for (const key of ['obligation', 'expected', 'actual']) assert.deepEqual(item[key], failure[key]);
    assert.equal(item.at, observation.state);
   }
   if (derivedVerdict) assert.equal(index, item.observations.length - 1);
  }
  assert.ok(derivedVerdict, 'Recorded observations must reach a refutation or required terminal state');
  assert.equal(item.status, derivedVerdict);
  protocolCases += 1;
 }
 for (const input of contract.inputDomain) for (const state of contract.initialStateDomain) assert.ok(coverage.has(JSON.stringify([input, state])));
 assert.equal(coverage.size, contract.inputDomain.length * contract.initialStateDomain.length);
 assert.equal(candidate.status, candidate.cases.every(item => item.status === 'verified') ? 'verified' : 'refuted');
}
assert.equal(protocolCases, protocol.coverage.candidateInputStateCases);
assert.equal(protocol.candidates.find(item => item.name === 'positive')?.status, 'verified');
for (const name of ['duplicate', 'omitted', 'wrongPayload', 'wrongResult']) assert.equal(protocol.candidates.find(item => item.name === name)?.status, 'refuted');
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
 ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const protocolControls = [
 ['duplicate-state', 'invalid-specification', value => value.states.push(structuredClone(value.states[0]))],
 ['duplicate-transition', 'invalid-specification', value => value.states[0].transitions.push(structuredClone(value.states[0].transitions[0]))],
 ['undeclared-target', 'invalid-specification', value => { value.states[0].transitions[0].next = 'absent'; }],
 ['false-exhaustiveness-claim', 'invalid-specification', value => { value.states[0].transitions = []; }],
 ['partial-reply-coverage', 'unknown', value => { value.states[0].replyCoverage = 'partial'; }],
 ['no-eventual-reply-premise', 'unknown', value => { value.operationContracts[0].eventuallyReplies = false; }],
 ['unmodelled-operation-failure', 'unknown', value => { value.operationContracts[0].mayFail = true; }],
];
assert.equal(protocol.contractControls.length, protocolControls.length);
for (const [name, status, change] of protocolControls) {
 const item = protocol.contractControls.find(control => control.name === name);
 const variant = structuredClone(contract);
 change(variant);
 assert.equal(item?.contractSha256, digest(JSON.stringify(canonical(variant))));
 assert.equal(item.status, status);
 if (status === 'invalid-specification') assert.ok(typeof item.reason === 'string' && item.reason.length > 0);
 else assert.ok(Array.isArray(item.reasons) && item.reasons.length > 0 && item.reasons.every(reason => typeof reason === 'string' && reason.length > 0));
}
record('Independent finite protocol contract, admitted source/build hashes, recorded runtime parity and verdict observations remain coherent', {
 report: 'experiments/protocol-refinement.json', contract: { path: protocol.independentContract.path, sha256: protocol.independentContract.sha256 },
 candidates: protocol.candidates.map(item => ({ name: item.name, status: item.status })), cases: protocolCases,
 controls: protocol.contractControls.map(item => ({ name: item.name, status: item.status })),
 conditions: { operationContracts: contract.operationContracts, coverage: protocol.coverage },
 scope: 'Retained evidence consistency only: no fresh compiler/runtime replay, external operation execution, human-requirement validation or unrestricted refinement proof.',
 limits: protocol.limits,
});
const verifyRecordedGates = (gates, expected = [0, 0, 1]) => {
 assert.deepEqual(gates.map(item => item.command), ['check', 'build', 'lint'].slice(0, expected.length));
 gates.forEach((item, index) => {
  assert.equal(item.exitCode, expected[index]);
  assert.equal(item.signal, null);
  assert.equal(typeof item.stdout, 'string');
  assert.equal(typeof item.stderr, 'string');
 });
};
const schemaContains = (nodes, id, value, budget = { remaining: 1000000 }) => {
 assert.ok(--budget.remaining >= 0, 'Retained schema observation exceeds the audit traversal bound');
 const node = nodes[id]; assert.ok(node);
 if (node.kind === 'literal') return Object.is(node.value, value);
 if (node.kind === 'scalar') return node.name === 'integer' ? Number.isSafeInteger(value) : typeof value === node.name;
 if (node.kind === 'union') return node.choices.some(choice => schemaContains(nodes, choice, value, budget));
 if (node.kind === 'tuple') return Array.isArray(value) && value.length === node.items.length && node.items.every((item, index) => schemaContains(nodes, item, value[index], budget));
 if (node.kind === 'record') return value !== null && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === node.fields.length && node.fields.every(field => Object.hasOwn(value, field.key) && schemaContains(nodes, field.schema, value[field.key], budget));
 assert.equal(node.kind, 'never', 'An observed closed entry cannot depend on unresolved variable schemas');
 return false;
};
const verifySchemaObservation = (schema, input, output) => {
 assert.equal(input.length, schema.parameters.length);
 schema.parameters.forEach((id, index) => assert.ok(schemaContains(schema.nodes, id, input[index]), `Retained argument ${index} does not inhabit its closed schema`));
 assert.ok(schemaContains(schema.nodes, schema.result, output), 'Retained output does not inhabit its closed schema');
};
const verifyClosedCertificate = certificate => {
 const directory = resolve(root, certificate.certificate);
 const provenance = certificate.provenance;
 for (const item of provenance.originalSourceHashes) {
  assert.equal(hash(resolve(provenance.originalRoot, item.file)), item.sha256);
  assert.equal(hash(resolve(directory, item.file)), item.sha256);
 }
 for (const item of provenance.generatedSources) assert.equal(hash(resolve(directory, item.file)), item.sha256);
 assert.equal(provenance.typeParameters.length, provenance.substitutions.length);
 const relativeImport = file => {
  const path = relative(resolve(directory, 'src/instantiation'), resolve(directory, file)).replaceAll('\\', '/');
  return path.startsWith('.') ? path : './' + path;
 };
 const selectedImport = relativeImport(provenance.sourceFile);
 const imports = [`import type { ${provenance.exportName} as sourceEntry } from ${JSON.stringify(selectedImport)};`];
 const aliases = [];
 provenance.substitutions.forEach((item, index) => {
  assert.equal(item.parameter, provenance.typeParameters[index].name);
  if (item.kind === 'literal') {
   assert.equal(item.syntax, JSON.stringify(item.value));
   aliases.push(`type TArgument${index} = ${item.syntax};`);
  }
  else if (item.kind === 'union') {
   assert.ok(item.values.length > 0);
   assert.equal(item.syntax, item.values.map(value => JSON.stringify(value)).join(' | '));
   aliases.push(`type TArgument${index} = ${item.syntax};`);
  } else {
   assert.equal(item.kind, 'owned-type');
   assert.equal(hash(resolve(provenance.originalRoot, item.file)), item.sourceSha256);
   assert.ok(text(resolve(provenance.originalRoot, item.file)).includes(item.declaration));
   imports.push(`import type { ${item.exportName} as TArgument${index} } from ${JSON.stringify(relativeImport(item.file))};`);
  }
 });
 const typeNames = provenance.typeParameters.map((_, index) => `TArgument${index}`);
 const expectedTypes = [...imports, '', ...aliases,
  `type TEntry = typeof sourceEntry<${typeNames.join(', ')}>;`,
  'type TInstantiatedResult = ReturnType<TEntry>;',
  'type TResultArguments = [TInstantiatedResult];',
  'type TResultProbe = (...args: TResultArguments) => TInstantiatedResult;',
  `export type { ${typeNames.join(', ')}, TEntry, TResultProbe };`, '',
 ].join('\n');
 assert.equal(text(resolve(directory, 'src/instantiation/instantiation.types.ts')), expectedTypes);
 const generatedEntry = text(resolve(directory, 'src/instantiation/instantiation.ts'));
 const argumentProjection = generatedEntry.match(/=> sourceEntry<[^>]+>\(([^)]*)\);/);
 assert.ok(argumentProjection);
 const arity = argumentProjection[1] === '' ? 0 : argumentProjection[1].split(', ').length;
 if (certificate.schema) assert.equal(arity, certificate.schema.parameters.length);
 const expectedEntry = [`import { ${provenance.exportName} as sourceEntry } from ${JSON.stringify(selectedImport)};`,
  `import type { ${typeNames.join(', ')}, TEntry, TResultProbe } from "./instantiation.types.ts";`, '',
  `const entry: TEntry = (...args) => sourceEntry<${typeNames.join(', ')}>(${Array.from({ length: arity }, (_, index) => `args[${index}]`).join(', ')});`,
  'const resultProbe: TResultProbe = (...args) => args[0];', 'export { entry, resultProbe };', '',
 ].join('\n');
 assert.equal(generatedEntry, expectedEntry);
 if (certificate.admission) verifyAdtAdmission(certificate.admission, directory);
 if (!certificate.accepted) return;
 assert.equal(certificate.admission.accepted, true);
 verifyRecordedGates(certificate.gates);
 verifyAdtBuild(certificate.builtImports, certificate.admission, directory);
 assert.deepEqual(certificate.schema.nodes, certificate.admission.schemaNodes);
 const entry = certificate.admission.functions.find(item => item.file === 'src/instantiation/instantiation.ts' && item.name === 'entry');
 assert.ok(entry);
 assert.deepEqual(certificate.schema.parameters, entry.parameters);
 assert.equal(certificate.schema.result, entry.result);
 const visited = new Set();
 const closed = id => {
  if (visited.has(id)) return;
  visited.add(id);
  const node = certificate.schema.nodes[id];
  assert.ok(node && node.kind !== 'variable', 'A closed certificate cannot widen an unresolved variable to its bound');
  if (node.kind === 'tuple') node.items.forEach(closed);
  if (node.kind === 'union') node.choices.forEach(closed);
  if (node.kind === 'record') node.fields.forEach(field => closed(field.schema));
 };
 entry.parameters.forEach(closed); closed(entry.result);
 assert.match(certificate.scope, /not.*universally quantified/);
};
const parametric = json(resolve(root, 'pure-adt-parametric-results.json'));
assert.equal(parametric.schemaVersion, 1);
assert.equal(hash(resolve(root, 'pure-adt-parametric.mjs')), parametric.sourceSha256);
assert.equal(hash(resolve(root, 'pure-adt-parametric-fixtures/run-focused.mjs')), parametric.runnerSha256);
assert.equal(parametric.frozenAdtSha256, adt.sourceSha256);
assert.equal(parametric.frozenScalarSha256, bridge.sourceSha256);
verifyRecordedGates(parametric.sourceGates);
assert.equal(parametric.passedCertificates, 6);
assert.equal(parametric.failedExpectations, 0);
assert.deepEqual(parametric.cases.map(item => item.name), ['singleton', 'explicit-union', 'declared-broad-output', 'owned-recursive-type', 'constraint-violation', 'callable-substitution']);
let parametricComparisons = 0;
for (const item of parametric.cases) {
 verifyClosedCertificate(item.certificate);
 if (!item.certificate.accepted) {
  if (item.name === 'constraint-violation') {
   assert.equal(item.certificate.reason, 'TYPECHECK_REJECTED_SUBSTITUTION');
   verifyRecordedGates(item.certificate.gates, [1]);
   assert.match(item.certificate.gates[0].stdout + item.certificate.gates[0].stderr, /TS2344/);
  } else {
   assert.equal(item.certificate.reason, 'DATA_OR_PURITY_REJECTED_SUBSTITUTION');
   verifyRecordedGates(item.certificate.gates);
   assert.ok(item.certificate.admission.issues.some(issue => issue.code === 'CALLABLE_DATA'));
  }
  continue;
 }
 for (const observation of item.parity) {
  verifySchemaObservation(item.certificate.schema, observation.input, observation.output);
  assert.deepEqual(observation.output, observation.compiled);
  assert.equal(observation.runtime.exitCode, 0);
  assert.deepEqual(JSON.parse(observation.runtime.stdout), observation.output);
  assert.equal(observation.runtime.stderr, '');
  parametricComparisons += 1;
 }
}
assert.equal(parametricComparisons, 6);
assert.equal(parametric.cases[0].mismatchedInputRejected, 'q1');
assert.deepEqual(parametric.cases[0].mismatchedOutputRejected, ['result', 'q1']);
assert.equal(parametric.cases[0].changedEmittedArtifactRejectedBeforeExecution, true);
assert.equal(schemaContains(parametric.cases[0].certificate.schema.nodes, parametric.cases[0].certificate.schema.parameters[0], parametric.cases[0].mismatchedInputRejected), false);
assert.equal(schemaContains(parametric.cases[0].certificate.schema.nodes, parametric.cases[0].certificate.schema.result, parametric.cases[0].mismatchedOutputRejected), false);
assert.deepEqual(parametric.cases[1].independentDomainControl.admittedInput, 'q0');
assert.deepEqual(parametric.cases[1].independentDomainControl.independentlyAdmittedOutput, ['result', 'q1']);
assert.equal(parametric.cases[1].independentDomainControl.perInputIdentityClaim, false);
assert.equal(schemaContains(parametric.cases[1].certificate.schema.nodes, parametric.cases[1].certificate.schema.parameters[0], parametric.cases[1].independentDomainControl.admittedInput), true);
assert.equal(schemaContains(parametric.cases[1].certificate.schema.nodes, parametric.cases[1].certificate.schema.result, parametric.cases[1].independentDomainControl.independentlyAdmittedOutput), true);
assert.equal(parametric.cases[2].correlationClaim, false);
assert.deepEqual(parametric.cases[2].parity[0].input, ['q0']);
assert.deepEqual(parametric.cases[2].parity[0].output, ['result', 'q1']);
assert.equal(parametric.cases[3].invalidElementRejected, true);
assert.deepEqual(parametric.selectorRejections, { unresolvedGenericAlias: true, missingSubstitution: true, unknownOwnedAlias: true });
assert.ok(parametric.limitations.some(item => /not a quantified parametricity proof/.test(item)));
record('Closed generic certificates retain original/copied/generated source correspondence, exact schemas, build hashes and six emitted/interpreted observations', {
 report: 'experiments/pure-adt-parametric-results.json', sha256: hash(resolve(root, 'pure-adt-parametric-results.json')),
 certificates: parametric.cases.length, accepted: parametric.cases.filter(item => item.certificate.accepted).length,
 comparisons: parametricComparisons, rejected: parametric.cases.filter(item => !item.certificate.accepted).map(item => ({ name: item.name, reason: item.certificate.reason })),
 scope: 'Retained evidence integrity for explicit closed substitutions. Negative decoder/mutation controls are retained assertions; no controls or TypeScript suites are rerun and no universal parametricity is inferred.',
 limitations: parametric.limitations,
});
const parametricStage = json(resolve(root, 'pure-adt-parametric-fixtures/case53-results.json'));
assert.equal(parametricStage.schemaVersion, 1);
assert.equal(parametricStage.sourceSha256, parametric.sourceSha256);
assert.equal(hash(resolve(root, 'pure-adt-parametric-fixtures/run-case53.mjs')), parametricStage.runnerSha256);
assert.equal(parametricStage.frozenAdtSha256, adt.sourceSha256);
assert.equal(parametricStage.frozenScalarSha256, bridge.sourceSha256);
verifyRecordedGates(parametricStage.sourceGates, [0, 0, 0]);
verifyAdtAdmission(parametricStage.sourceAdmission, resolve(root, parametricStage.sourceDirectory));
assert.equal(parametricStage.sourceAdmission.accepted, true);
assert.equal(parametricStage.sourceAdmission.functions.length, 31);
assert.equal(parametricStage.unresolvedOriginalPublicEntryRejected, true);
assert.equal(parametricStage.passedCertificates, 6);
assert.equal(parametricStage.failedExpectations, 0);
assert.deepEqual(parametricStage.cases.map(item => item.name), ['enqueue-source-domain', 'drain-source-domain', 'trace-source-domain', 'enqueue-q0', 'drain-q0', 'trace-nil']);
let parametricStageComparisons = 0;
for (const item of parametricStage.cases) {
 assert.equal(item.certificate.accepted, true);
 verifyClosedCertificate(item.certificate);
 assert.equal(item.certificate.provenance.originalRoot, resolve(root, parametricStage.sourceDirectory));
 assert.deepEqual(item.certificate.provenance.originalSourceHashes, parametricStage.sourceAdmission.sourceHashes);
 for (const observation of item.parity) {
  verifySchemaObservation(item.certificate.schema, observation.input, observation.output);
  assert.deepEqual(observation.output, observation.compiled);
  assert.equal(observation.runtime.exitCode, 0);
  assert.deepEqual(JSON.parse(observation.runtime.stdout), observation.output);
  assert.equal(observation.runtime.stderr, '');
  parametricStageComparisons += 1;
 }
}
assert.equal(parametricStageComparisons, 7);
assert.equal(parametricStage.compiledComparisons, parametricStageComparisons);
const stageEnqueueSingleton = parametricStage.cases.find(item => item.name === 'enqueue-q0');
const stageDrainSingleton = parametricStage.cases.find(item => item.name === 'drain-q0');
assert.equal(stageEnqueueSingleton.mismatchedInputRejected, 'q1');
assert.equal(stageEnqueueSingleton.mismatchedResultRejected[1][1], 'q1');
assert.equal(stageDrainSingleton.mismatchedInputQueueRejected, 'q1');
assert.equal(stageDrainSingleton.mismatchedResultRejected[1][1][0], 'q1');
const stageTraceNil = parametricStage.cases.find(item => item.name === 'trace-nil');
assert.equal(stageTraceNil.nonemptyInputTraceRejected, true);
assert.equal(stageTraceNil.nonemptyResultRejected, true);
assert.deepEqual(parametricStage.unionLimitControl.independentMismatchedResultAdmitted, stageEnqueueSingleton.mismatchedResultRejected);
assert.equal(schemaContains(stageEnqueueSingleton.certificate.schema.nodes, stageEnqueueSingleton.certificate.schema.result, stageEnqueueSingleton.mismatchedResultRejected), false);
assert.equal(schemaContains(stageDrainSingleton.certificate.schema.nodes, stageDrainSingleton.certificate.schema.result, stageDrainSingleton.mismatchedResultRejected), false);
assert.equal(schemaContains(parametricStage.cases[0].certificate.schema.nodes, parametricStage.cases[0].certificate.schema.result, parametricStage.unionLimitControl.independentMismatchedResultAdmitted), true);
record('Actual generic generator stages retain six explicit closed certificates and seven emitted/interpreted observations without widening unresolved entry schemas', {
 report: 'experiments/pure-adt-parametric-fixtures/case53-results.json', sha256: hash(resolve(root, 'pure-adt-parametric-fixtures/case53-results.json')),
 originalSourceFunctions: parametricStage.sourceAdmission.functions.length, certificates: parametricStage.cases.length, comparisons: parametricStageComparisons,
 sourceCommands: parametricStage.sourceGates.map(item => ({ command: item.command, exitCode: item.exitCode })),
 scope: 'Finite explicit substitutions and retained controls; verification scaffolds are independently typechecked but not production-lint admitted. These observations do not prove parametricity or exact request identity for an instantiated union.',
 limits: parametricStage.limitations,
});
const archive = json(resolve(root, 'archive-ack.json'));
const archiveDirectory = resolve(root, 'cases/54-archive-ack');
assert.equal(archive.schemaVersion, 1);
for (const [file, expected] of Object.entries(archive.dependencyHashes)) assert.equal(hash(resolve(root, file)), expected);
assert.equal(hash(archive.source.path), archive.source.sha256);
const archiveSourceLines = text(archive.source.path).split('\n');
assert.equal(archive.source.spans.length, 4);
for (const item of archive.source.spans) {
 const excerpt = archiveSourceLines.slice(item.startLine - 1, item.endLine).join('\n') + '\n';
 assert.equal(excerpt, item.text); assert.equal(digest(excerpt), item.sha256);
}
const archiveProducer = inventoryParser.createSourceFile('archive-ack.mjs', text(resolve(root, 'archive-ack.mjs')), inventoryParser.ScriptTarget.ESNext, true);
let archiveScaffoldNode;
const findArchiveScaffold = node => {
 if (inventoryParser.isVariableDeclaration(node) && node.name.getText(archiveProducer) === 'scaffold') archiveScaffoldNode = node.initializer;
 inventoryParser.forEachChild(node, findArchiveScaffold);
};
findArchiveScaffold(archiveProducer);
assert.ok(inventoryParser.isTemplateExpression(archiveScaffoldNode));
let archiveScaffold = archiveScaffoldNode.head.text;
for (const item of archiveScaffoldNode.templateSpans) {
 assert.equal(item.expression.getText(archiveProducer), 'JSON.stringify(fixedTime)');
 archiveScaffold += JSON.stringify(archive.fixtures.fixedTime) + item.literal.text;
}
let archiveZip = archive.source.spans[2].text;
for (const [before, after] of [
 ['        entry.recorded(Number(bytes), hash.digest("hex"));', '        observe("compression-complete", entry.name);\n        entry.recorded(Number(bytes), hash.digest("hex"));'],
 ['        directory.push(central);', '        directory.push(central);\n        observe("central-built", entry.name);'],
]) { assert.equal(archiveZip.split(before).length, 2); archiveZip = archiveZip.replace(before, after); }
const expectedArchiveOracle = archiveScaffold + '\n' + archive.source.spans[0].text + '\n' + archive.source.spans[1].text + '\n' + archiveZip + '\n' + archive.source.spans[3].text + '\nexport { configure, zip, archiveEntries };\n';
assert.equal(text(resolve(archiveDirectory, 'oracle/src/oracle/oracle.ts')), expectedArchiveOracle);
assert.equal(digest(expectedArchiveOracle), archive.oracle.sourceSha256);
assert.equal(hash(resolve(archiveDirectory, 'oracle/dist/oracle/oracle.js')), archive.oracle.compiledSha256);
assert.deepEqual(archive.oracle.retainedArtifactHashes.map(item => item.file), ['src/oracle/oracle.ts', 'dist/oracle/oracle.js', 'CONFIG.pkl', 'package.json', 'tsconfig.json', 'tsconfig.build.json']);
for (const item of archive.oracle.retainedArtifactHashes) assert.equal(hash(resolve(archiveDirectory, 'oracle', item.file)), item.sha256);
verifyRecordedGates(archive.oracle.commands); verifyRecordedGates(archive.model.commands);
assert.ok(archive.oracle.commands.every(item => item.directory === 'cases/54-archive-ack/oracle'));
assert.ok(archive.model.commands.every(item => item.directory === 'cases/54-archive-ack'));
assert.equal(archive.model.admission.accepted, true);
verifyAdtAdmission(archive.model.admission, archiveDirectory);
verifyAdtBuild(archive.model.builtImports, archive.model.admission, archiveDirectory);
assert.equal(archive.model.admission.functions.length, 10);
assert.equal(archive.model.interpretedCompiledParityCalls, 115);
assert.equal(archive.model.parityRecords.length, archive.model.interpretedCompiledParityCalls);
archive.model.parityRecords.forEach((item, index) => {
 assert.equal(item.call, index + 1);
 const fn = archive.model.admission.functions.find(fn => fn.name === item.function);
 assert.ok(fn); assert.equal(item.input.length, fn.parameters.length);
 verifySchemaObservation({ parameters: fn.parameters, result: fn.result, nodes: archive.model.admission.schemaNodes }, item.input, item.interpreted);
 assert.deepEqual(item.interpreted, item.emitted);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= archive.model.admission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  assert.ok(archive.model.admission.sourceHashes.some(source => source.file === branch.file));
  const lines = text(resolve(archiveDirectory, branch.file)).split('\n');
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
});
const archiveFixtures = new Map(archive.fixtures.files.map(item => [item.entryId, item]));
for (const [id, item] of archiveFixtures) assert.deepEqual(archive.fixtures.primitiveExpectations[id], {
 owner: item.owner, bytes: Buffer.byteLength(item.text, 'utf8'), digest: digest(Buffer.from(item.text, 'utf8')),
});
assert.equal(archive.fixtures.clockBoundary.epochMilliseconds, Date.parse(archive.fixtures.fixedTime));
const archiveList = value => value[0] === 'nil' ? [] : (assert.equal(value[0], 'cons'), [value[1], ...archiveList(value[2])]);
const archiveManifest = records => ({
 schema: 'swr.collection-export/1', createdAt: archive.fixtures.fixedTime, hashAlgorithm: 'sha256',
 collections: archive.fixtures.runs.map(run => ({ id: run.id, device: run.device[1], protocol: run.device[2], status: run.status,
  startedAt: run.startedAt, finishedAt: run.finishedAt, elapsedSeconds: run.elapsedSeconds,
  error: run.result[0] === false ? run.result[3] : null,
  files: records.filter(item => item[0] === run.id).map(item => ({ path: item[1], bytes: item[2], sha256: item[3] })),
 })),
});
assert.deepEqual(archive.scenarios.map(item => item.name), ['normal', 'content-failure', 'compression-failure', 'cancel-at-header', 'cancel-on-last-compressed-yield', 'cancel-at-descriptor', 'cancel-at-second-header']);
let archiveTransitions = 0;
for (const scenario of archive.scenarios) {
 assert.deepEqual(scenario.model.transitions.map(item => item.event), scenario.observed.events);
 let live = ['ready', ['nil']]; const records = [];
 for (const transition of scenario.model.transitions) {
  assert.deepEqual(transition.before, live);
  const { event, before, after } = transition;
  const phase = { entry: ['ready', 'contents'], 'compression-complete': ['contents', 'measured'], 'record-file': ['measured', 'recorded'], descriptor: ['recorded', 'descriptor'], 'central-built': ['descriptor', 'central'], 'owner-resume': ['central', 'ready'] }[event.kind];
  if (phase) { assert.equal(before[0], phase[0]); assert.equal(after[0], phase[1]); }
  if (event.kind === 'record-file') {
   assert.equal(before[1][2], event.id);
   const expectation = event.id === 'manifest.json'
    ? (() => { const body = JSON.stringify(archiveManifest(records), null, 2) + '\n'; return { bytes: Buffer.byteLength(body), digest: digest(Buffer.from(body)) }; })()
    : archive.fixtures.primitiveExpectations[event.id];
   assert.equal(event.bytes, expectation.bytes); assert.equal(event.digest, expectation.digest);
   if (event.id !== 'manifest.json') records.push([expectation.owner, event.id, event.bytes, event.digest]);
  }
  if (event.kind === 'cancel' || event.kind === 'failure') {
   assert.equal(after[0], event.kind === 'cancel' ? 'stopped' : 'failed');
   if (event.kind === 'failure') assert.equal(after[1], event.error);
   assert.deepEqual(archiveList(after.at(-1)), records);
  } else {
   if (!phase) assert.deepEqual(after, before);
   live = after;
   assert.deepEqual(archiveList(live.at(-1)), records);
  }
  archiveTransitions += 1;
 }
 assert.deepEqual(scenario.model.finalLiveState, live); assert.deepEqual(scenario.model.records, records);
 const expectedCount = scenario.name === 'normal' ? 3 : ['cancel-at-descriptor', 'cancel-at-second-header'].includes(scenario.name) ? 1 : 0;
 assert.equal(records.length, expectedCount);
 assert.equal(scenario.observed.error, scenario.name === 'content-failure' ? 'fixture-content-failure' : scenario.name === 'compression-failure' ? 'fixture-compression-failure' : null);
 assert.equal(scenario.observed.cancelled, scenario.name.startsWith('cancel-'));
 if (scenario.name === 'normal') {
  assert.deepEqual(scenario.model.manifest, archiveManifest(records));
  assert.equal(scenario.observed.manifestText, JSON.stringify(scenario.model.manifest, null, 2) + '\n');
  assert.deepEqual(scenario.observed.events.filter(item => item.kind === 'directory-output').map(item => item.id), [...archiveFixtures.keys(), 'manifest.json']);
 } else assert.equal(scenario.observed.manifestText, '');
}
assert.equal(archive.restrictions.wrongEntryRejected[0], 'wrong-entry');
for (const key of ['earlyAckRejected', 'repeatedCurrentStateAckRejected', 'nextEntryBeforeCentralRejected', 'oldImmutableStateCanBeReplayed']) assert.equal(archive.restrictions[key], true);
assert.deepEqual(archive.restrictions.legacyEscapingCallbacks.manifest.collections.map(item => item.files.map(file => file.sha256)), [['before-resume', 'after-resume'], ['other-run']]);
assert.ok(archive.limits.some(item => /no linear ownership/.test(item)));
record('Archive acknowledgement evidence retains exact SWR extraction, two instrumentation edits, compiled hashes and seven ordered observation traces', {
 report: 'experiments/archive-ack.json', sha256: hash(resolve(root, 'archive-ack.json')), sourceSpans: archive.source.spans.length,
 scaffoldSha256: digest(archiveScaffold), admittedFunctions: archive.model.admission.functions.length, scenarios: archive.scenarios.length,
 retainedTransitions: archiveTransitions, retainedParityCalls: archive.model.parityRecords.length,
 scope: 'Artifact integrity, exact extraction/scaffold/configuration correspondence, retained event/state consistency and 115 individually retained interpreted/emitted equality records. No source or runtime suite is replayed; primitive operation and telemetry contracts remain assumptions.',
 limits: archive.limits,
});
const composition = json(resolve(root, 'generator-composition-report.json'));
const compositionDirectory = resolve(root, 'cases/55-generator-composition');
const compositionResults = resolve(root, 'results/55-generator-composition');
assert.equal(composition.schemaVersion, 1);
for (const item of [...composition.artifacts, ...composition.resultFiles]) assert.equal(hash(item.path), item.sha256);
assert.deepEqual(composition.childProvenance, json(resolve(compositionDirectory, 'child-provenance.json')));
for (const item of composition.childProvenance) {
 const original = readFileSync(item.originalPath); const copy = readFileSync(item.copyPath);
 assert.equal(digest(original), item.originalSha256); assert.equal(original.length, item.originalBytes);
 assert.equal(digest(copy), item.copySha256);
 const prefix = original.subarray(0, item.prefixBytes ?? item.originalBytes);
 if (item.prefixSha256) assert.equal(digest(prefix), item.prefixSha256);
 assert.ok(copy.subarray(0, prefix.length).equals(prefix));
 assert.equal(copy.subarray(prefix.length).toString('utf8'), item.scaffold);
 assert.equal(digest(item.scaffold), item.scaffoldSha256);
}
const compositionStatus = json(resolve(compositionResults, 'status.json'));
const compositionEvidence = json(resolve(compositionResults, 'composition-results.json'));
const compositionAdmission = json(resolve(compositionResults, 'source-admission.json'));
assert.deepEqual(composition.officialCommands, compositionStatus.commands);
assert.deepEqual(compositionStatus.commands.map(item => item.status), [0, 1, 0, 0]);
assert.ok(compositionStatus.commands.every(item => item.signal === null && item.error === null));
assert.deepEqual(compositionEvidence.admission, compositionAdmission);
assert.equal(compositionAdmission.accepted, true);
verifyAdtAdmission(compositionAdmission, compositionDirectory);
verifyAdtBuild(compositionEvidence.builtImports, compositionAdmission, compositionDirectory);
assert.equal(compositionAdmission.functions.length, 45); assert.equal(compositionAdmission.sourceHashes.length, 4);
assert.deepEqual(composition.checker, compositionEvidence.checker);
assert.equal(hash(composition.checker.path), adt.sourceSha256);
assert.equal(composition.checker.sha256Before, adt.sourceSha256); assert.equal(composition.checker.sha256After, adt.sourceSha256);
for (const item of compositionStatus.sourceFiles) assert.equal(hash(resolve(compositionDirectory, item.path)), item.sha256);
const compositionTraces = json(resolve(compositionResults, 'all-traces.json'));
const compositionCalls = json(resolve(compositionResults, 'admission-calls.json'));
assert.equal(compositionTraces.length, 298); assert.equal(compositionCalls.length, 2684);
const compositionNames = new Set(compositionTraces.map(item => item.scenario.name));
assert.equal(compositionNames.size, compositionTraces.length);
for (const item of compositionTraces) {
 assert.equal(item.equal, true); assert.deepEqual(item.model, item.native);
 assert.equal(item.model.boundaries.length, item.scenario.requests.length);
 assert.equal(item.model.prelude.length, item.scenario.prelude.length);
 assert.equal(item.model.postChild.length, item.scenario.postChild.length);
}
for (const item of compositionCalls) {
 assert.ok(compositionNames.has(item.scenario));
 const file = item.module === 'composition' ? 'src/composition/composition.ts' : 'src/child/generator.ts';
 assert.ok(['composition', 'child'].includes(item.module));
 const fn = compositionAdmission.functions.find(fn => fn.file === file && fn.name === item.name);
 assert.ok(fn); assert.equal(item.input.length, fn.parameters.length);
 verifySchemaObservation({ parameters: fn.parameters, result: fn.result, nodes: compositionAdmission.schemaNodes }, item.input, item.interpreted);
 assert.equal(item.equal, true); assert.deepEqual(item.interpreted, item.emitted);
 assert.ok(item.steps > 0 && item.steps <= compositionAdmission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  assert.ok(compositionAdmission.sourceHashes.some(source => source.file === branch.file));
  const lines = text(resolve(compositionDirectory, branch.file)).split('\n');
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
}
assert.deepEqual(composition.result, { scenarios: 298, namedScenarios: 28, boundedScenarios: 270, nativeEqual: 298, decodedInterpretedEmittedCalls: 2684, equalCalls: 2684, modelOwnedFiles: 4, admittedFunctions: 45, admissionAccepted: true, maxInterpreterSteps: Math.max(...compositionCalls.map(item => item.steps)) });
assert.equal(compositionEvidence.scenarios, 298); assert.equal(compositionEvidence.equalScenarios, 298);
assert.equal(compositionEvidence.stageCalls, 2684); assert.equal(compositionEvidence.equalStageCalls, 2684);
const compositionDiscriminators = new Map([
 ['delegate-return-then-next-reaches-after', value => value.boundaries[2].outcome[2] === 'after' && value.boundaries[2].events.at(-1)[1] === 'stop-a'],
 ['delegate-return-done-skips-after', value => value.boundaries[2].outcome[2] === 'stop-b' && value.boundaries[2].outcome[3] === true && !value.boundaries.at(-1).events.some(item => item[0] === 'after-delegate')],
 ['consumer-close-does-not-drain-finally', value => value.boundaries[1].outcome[3] === true && value.boundaries[1].childTrace.at(-1)[0] === 'finally-enter' && value.postChild[0].childTrace.at(-1)[0] === 'finally-exit' && value.boundaries[1].events.filter(item => item[0] === 'protocol' && item[1] === 'return').length === 1 && value.boundaries[1].events.at(-1)[3] === 'zero'],
 ['consume-close-rejection-versus-throw', value => value.boundaries[1].outcome[1] === 'rejected' && value.boundaries[1].outcome[2] === 'boom-a'],
 ['consumer-body-throw-reject-return', value => value.boundaries[1].outcome[2] === 'boom-a'],
 ['consume-close-rejection-versus-return', value => value.boundaries[1].outcome[2] === 'close-failure'],
 ['consumer-break-reject-return', value => value.boundaries[1].outcome[2] === 'close-failure' && !value.boundaries[1].events.some(item => item[0] === 'after-consume')],
 ['consume-child-next-failure', value => value.boundaries[0].outcome[2] === 'boom-a' && !value.boundaries.at(-1).events.some(item => item[0] === 'protocol' && item[1] === 'return')],
]);
assert.deepEqual(composition.discriminators.map(item => item.scenario), [...compositionDiscriminators.keys()]);
for (const item of composition.discriminators) {
 const trace = compositionTraces.find(trace => trace.scenario.name === item.scenario);
 assert.deepEqual(item.observed, trace.model); assert.equal(item.verified, true);
 assert.ok(compositionDiscriminators.get(item.scenario)(trace.model));
}
for (const item of composition.corpusMotivation) {
 assert.equal(hash(item.path), item.fileSha256);
 const excerpt = text(item.path).split(/(?<=\n)/).slice(item.startLine - 1, item.endLine).join('');
 assert.equal(digest(excerpt), item.spanSha256); assert.equal(excerpt.trimEnd(), item.excerpt);
}
assert.deepEqual(composition.limitations, compositionEvidence.limitations);
assert.equal(composition.observations, compositionEvidence.observations);
assert.equal(composition.protocolControlFixture, compositionEvidence.protocolFixture);
assert.equal(composition.productionLint.accepted, false); assert.equal(composition.productionLint.exit, 1);
assert.equal(Number(text(resolve(compositionResults, 'lint.stdout.txt')).match(/(\d+) finding\(s\)/)?.[1]), composition.productionLint.findings);
record('Generator composition retains unchanged child source prefixes, owned-graph admission, 2684 call equalities and 298 native scenario comparisons', {
 report: 'experiments/generator-composition-report.json', sha256: hash(resolve(root, 'generator-composition-report.json')),
 files: compositionAdmission.sourceHashes.length, functions: compositionAdmission.functions.length, scenarios: compositionTraces.length,
 calls: compositionCalls.length, discriminators: composition.discriminators.length, productionLint: composition.productionLint,
 scope: 'Retained source/build/scaffold integrity and equality-record checks; no fresh compiler/runtime replay or proof for arbitrary generators, scheduler observations or the SWR corpus.',
 observations: composition.observations, limitations: composition.limitations,
});
const flow = json(resolve(root, 'generator-flow-report.json'));
const flowDirectory = resolve(root, flow.fixture);
const flowResults = resolve(root, 'results/53-generator-flow');
assert.equal(flow.schemaVersion, 1);
for (const item of [...flow.retainedImplementationFiles, ...flow.retainedEvidence]) assert.equal(hash(resolve(root, item.path)), item.sha256);
for (const item of [flow.representation.phaseMapping, flow.productionGrammar.finalLint, flow.sourceAdmission.evidence, flow.sourceAdmission.allCalls, flow.reorderingCounterexample.evidence]) assert.equal(hash(resolve(root, item.path)), item.sha256);
const flowStatus = json(resolve(flowResults, 'status.json'));
assert.deepEqual(flowStatus.commands.slice(0, 3).map(item => item.command), ['check', 'build', 'lint']);
assert.ok(flowStatus.commands.slice(0, 4).every(item => item.status === 0 && item.signal === null && item.cwd === flowDirectory));
assert.equal(text(resolve(root, flow.productionGrammar.finalLint.path)).trim(), 'lint: no findings');
const flowAdmissionStatus = json(resolve(flowResults, 'admission-status.json'));
assert.equal(flowAdmissionStatus.status, 0); assert.equal(flowAdmissionStatus.signal, null);
const flowAdmission = json(resolve(root, flow.sourceAdmission.evidence.path));
assert.deepEqual(flowAdmission.admission, parametricStage.sourceAdmission);
verifyAdtAdmission(flowAdmission.admission, flowDirectory);
verifyAdtBuild(flowAdmission.builtImports, flowAdmission.admission, flowDirectory);
for (const item of flowAdmission.sourceAndEmittedFiles) assert.equal(hash(resolve(flowDirectory, item.path)), item.sha256);
assert.deepEqual(flowAdmission.hashesBefore, { checker: adt.sourceSha256, adapter: parametric.sourceSha256 });
assert.deepEqual(flowAdmission.hashesAfter, flowAdmission.hashesBefore);
assert.deepEqual(flow.sourceAdmission.hashesBefore, flowAdmission.hashesBefore);
assert.deepEqual(flow.sourceAdmission.hashesAfter, flowAdmission.hashesAfter);
for (const key of ['checkerAndAdapterUnchanged', 'originalHashesUnchanged', 'snapshotHashesUnchanged']) {
 assert.equal(flowAdmission[key], true); assert.equal(flow.sourceAdmission[key], true);
}
assert.deepEqual(flow.sourceAdmission.sourceHashes, flowAdmission.admission.sourceHashes);
assert.deepEqual(flow.sourceAdmission.resourcePolicy, flowAdmission.admission.resourcePolicy);
assert.deepEqual(flow.sourceAdmission.recursiveCertificates, flowAdmission.admission.functions.filter(item => item.recursiveEdges.length).map(item => ({ name: item.name, decreasingSlot: item.decreasingSlot, recursiveEdges: item.recursiveEdges })));
assert.deepEqual(Object.keys(flowAdmission.certificates), ['enqueue', 'drain', 'trace']);
for (const [name, certificate] of Object.entries(flowAdmission.certificates)) {
 verifyClosedCertificate(certificate);
 assert.equal(certificate.provenance.originalRoot, flowDirectory);
 assert.equal(certificate.provenance.exportName, name);
 assert.deepEqual(certificate.provenance.originalSourceHashes, flowAdmission.admission.sourceHashes);
 assert.deepEqual(flowAdmission.builtSnapshots[name], certificate.builtImports);
}
assert.deepEqual(flow.sourceAdmission.certificates, Object.entries(flowAdmission.certificates).map(([name, item]) => ({ name, certificate: item.certificate, accepted: true })));
const flowTraces = json(resolve(flowResults, 'all-traces.json'));
const flowCorrespondence = json(resolve(flowResults, 'correspondence.json'));
assert.equal(flowTraces.length, 72);
const flowNames = new Set(flowTraces.map(item => item.scenario.name));
assert.equal(flowNames.size, flowTraces.length);
for (const item of flowTraces) {
 assert.equal(item.equal, true); assert.equal(item.oldEqual, true); assert.equal(item.old51Equal, true);
 assert.deepEqual(item.model, item.native); assert.deepEqual(item.model, item.previous); assert.deepEqual(item.model, item.previous51);
 const earlier = invariantTraces.find(trace => trace.scenario.name === item.scenario.name);
 assert.deepEqual(item.scenario, earlier.scenario); assert.deepEqual(item.previous51, earlier.model);
}
for (const item of flowCorrespondence.sourceFiles) assert.equal(hash(resolve(flowDirectory, item.path)), item.sha256);
for (const key of ['cases', 'equalCases', 'old51EqualCases', 'oldModelEqualCases']) assert.equal(flowCorrespondence[key], 72);
assert.equal(flowCorrespondence.failures, 0); assert.deepEqual(flowCorrespondence.failingEvidence, []);
assert.deepEqual(flowCorrespondence.namedEvidence, flowTraces.slice(0, flowCorrespondence.namedCases));
assert.equal(flowCorrespondence.namedCases + flowCorrespondence.generatedCases, flowTraces.length);
assert.equal(flowAdmission.scenarioEvidence.length, 72);
assert.deepEqual(flowAdmission.scenarioEvidence.map(item => item.scenario).sort(), [...flowNames].sort());
assert.ok(flowAdmission.scenarioEvidence.every(item => item.nativeEqual && item.old48Equal && item.old51Equal && item.modelEqual));
for (const key of ['scenarios', 'nativeEqualScenarios', 'old48EqualScenarios', 'old51EqualScenarios', 'modelEqualScenarios']) assert.equal(flowAdmission[key], 72);
const flowCalls = json(resolve(root, flow.sourceAdmission.allCalls.path));
assert.equal(flowCalls.length, 742);
const flowCallCounts = {};
for (const item of flowCalls) {
 assert.ok(flowNames.has(item.scenario));
 const certificate = flowAdmission.certificates[item.name]; assert.ok(certificate);
 verifySchemaObservation(certificate.schema, item.input, item.interpreted);
 assert.equal(item.input.length, certificate.schema.parameters.length);
 assert.equal(item.equal, true); assert.deepEqual(item.interpreted, item.emitted);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= certificate.admission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  assert.ok(certificate.admission.sourceHashes.some(source => source.file === branch.file));
  const lines = text(resolve(root, certificate.certificate, branch.file)).split('\n');
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
 flowCallCounts[item.name] = (flowCallCounts[item.name] ?? 0) + 1;
}
assert.deepEqual(flowCallCounts, { trace: 372, enqueue: 220, drain: 150 });
assert.deepEqual(flow.sourceAdmission.callCounts, flowCallCounts);
assert.equal(flowAdmission.calls, 742); assert.equal(flowAdmission.equalCalls, 742);
assert.equal(Math.max(...flowCalls.map(item => item.steps)), flowAdmission.maxInterpreterSteps);
assert.equal(flow.sourceAdmission.maximumInterpreterStepsObserved, flowAdmission.maxInterpreterSteps);
const flowProvenance = flow.behavioralComparison.harnessProvenance;
assert.equal(hash(resolve(flowDirectory, flowProvenance.source)), flowProvenance.sourceSha256);
assert.equal(hash(resolve(flowDirectory, 'native-oracle.mjs')), flowProvenance.oracleSha256);
assert.equal(hash(resolve(invariantDirectory, 'native-oracle.mjs')), flowProvenance.oracleSha256);
assert.equal(hash(resolve(invariantResults, 'all-traces.json')), flowProvenance.old51TracesSha256);
assert.equal(digest(scenarioBlock(resolve(flowDirectory, flowProvenance.source))), flowProvenance.scenarioSourceSha256);
const flowVerifier = text(resolve(flowDirectory, 'verify-generator.mjs'));
const flowScenarioStart = flowVerifier.indexOf('const next =');
const flowScenarioEnd = flowVerifier.indexOf('const saved51 =', flowScenarioStart);
assert.ok(flowScenarioStart >= 0 && flowScenarioEnd > flowScenarioStart);
assert.equal(digest(flowVerifier.slice(flowScenarioStart, flowScenarioEnd)), flowProvenance.scenarioSourceSha256);
const flowVariants = json(resolve(flowResults, 'variant-results.json'));
assert.equal(flowVariants.allMatched, true);
assert.equal(flow.compilerEvidence.fixtures.length, 21);
assert.equal(flow.compilerEvidence.fixtures.filter(item => item.expectedPass).length, 4);
for (const fixture of flow.compilerEvidence.fixtures) {
 for (const item of [...fixture.files, fixture.stdout, fixture.stderr]) assert.equal(hash(resolve(root, item.path)), item.sha256);
 const variant = flowVariants.variants.find(item => item.name === fixture.name);
 assert.ok(variant); assert.equal(variant.command, 'check'); assert.equal(variant.signal, null);
 assert.equal(variant.status, fixture.exit); assert.equal(fixture.exit, fixture.expectedPass ? 0 : 1);
 assert.equal(variant.matched, true); assert.equal(fixture.matched, true); assert.equal(variant.expectedPass, fixture.expectedPass);
 assert.deepEqual(variant.extra, fixture.extra);
 if (!fixture.expectedPass) assert.match(text(resolve(root, fixture.stdout.path)) + text(resolve(root, fixture.stderr.path)), /error TS\d+:/);
}
const flowReordering = json(resolve(root, flow.reorderingCounterexample.evidence.path));
for (const item of flowReordering.files) assert.equal(hash(item.path), item.sha256);
assert.deepEqual(flowReordering.original, flowReordering.native); assert.notDeepEqual(flowReordering.reordered, flowReordering.native);
assert.deepEqual(flowReordering.originalIds, ['q0', 'q1', 'q2']); assert.deepEqual(flowReordering.reorderedIds, ['q0', 'q2', 'q1']);
assert.deepEqual(flowReordering.original.batches[0].outcomes.map(item => item[0]), flowReordering.originalIds);
assert.deepEqual(flowReordering.reordered.batches[0].outcomes.map(item => item[0]), flowReordering.reorderedIds);
assert.equal(flowReordering.originalEqual, true); assert.equal(flowReordering.reorderedEqual, false);
assert.deepEqual(flow.reorderingCounterexample.originalIds, flowReordering.originalIds); assert.deepEqual(flow.reorderingCounterexample.reorderedIds, flowReordering.reorderedIds);
const flowMutation = flowVariants.variants.find(item => item.name === '21-in-domain-reordering');
assert.equal(flowMutation.status, 0); assert.deepEqual(flowMutation.extra.map(item => [item.command, item.status]), [['build', 0], ['lint', 0]]);
assert.equal(flow.retainedCandidates.length, 6); assert.equal(flow.minimalProbes.length, 4);
for (const item of [...flow.retainedCandidates, ...flow.minimalProbes]) {
 for (const file of item.files) assert.equal(hash(resolve(root, file.path)), file.sha256);
 const statusPath = item.files.find(file => file.path.endsWith('/status.json'));
 assert.ok(statusPath); assert.deepEqual(json(resolve(root, statusPath.path)), item.status);
 if (item.status.hashes) for (const source of item.status.hashes) assert.equal(hash(resolve(dirname(resolve(root, statusPath.path)), source.path)), source.sha256);
}
assert.match(text(resolve(flowResults, '03-contextual-locals/lint.stderr.txt')), /TypeError:/);
assert.equal(text(resolve(flowResults, '04-settlement-composition/lint.stderr.txt')), '');
assert.match(text(resolve(flowResults, '04-settlement-composition/lint.stdout.txt')), /nested call in argument position/);
assert.match(text(resolve(flowResults, 'probes/04-conditional-inference/lint.stderr.txt')), /TypeError:/);
assert.deepEqual(flow.results, {
 officialCheckExit: 0, officialBuildExit: 0, officialLintExit: 0, productionLintFindings: 0,
 nativeCases: 72, nativeMatches: 72, old48Matches: 72, old51Matches: 72,
 compilerFixtures: 21, compilerPositiveControls: 4, compilerRejectionControls: 17, compilerExpectationsMatched: true,
 researchSourceAccepted: true, ownedFunctionsChecked: 31, closedCorpusCertificates: 3, publicStageCalls: 742, interpretedEmittedMatches: 742,
 admittedNativeMatches: 72, admittedOld48Matches: 72, admittedOld51Matches: 72, admissionProcessExit: 0,
 reorderingCurrentLintExit: 0, reorderingMatchesNative: false,
});
record('Generic generator flow retains complete current-policy admission, 742 closed-instance call comparisons, 72 native scenarios and a policy-accepted FIFO counterexample', {
 report: 'experiments/generator-flow-report.json', sha256: hash(resolve(root, 'generator-flow-report.json')),
 sourceFunctions: 31, certificates: 3, calls: flowCalls.length, scenarios: flowTraces.length, compilerControls: 21,
 retainedCandidates: flow.retainedCandidates.length, minimalProbes: flow.minimalProbes.length,
 counterexample: { originalIds: flowReordering.originalIds, reorderedIds: flowReordering.reorderedIds, currentLintAccepted: true, nativeEqual: false },
 scope: 'Retained source/build/scaffold/hash and observation correspondence only; actual generic function types constrain ID-set membership and phase ranges but do not force FIFO, per-request value identity or unique implementations. Recorded lint crashes remain tool failures, not grammar rejections.',
 limits: flow.limits,
});
const dispatchSource = json(resolve(root, 'dispatch-source-report.json'));
const dispatchDirectory = resolve(root, dispatchSource.fixture);
const dispatchResults = resolve(root, 'results/56-dispatch-source');
assert.equal(dispatchSource.schemaVersion, 1); assert.equal(dispatchSource.fatal, null);
for (const file of [...dispatchSource.retainedEvidence.artifacts, ...dispatchSource.retainedEvidence.resultFiles,
 ...dispatchSource.frozenBaseline.files, dispatchSource.frozenBaseline.recordedTraces]) assert.equal(hash(file.path), file.sha256);
for (const dependency of [dispatchSource.checker, dispatchSource.runtimeBridge]) {
 assert.equal(hash(dependency.path), dependency.sha256Before); assert.equal(dependency.sha256Before, dependency.sha256After);
}
assert.equal(hash(dispatchSource.nativeOracle.path), dispatchSource.nativeOracle.sha256);
assert.equal(hash(dispatchSource.nativeOracle.unchangedFrom), dispatchSource.nativeOracle.sha256);
const dispatchCorpusBlock = path => {
 const body = text(path); const start = body.indexOf('const rule ='); const end = body.indexOf('const evidence =', start);
 assert.ok(start >= 0 && end > start); return body.slice(start, end);
};
assert.equal(dispatchCorpusBlock(resolve(dispatchDirectory, 'verify-dispatch.mjs')),
 dispatchCorpusBlock(resolve(root, dispatchSource.frozenBaseline.fixture, 'verify-dispatch.mjs')));
const dispatchStatus = json(resolve(dispatchResults, 'status.json'));
assert.deepEqual(dispatchStatus.commands, dispatchSource.officialCommands);
assert.deepEqual(dispatchStatus.runtimeIdentity, dispatchSource.runtimeIdentity);
assert.deepEqual(dispatchStatus.commands.map(item => [item.label, item.status]), [['check', 0], ['lint', 1], ['build', 0], ['runtime-and-admission', 0]]);
for (const item of dispatchStatus.commands) { assert.equal(item.signal, null); assert.equal(item.error, null); assert.equal(item.cwd, dispatchDirectory); }
for (const file of [...dispatchStatus.sourceFiles, ...dispatchStatus.harnessFiles.filter(item => item.path !== 'write-report.mjs')]) assert.equal(hash(resolve(dispatchDirectory, file.path)), file.sha256);
assert.equal(dispatchStatus.harnessFiles.find(item => item.path === 'write-report.mjs').sha256, dispatchSource.reportWriter.gateTimeSnapshotSha256);
assert.equal(hash(resolve(dispatchDirectory, 'write-report.mjs')), dispatchSource.reportWriter.currentSha256);
assert.equal(dispatchSource.productionLint.accepted, false); assert.equal(dispatchSource.productionLint.exit, 1);
assert.equal(dispatchSource.productionLint.findings, 40); assert.equal(dispatchSource.productionLint.selectedSourceFindings, 38);
assert.equal(dispatchSource.productionLint.preservedAttemptFindings, 2);
assert.equal(dispatchSource.productionLint.diagnostics.length, 40);
assert.equal(dispatchSource.productionLint.diagnostics.filter(item => item.file.startsWith('src/')).length, 38);
const dispatchAdmission = json(resolve(dispatchResults, 'source-admission.json'));
const dispatchBuilt = json(resolve(dispatchResults, 'built-imports.json'));
verifyAdtAdmission(dispatchAdmission, dispatchDirectory); verifyAdtBuild(dispatchBuilt, dispatchAdmission, dispatchDirectory);
assert.equal(dispatchAdmission.accepted, true); assert.equal(dispatchAdmission.functions.length, 25);
assert.equal(dispatchAdmission.sourceHashes.length, 2);
const dispatchLinks = json(resolve(dispatchResults, 'schema-links.json'));
assert.equal(Object.keys(dispatchLinks.schemas).length, 2); assert.equal(Object.keys(dispatchLinks.sourceHashSets).length, 1);
for (const [sha, hashes] of Object.entries(dispatchLinks.sourceHashSets)) {
 assert.equal(digest(JSON.stringify(hashes)), sha); assert.deepEqual(hashes, dispatchAdmission.sourceHashes);
}
for (const [sha, schema] of Object.entries(dispatchLinks.schemas)) {
 assert.equal(digest(JSON.stringify(schema)), sha); assert.deepEqual(schema.nodes, dispatchAdmission.schemaNodes);
 assert.ok(dispatchAdmission.functions.some(item => ['begin', 'step'].includes(item.name)
  && JSON.stringify(item.parameters) === JSON.stringify(schema.parameters) && item.result === schema.result));
}
const dispatchCalls = text(resolve(dispatchResults, 'admission-calls.jsonl')).trimEnd().split('\n').map(line => JSON.parse(line));
const dispatchTraces = json(resolve(dispatchResults, 'all-traces.json'));
const dispatchBaseline = json(dispatchSource.frozenBaseline.recordedTraces.path);
assert.equal(dispatchCalls.length, 12288); assert.equal(dispatchTraces.length, 1329);
assert.deepEqual(dispatchTraces.map(item => item.scenario), dispatchBaseline.map(item => item.scenario));
assert.equal(digest(JSON.stringify(dispatchTraces.map(item => item.scenario))), dispatchSource.frozenBaseline.scenarioJsonSha256);
const dispatchLines = new Map(dispatchAdmission.sourceHashes.map(item => [item.file, text(resolve(dispatchDirectory, item.file)).split('\n')]));
for (const [index, item] of dispatchCalls.entries()) {
 assert.equal(item.id, index); assert.equal(item.status, 'equal'); assert.equal(item.equal, true);
 assert.deepEqual(item.input, JSON.parse(item.ingressText)); assert.deepEqual(item.interpreted, item.emitted);
 assert.equal(item.decodedInputDeepFrozen, true); assert.equal(item.interpretedOutputDeepFrozen, true);
 assert.deepEqual(item.entry, { file: 'src/dispatch/dispatch.ts', name: item.name });
 const schema = dispatchLinks.schemas[item.schemaSha256]; assert.ok(schema);
 assert.ok(dispatchLinks.sourceHashSets[item.sourceHashesSha256]);
 const fn = dispatchAdmission.functions.find(fn => fn.file === item.entry.file && fn.name === item.name); assert.ok(fn);
 assert.deepEqual(schema.parameters, fn.parameters); assert.equal(schema.result, fn.result);
 verifySchemaObservation(schema, item.input, item.interpreted);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= dispatchAdmission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  const lines = dispatchLines.get(branch.file); assert.ok(lines);
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
}
const dispatchList = values => values.length === 0 ? ['nil'] : ['cons', values[0], dispatchList(values.slice(1))];
let dispatchCallCursor = 0;
for (const [index, item] of dispatchTraces.entries()) {
 const baseline = dispatchBaseline[index];
 assert.equal(item.status, 'equal');
 for (const key of ['equal', 'baselineEqual', 'baselineOracleEqual', 'baselineTransitionCountEqual']) assert.equal(item[key], true);
 assert.deepEqual(item.model, item.oracle); assert.deepEqual(item.model, baseline.model); assert.deepEqual(item.oracle, baseline.oracle);
 assert.equal(item.transitions, baseline.transitions); assert.equal(item.baselineTransitions, baseline.transitions);
 assert.equal(item.calls.first, dispatchCallCursor); assert.equal(item.calls.count, item.transitions + 2);
 const calls = dispatchCalls.slice(item.calls.first, item.calls.first + item.calls.count);
 assert.ok(calls.every(call => call.scenario === item.scenario.name));
 const encoded = [dispatchList(item.scenario.initial), dispatchList(item.scenario.rules.map(rule => [rule.id, rule.listener, rule.event, dispatchList(rule.actions)])), item.scenario.event];
 assert.equal(calls[0].name, 'begin'); assert.equal(calls[0].transition, -1); assert.deepEqual(calls[0].input, [encoded]);
 let state = calls[0].interpreted;
 for (const [offset, call] of calls.slice(1).entries()) {
  assert.equal(call.name, 'step'); assert.equal(call.transition, offset); assert.deepEqual(call.input, [encoded, state]);
  assert.equal(call.interpreted[0], offset === item.transitions ? 'done' : 'step');
  if (offset === item.transitions) assert.deepEqual(call.interpreted[1], state);
  else state = call.interpreted[1];
 }
 assert.deepEqual(item.model, { trace: archiveList(state[3]), listeners: archiveList(state[0]).filter(slot => slot[1]).map(slot => slot[0]), used: archiveList(state[2]).sort() });
 dispatchCallCursor += calls.length;
}
assert.equal(dispatchCallCursor, dispatchCalls.length);
assert.deepEqual(dispatchSource.namedEvidence, dispatchTraces.slice(0, 15));
assert.equal(Math.max(...dispatchCalls.map(item => item.steps)), 679); assert.equal(Math.max(...dispatchTraces.map(item => item.transitions)), 21);
assert.deepEqual(dispatchSource.result, {
 cases: 1329, namedCases: 15, generatedCases: 1314, nativeEqualCases: 1329, frozen47EqualCases: 1329,
 frozen47OracleEqualCases: 1329, frozen47TransitionCountEqualCases: 1329, calls: 12288, equalCalls: 12288,
 failedCallRecords: 0, failures: 0, resourceLimitedCases: 0, maxTransitions: 21, maxInterpreterSteps: 679,
 sourceAdmitted: true, admittedFunctions: 25, sourceFiles: 2, schemaLinks: 2,
});
for (const item of [dispatchSource.typeControls, dispatchSource.workControls]) {
 assert.equal(hash(item.path), item.sha256); assert.deepEqual(json(item.path), item.result);
}
const dispatchTypes = dispatchSource.typeControls.result;
assert.equal(hash(resolve(dispatchDirectory, 'verify-types.mjs')), dispatchTypes.runnerSha256);
assert.equal(dispatchTypes.cases.length, 11); assert.equal(dispatchTypes.passed, 11); assert.equal(dispatchTypes.failed, 0);
assert.equal(dispatchTypes.cases.filter(item => item.expectedAccepted).length, 4);
assert.deepEqual(dispatchTypes.cases.map(item => [item.name, item.type, item.expectedAccepted]), [
 ['done-empty', 'TDoneTransition', true], ['step-can-finish', 'TStepTransition', true],
 ['pending-callback', 'TPendingCallbackFrame', true], ['active-dispatch', 'TActiveState', true],
 ['done-with-active-stack', 'TDoneTransition', false], ['active-with-empty-stack', 'TActiveState', false],
 ['dispatch-with-callback-payload', 'TDispatchFrame', false], ['callback-state-with-dispatch-frame', 'TCallbackState', false],
 ['pending-with-empty-actions', 'TPendingCallbackFrame', false], ['empty-with-pending-actions', 'TEmptyCallbackFrame', false],
 ['callback-with-unknown-action', 'TCallbackFrame', false],
]);
assert.equal(new Set(dispatchTypes.cases.map(item => item.project)).size, dispatchTypes.cases.length);
assert.deepEqual(dispatchTypes.sourceFiles, dispatchAdmission.sourceHashes.map(item => ({ path: item.file, sha256: item.sha256 })));
for (const item of dispatchTypes.cases) {
 assert.equal(item.accepted, item.expectedAccepted); verifyRecordedGates([item.gate], [item.expectedAccepted ? 0 : 1]);
 for (const file of item.sourceFiles) assert.equal(hash(resolve(dispatchDirectory, item.project, file.path)), file.sha256);
 for (const source of dispatchAdmission.sourceHashes) assert.equal(item.sourceFiles.find(file => file.path === source.file)?.sha256, source.sha256);
 if (!item.expectedAccepted) assert.match(item.gate.stdout + item.gate.stderr, /error TS\d+:/);
}
const dispatchWork = dispatchSource.workControls.result;
assert.equal(hash(resolve(dispatchDirectory, 'verify-work.mjs')), dispatchWork.runnerSha256);
verifyAdtAdmission(dispatchWork.selectedAdmission, dispatchDirectory);
verifyAdtAdmission(dispatchWork.nonselectedAdmission, resolve(dispatchDirectory, 'attempts/eager-fold'));
assert.equal(dispatchWork.nonselectedAdmission.accepted, true);
assert.deepEqual(dispatchWork.selectedAdmission, dispatchAdmission); verifyRecordedGates([dispatchWork.nonselectedCheck], [0]);
assert.equal(dispatchWork.cases.length, 2);
const dispatchStep = dispatchAdmission.functions.find(item => item.name === 'step');
for (const item of dispatchWork.cases) {
 assert.equal(item.selected.status, 'returned'); assert.deepEqual(item.selected.input, JSON.parse(item.ingress));
 verifySchemaObservation({ parameters: dispatchStep.parameters, result: dispatchStep.result, nodes: dispatchAdmission.schemaNodes }, item.selected.input, item.selected.output);
}
assert.deepEqual(dispatchWork.cases[0].selected.output, dispatchWork.cases[0].nonselected.output);
assert.equal(dispatchWork.cases[0].nonselected.status, 'returned');
assert.deepEqual(dispatchWork.cases[0].nonselected.input, JSON.parse(dispatchWork.cases[0].ingress));
const dispatchEagerStep = dispatchWork.nonselectedAdmission.functions.find(item => item.name === 'step');
verifySchemaObservation({ parameters: dispatchEagerStep.parameters, result: dispatchEagerStep.result, nodes: dispatchWork.nonselectedAdmission.schemaNodes }, dispatchWork.cases[0].nonselected.input, dispatchWork.cases[0].nonselected.output);
assert.equal(dispatchWork.cases[0].selected.steps, 113); assert.equal(dispatchWork.cases[0].nonselected.steps, 6254);
assert.equal(dispatchWork.cases[1].selected.steps, 3109); assert.equal(dispatchWork.cases[1].nonselected.status, 'resource-limit');
assert.equal(dispatchWork.cases[1].nonselected.code, 'RESOURCE_LIMIT');
assert.ok(dispatchSource.limits.some(item => item.includes('no universal equivalence')));
assert.ok(dispatchSource.limits.some(item => item.includes('no arbitrary host callbacks')));
record('Source-admitted live dispatch retains 1,329 native scenarios, 12,288 decoded/interpreted/emitted calls and distinct type/resource controls', {
 report: 'experiments/dispatch-source-report.json', sha256: hash(resolve(root, 'dispatch-source-report.json')),
 functions: dispatchAdmission.functions.length, scenarios: dispatchTraces.length, calls: dispatchCalls.length,
 compilerControls: dispatchTypes.cases.length, resourceControls: dispatchWork.cases.length,
 productionLint: { accepted: false, selectedFindings: 38, preservedAttemptFindings: 2 },
 scope: 'Artifact, closed-schema, state-chain and retained native-observation correspondence. The native oracle and scenario constructor remain byte-identical to case 47; this does not establish arbitrary listener bodies, throws, asynchronous dispatch or whole-application purity.', limits: dispatchSource.limits,
});
const scheduling = json(resolve(root, 'promise-scheduling-report.json'));
const schedulingDirectory = resolve(root, 'cases/57-promise-scheduling');
assert.equal(scheduling.schema, 'swr-promise-scheduling-witness/1');
for (const [file, expected] of Object.entries(scheduling.dependencyHashes)) assert.equal(hash(resolve(root, file)), expected);
assert.equal(hash(scheduling.source.path), scheduling.source.sha256);
assert.equal(hash(scheduling.source.typeSource.path), scheduling.source.typeSource.sha256);
const schedulingInterface = scheduling.source.nativePromiseType;
assert.equal(hash(schedulingInterface.path), schedulingInterface.fileSha256);
assert.equal(text(schedulingInterface.path).split('\n')[schedulingInterface.line - 1] + '\n', schedulingInterface.text);
assert.equal(digest(schedulingInterface.text), schedulingInterface.sha256);
assert.equal(schedulingInterface.text, 'interface IAsyncPromise<T extends unknown> extends Promise<T> {}\n');
assert.equal(scheduling.source.spans.length, 9); assert.equal(scheduling.source.telemetry.length, 6);
for (const item of scheduling.source.spans) {
 const excerpt = text(scheduling.source.path).split('\n').slice(item.startLine - 1, item.endLine).join('\n') + '\n';
 assert.equal(excerpt, item.text); assert.equal(digest(excerpt), item.sha256);
}
const schedulingProducer = inventoryParser.createSourceFile('run.mjs', text(resolve(schedulingDirectory, 'run.mjs')), inventoryParser.ScriptTarget.ESNext, true);
const schedulingTemplates = new Map();
const schedulingExtractions = new Map();
let schedulingInstrumentedNode;
const findSchedulingTemplates = node => {
 if (inventoryParser.isVariableDeclaration(node) && ['scaffold', 'directControl'].includes(node.name.getText(schedulingProducer))) {
  assert.ok(inventoryParser.isNoSubstitutionTemplateLiteral(node.initializer));
  schedulingTemplates.set(node.name.getText(schedulingProducer), node.initializer.text);
 }
 if (inventoryParser.isVariableDeclaration(node) && node.initializer && inventoryParser.isCallExpression(node.initializer)
  && node.initializer.expression.getText(schedulingProducer) === 'extract') {
  assert.equal(node.initializer.arguments.length, 2);
  assert.ok(node.initializer.arguments.every(argument => inventoryParser.isNumericLiteral(argument)));
  schedulingExtractions.set(node.name.getText(schedulingProducer), node.initializer.arguments.map(argument => Number(argument.text)));
 }
 if (inventoryParser.isVariableDeclaration(node) && node.name.getText(schedulingProducer) === 'instrumented') schedulingInstrumentedNode = node.initializer;
 inventoryParser.forEachChild(node, findSchedulingTemplates);
};
findSchedulingTemplates(schedulingProducer);
for (const name of ['scaffold', 'directControl']) {
 assert.equal(schedulingTemplates.get(name), scheduling.source[name]); assert.equal(digest(scheduling.source[name]), scheduling.source[`${name}Sha256`]);
}
assert.equal(schedulingExtractions.size, scheduling.source.spans.length);
const schedulingExtracted = new Map();
for (const [index, [name, bounds]] of [...schedulingExtractions].entries()) {
 const span = scheduling.source.spans[index]; assert.deepEqual(bounds, [span.startLine, span.endLine]);
 schedulingExtracted.set(name, span.text);
}
assert.ok(inventoryParser.isArrayLiteralExpression(schedulingInstrumentedNode));
assert.equal(schedulingInstrumentedNode.elements.length, scheduling.source.spans.length);
let schedulingInsertionIndex = 0;
const schedulingInstrumented = schedulingInstrumentedNode.elements.map(element => {
 if (inventoryParser.isIdentifier(element)) { assert.ok(schedulingExtracted.has(element.text)); return schedulingExtracted.get(element.text); }
 assert.ok(inventoryParser.isCallExpression(element)); assert.equal(element.expression.getText(schedulingProducer), 'inject');
 assert.equal(element.arguments.length, 4); assert.ok(inventoryParser.isIdentifier(element.arguments[0]));
 assert.ok(element.arguments.slice(1).every(argument => inventoryParser.isStringLiteral(argument)));
 const insertion = scheduling.source.telemetry[schedulingInsertionIndex++];
 const [before, after, observation] = element.arguments.slice(1).map(argument => argument.text);
 assert.deepEqual(insertion, { before, after, observation });
 const original = schedulingExtracted.get(element.arguments[0].text); assert.equal(typeof original, 'string');
 assert.equal(original.split(before).length, 2); return original.replace(before, after);
});
assert.equal(schedulingInsertionIndex, scheduling.source.telemetry.length);
assert.equal(text(resolve(schedulingDirectory, 'oracle/src/oracle/oracle.ts')),
 scheduling.source.scaffold + '\n' + schedulingInstrumented.join('\n') + '\n' + scheduling.source.directControl + '\nexport { configure, transferFoldFor, gateTransfer, directGate };\n');
assert.deepEqual(Object.keys(scheduling.oracle.retainedArtifactHashes).sort(), ['src/oracle/oracle.ts', 'dist/oracle/oracle.js', 'package.json', 'CONFIG.pkl', 'tsconfig.json', 'tsconfig.build.json'].sort());
for (const [file, expected] of Object.entries(scheduling.oracle.retainedArtifactHashes)) assert.equal(hash(resolve(schedulingDirectory, 'oracle', file)), expected);
assert.equal(scheduling.runtime.node, 'v22.22.3'); assert.equal(scheduling.runtime.versions.node, '22.22.3');
assert.equal(hash(scheduling.runtime.executable), scheduling.runtime.executableSha256);
for (const [file, expected] of Object.entries(scheduling.runtime.flakeHashes)) assert.equal(hash(resolve(root, file)), expected);
verifyRecordedGates(scheduling.model.commands); verifyRecordedGates(scheduling.oracle.commands);
assert.ok(scheduling.model.commands.every(item => item.directory === 'cases/57-promise-scheduling'));
assert.ok(scheduling.oracle.commands.every(item => item.directory === 'cases/57-promise-scheduling/oracle'));
verifyAdtAdmission(scheduling.model.admission, schedulingDirectory);
verifyAdtBuild(scheduling.model.builtImports, scheduling.model.admission, schedulingDirectory);
assert.equal(scheduling.model.admission.accepted, true); assert.equal(scheduling.model.admission.functions.length, 24);
assert.equal(scheduling.model.parityCount, 432); assert.equal(scheduling.model.parityRecords.length, 432);
const schedulingLines = new Map(scheduling.model.admission.sourceHashes.map(item => [item.file, text(resolve(schedulingDirectory, item.file)).split('\n')]));
for (const [index, item] of scheduling.model.parityRecords.entries()) {
 assert.equal(item.call, index + 1);
 const fn = scheduling.model.admission.functions.find(fn => fn.name === item.function); assert.ok(fn);
 verifySchemaObservation({ parameters: fn.parameters, result: fn.result, nodes: scheduling.model.admission.schemaNodes }, item.input, item.interpreted);
 assert.deepEqual(item.interpreted, item.emitted);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= scheduling.model.admission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  const lines = schedulingLines.get(branch.file); assert.ok(lines);
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
}
assert.equal(hash(resolve(root, scheduling.independentExpectations.path)), scheduling.independentExpectations.sha256);
assert.equal(text(resolve(root, scheduling.independentExpectations.path)), scheduling.independentExpectations.text);
assert.equal(scheduling.independentExpectations.immutableDuringRun, true);
const schedulingExpectations = JSON.parse(scheduling.independentExpectations.text);
assert.equal(schedulingExpectations.schema, 'finite-source-scheduling-observations/1');
assert.equal(scheduling.observations.length, 15); assert.equal(schedulingExpectations.scenarios.length, 15);
assert.deepEqual(scheduling.observations.map(item => item.name).sort(), schedulingExpectations.scenarios.map(item => item.name).sort());
assert.equal(new Set(scheduling.observations.map(item => item.name)).size, 15);
let schedulingCursor = 0;
for (const item of scheduling.observations) {
 const expected = schedulingExpectations.scenarios.find(candidate => candidate.name === item.name);
 assert.deepEqual(item.expected, expected);
 const calls = scheduling.model.parityRecords.filter(call => call.scenario === item.name);
 assert.equal(calls.length, item.jobs.length + 1); assert.ok(item.jobs.length < 100);
 assert.equal(calls[0].call, schedulingCursor + 1); assert.equal(calls[0].function, 'start'); assert.deepEqual(calls[0].input, [item.config]);
 let state = calls[0].interpreted;
 for (const [index, call] of calls.slice(1).entries()) {
  assert.equal(call.call, schedulingCursor + index + 2); assert.equal(call.function, 'step'); assert.deepEqual(call.input, [state]);
  assert.equal(state.jobs[0], 'cons'); assert.deepEqual(state.jobs[1], item.jobs[index]); state = call.interpreted;
 }
 assert.deepEqual(state.jobs, ['nil']); assert.deepEqual(state.store, item.finalStore);
 assert.deepEqual(archiveList(state.events), item.modelEvents); assert.deepEqual(item.modelEvents, item.native.events);
 assert.deepEqual(item.native.result, expected.result); assert.deepEqual(item.native.counters, expected.counters);
 assert.deepEqual(item.native.events.filter(event => event[0] === 'pulse').map(event => event[1]), Array.from({ length: 20 }, (_, index) => `p${index + 1}`));
 let pulseCount = 0; const milestones = [];
 for (const event of item.native.events) {
  if (event[0] === 'pulse') pulseCount += 1;
  else milestones.push([pulseCount, event[0] === 'rejected' ? `reject:${event[1]}` : event[1]]);
 }
 assert.deepEqual(milestones, expected.milestones); schedulingCursor += calls.length;
}
assert.equal(schedulingCursor, 432);
assert.equal(scheduling.normalizationCounterexamples.length, 2);
for (const item of scheduling.normalizationCounterexamples) {
 const original = scheduling.observations.find(candidate => candidate.name === item.original);
 const alternative = scheduling.observations.find(candidate => candidate.name === item.alternative); assert.ok(original && alternative);
 assert.deepEqual(original.native.result, item.sameOutcome); assert.deepEqual(alternative.native.result, item.sameOutcome);
 assert.deepEqual(original.native.events, item.originalTrace); assert.deepEqual(alternative.native.events, item.alternativeTrace);
 assert.notDeepEqual(item.originalTrace, item.alternativeTrace);
}
assert.equal(scheduling.negativeControls.length, 3);
for (const item of scheduling.negativeControls) {
 assert.equal(item.code, 'DATA_DOMAIN');
 const fn = scheduling.model.admission.functions.find(fn => fn.name === item.function); assert.ok(fn);
 assert.equal(item.input.length, fn.parameters.length);
 assert.ok(fn.parameters.some((id, index) => !schemaContains(scheduling.model.admission.schemaNodes, id, item.input[index])));
}
assert.match(scheduling.observationContract.opaqueModelValues, /unresolved internal handler boundary/);
assert.ok(scheduling.limitations.some(item => item.includes('symbolic result tokens do not prove numeric/state equivalence')));
assert.ok(scheduling.limitations.some(item => item.includes('not automatic extraction')));
record('Source-connected Promise scheduling retains 15 pulse-relative native observations, 432 admitted transition comparisons and two normalization counterexamples', {
 report: 'experiments/promise-scheduling-report.json', sha256: hash(resolve(root, 'promise-scheduling-report.json')),
 functions: scheduling.model.admission.functions.length, scenarios: scheduling.observations.length, calls: schedulingCursor,
 sourceSpans: scheduling.source.spans.length, telemetryInsertions: scheduling.source.telemetry.length,
 domainControls: scheduling.negativeControls.length, normalizationCounterexamples: scheduling.normalizationCounterexamples.length,
 scope: 'Source extraction, scaffold, closed-schema/state-chain, emitted/native observation and expectation integrity for a finite Node witness. Completion arithmetic and reporting remain unresolved internal handlers; native numeric checks do not become model numeric/state equivalence.',
 limits: scheduling.limitations,
});
const fifo = json(resolve(root, 'fifo-source-results.json'));
const fifoDirectory = resolve(root, fifo.fixture);
const fifoResults = resolve(root, 'results/58-fifo-source');
assert.equal(fifo.schemaVersion, 1);
for (const item of [...fifo.retainedImplementationFiles, ...fifo.retainedEvidence, fifo.priorResearchReport,
 ...fifo.historicalAttempts.flatMap(attempt => attempt.files)]) assert.equal(hash(resolve(root, item.path)), item.sha256);
const fifoRun = json(resolve(fifoResults, 'run-results.json'));
for (const item of fifoRun.initialHashes) assert.equal(hash(item.path), item.sha256);
assert.equal(hash(resolve(fifoDirectory, 'run.mjs')), fifoRun.runnerSha256);
assert.equal(fifoRun.sourceAndCheckerUnchanged, true);
for (const field of ['specificationMutationRejected', 'reportMutationRejected', 'tamperedObligationReplayRejected']) assert.equal(fifoRun[field], true);
const fifoKernel = inventoryParser.createSourceFile('fifo-source.mjs', text(resolve(root, 'fifo-source.mjs')), inventoryParser.ScriptTarget.ESNext, true);
const staticFifoData = node => {
 if (inventoryParser.isStringLiteral(node)) return node.text;
 if (inventoryParser.isArrayLiteralExpression(node)) return node.elements.map(staticFifoData);
 assert.ok(inventoryParser.isObjectLiteralExpression(node));
 return Object.fromEntries(node.properties.map(item => {
  assert.ok(inventoryParser.isPropertyAssignment(item));
  assert.ok(inventoryParser.isIdentifier(item.name) || inventoryParser.isStringLiteral(item.name));
  return [item.name.text, staticFifoData(item.initializer)];
 }));
};
const fifoSpecDeclaration = fifoKernel.statements.filter(statement => inventoryParser.isVariableStatement(statement))
 .flatMap(statement => [...statement.declarationList.declarations]).find(item => item.name.getText(fifoKernel) === 'FIFO_SPEC');
assert.ok(inventoryParser.isCallExpression(fifoSpecDeclaration.initializer));
assert.equal(fifoSpecDeclaration.initializer.expression.getText(fifoKernel), 'freeze');
assert.equal(fifoSpecDeclaration.initializer.arguments.length, 1);
assert.deepEqual(staticFifoData(fifoSpecDeclaration.initializer.arguments[0]), fifo.independentlyStatedRelation);
assert.equal(digest(JSON.stringify(fifo.independentlyStatedRelation)), fifo.specificationSha256);
assert.deepEqual(fifo.independentlyStatedRelation.equations, ['snoc(Nil, X) = Cons(X, Nil)', 'snoc(Cons(H, T), X) = Cons(H, snoc(T, X))']);
assert.equal(fifo.independentlyStatedRelation.activeInsertion, 'enqueue(Active(P, Q, L), R) = Active(P, snoc(Q, R), L)');
const fifoLiteral = value => ({ kind: 'literal', value });
const fifoTuple = items => ({ kind: 'tuple', items });
const fifoAtom = (name, sort) => ({ kind: 'atom', name, sort });
const fifoNil = fifoTuple([fifoLiteral('nil')]);
const fifoCons = (head, tail) => fifoTuple([fifoLiteral('cons'), head, tail]);
const fifoH = fifoAtom('H', 'element'), fifoT = fifoAtom('T', 'list'), fifoX = fifoAtom('X', 'element');
const fifoP = fifoAtom('P', 'phase'), fifoQ = fifoAtom('Q', 'list'), fifoL = fifoAtom('L', 'trace'), fifoR = fifoAtom('R', 'request');
const fifoActiveInput = [fifoTuple([fifoLiteral('active'), fifoP, fifoQ, fifoL]), fifoR];
const fifoActiveExpected = fifoTuple([fifoLiteral('active'), fifoP, { kind: 'snoc', list: fifoQ, item: fifoR }, fifoL]);
const verifyFifoProof = proof => {
 assert.equal(proof.schemaVersion, 1); assert.equal(proof.proofCheckerSha256, hash(resolve(root, 'fifo-source.mjs')));
 assert.equal(proof.purityCheckerSha256, hash(resolve(root, 'pure-adt-checker.mjs')));
 assert.equal(proof.compilerPath, adt.compilerPath); assert.equal(proof.compilerVersion, adt.compilerVersion);
 assert.deepEqual(proof.specification, fifo.independentlyStatedRelation); assert.equal(proof.specificationSha256, fifo.specificationSha256);
 verifyAdtAdmission(proof.admission, proof.root); verifyAdtBuild(proof.builtImports, proof.admission, proof.root);
 assert.equal(proof.admission.accepted, true); assert.deepEqual(proof.sourceHashes, proof.admission.sourceHashes);
 assert.equal(proof.sourceAndBuildUnchanged, true);
 assert.ok(Number.isInteger(proof.reductionSteps) && proof.reductionSteps > 0 && proof.reductionSteps <= proof.resourceLimit);
 const boundFunction = identity => {
  const fn = proof.admission.functions.find(item => item.file === identity.file && item.line === identity.line && item.column === identity.column && item.name === identity.name);
  assert.ok(fn, 'Relational proof function must occur in the admitted source graph'); return fn;
 };
 const boundSchema = (schema, fn) => {
  assert.deepEqual(schema.nodes, proof.admission.schemaNodes); assert.deepEqual(schema.parameters, fn.parameters); assert.equal(schema.result, fn.result);
 };
 const sameSchema = (nodes, left, right) => left === right || nodes[left]?.kind === 'union' && nodes[right]?.kind === 'union'
  && JSON.stringify([...nodes[left].choices].sort((a, b) => a - b)) === JSON.stringify([...nodes[right].choices].sort((a, b) => a - b));
 const checkListSchema = (shape, schema) => {
  const nodes = schema.nodes; assert.equal(shape.schemaSha256, digest(JSON.stringify(schema)));
  assert.equal(nodes[shape.nil].kind, 'tuple'); assert.equal(nodes[shape.nil].items.length, 1);
  assert.deepEqual(nodes[nodes[shape.nil].items[0]], fifoLiteral('nil'));
  const cons = nodes[shape.cons]; assert.equal(cons.kind, 'tuple'); assert.equal(cons.items.length, 3);
  assert.deepEqual(nodes[cons.items[0]], fifoLiteral('cons')); assert.ok(sameSchema(nodes, cons.items[1], shape.item));
  assert.equal(shape.tailSchema, cons.items[2]); assert.ok(sameSchema(nodes, shape.tailSchema, shape.list));
  const variants = id => nodes[id].kind === 'union' ? nodes[id].choices.flatMap(variants) : [id];
  assert.deepEqual(variants(shape.list).sort((a, b) => a - b), [shape.nil, shape.cons].sort((a, b) => a - b));
 };
 for (const lemma of proof.lemmas) {
  const fn = boundFunction(lemma.function); boundSchema(lemma.sourceSchema, fn); checkListSchema(lemma.schema, lemma.sourceSchema);
  assert.deepEqual(fn.parameters, [lemma.schema.list, lemma.schema.item]); assert.ok(sameSchema(lemma.sourceSchema.nodes, fn.result, lemma.schema.list));
  const { certificateSha256, ...certificate } = lemma; assert.equal(digest(JSON.stringify(certificate)), certificateSha256);
  assert.deepEqual(lemma.obligations.map(item => item.constructor), ['Nil', 'Cons']);
  const expected = [[fifoNil, fifoCons(fifoX, fifoNil)], [fifoCons(fifoH, fifoT), fifoCons(fifoH, { kind: 'snoc', list: fifoT, item: fifoX })]];
  lemma.obligations.forEach((item, index) => {
   assert.deepEqual(item.input, [expected[index][0], fifoX]); assert.deepEqual(item.expected, expected[index][1]);
   if (item.established) assert.deepEqual(item.actual, item.expected);
   else assert.ok(item.reason || item.issue);
   for (const step of item.trace) if (step.kind === 'induction-hypothesis') {
    assert.equal(item.constructor, 'Cons'); assert.deepEqual(step.sourceBinding, lemma.function);
    assert.deepEqual(step.tail, fifoT); assert.deepEqual(step.item, fifoX);
   }
  });
  assert.equal(lemma.verdict, lemma.obligations.every(item => item.established) ? 'proved' : 'unknown');
  assert.deepEqual(lemma.induction.sourceTermination, fn.recursiveEdges);
  assert.equal(lemma.induction.item, 'X unchanged');
  for (const dependency of lemma.dependencies) assert.equal(proof.lemmas.find(item => JSON.stringify(item.function) === JSON.stringify(dependency))?.verdict, 'proved');
 }
 const active = proof.activeObligation;
 assert.equal(active.theorem, fifo.independentlyStatedRelation.activeInsertion);
 const entry = proof.admission.functions.find(item => item.file === proof.entry.file && item.name === proof.entry.name); assert.ok(entry);
 boundSchema(active.sourceSchema, entry); checkListSchema(active.queueSchema, active.sourceSchema);
 assert.equal(active.queueSchema.item, entry.parameters[1]);
 if (active.input) assert.deepEqual(active.input, fifoActiveInput);
 if (active.expected) assert.deepEqual(active.expected, fifoActiveExpected);
 if (active.established) { assert.deepEqual(active.input, fifoActiveInput); assert.deepEqual(active.actual, fifoActiveExpected); }
 else assert.ok(active.reason || active.issue);
 for (const dependency of active.dependencies ?? []) assert.equal(proof.lemmas.find(item => JSON.stringify(item.function) === JSON.stringify(dependency))?.verdict, 'proved');
 assert.equal(proof.verdict, active.established ? 'proved' : 'unknown');
};
const fifoExpectedCases = [
 ['01-original', 'proved', false], ['02-alpha-renamed', 'proved', false], ['03-factored-staged', 'proved', false],
 ['04-prepend-queue', 'unknown', true], ['05-drop-queue', 'unknown', true], ['06-duplicate-item', 'unknown', true],
 ['07-ignore-item', 'unknown', true], ['08-change-induction-item', 'unknown', true], ['09-same-name-foreign-helper', 'unknown', true],
 ['10-unsupported-equivalent-condition', 'unknown', false],
];
assert.deepEqual(fifo.cases.map(item => [item.name, item.proofVerdict, item.counterexample !== null]), fifoExpectedCases);
assert.deepEqual(fifoRun.manifest.fixtures.map(item => [item.name, item.expected, item.counterexample]), fifoExpectedCases);
let fifoComparisons = 0;
const fifoInputFingerprints = [];
for (const [index, item] of fifo.cases.entries()) {
 for (const file of [...item.sourceFiles, ...item.emittedFiles, ...item.rawGates, item.proof, item.witnesses, item.result]) assert.equal(hash(resolve(root, file.path)), file.sha256);
 const result = json(resolve(root, item.result.path)), proof = json(resolve(root, item.proof.path)), witnesses = json(resolve(root, item.witnesses.path));
 assert.deepEqual(result, fifoRun.fixtures[index]); assert.equal(result.name, item.name); assert.equal(result.proofSha256, item.proof.sha256);
 assert.equal(proof.root, resolve(fifoDirectory, 'fixtures', item.name)); verifyFifoProof(proof);
 assert.equal(proof.verdict, item.proofVerdict); assert.equal(result.proofVerdict, item.proofVerdict);
 assert.deepEqual(result.sourceHashes, proof.sourceHashes); assert.equal(result.sourceAdmission, true); assert.equal(item.sourceAdmission, true);
 assert.deepEqual(result.gates, item.sourceGates); assert.deepEqual(result.gates.map(gate => [gate.command, gate.status, gate.signal]), [['check', 0, null], ['build', 0, null], ['lint', 0, null]]);
 assert.equal(item.rawGates.length, 6); assert.equal(result.unchangedAfter, true); assert.deepEqual(result.builtBefore, result.certificate.builtImports);
 assert.equal(result.replay.replayed, true); assert.deepEqual(result.replay, item.replay);
 assert.equal(result.replay.verdict, proof.verdict); assert.equal(result.replay.certificateSha256, digest(JSON.stringify(proof)));
 assert.deepEqual(result.replay.sourceHashes, proof.sourceHashes); assert.equal(result.replay.proofCheckerSha256, proof.proofCheckerSha256);
 assert.equal(result.certificate.accepted, true); assert.equal(result.certificate.certificate, item.certificate); verifyClosedCertificate(result.certificate);
 assert.equal(result.certificate.provenance.originalRoot, proof.root); assert.deepEqual(result.certificate.provenance.originalSourceHashes, proof.sourceHashes);
 assert.equal(result.certificate.provenance.sourceFile, proof.entry.file); assert.equal(result.certificate.provenance.exportName, proof.entry.name);
 assert.deepEqual(result.certificate.provenance.resolvedDefinition, proof.entry);
 assert.equal(witnesses.length, 54); assert.equal(item.runtimeComparisons, 54); assert.equal(item.sourceEmittedMatches, 54);
 assert.equal(new Set(witnesses.map(row => JSON.stringify(row.input))).size, 54);
 fifoInputFingerprints.push(digest(JSON.stringify(witnesses.map(row => row.input))));
 for (const row of witnesses) {
  verifySchemaObservation(result.certificate.schema, row.input, row.interpreted);
  assert.equal(row.input[0][0], 'active');
  const [state, request] = row.input;
  const expected = ['active', state[1], dispatchList([...archiveList(state[2]), request]), state[3]];
  assert.deepEqual(row.expected, expected); assert.deepEqual(row.interpreted, row.emitted); assert.equal(row.emittedEqual, true);
  assert.equal(row.relationEqual, JSON.stringify(row.interpreted) === JSON.stringify(expected));
  assert.ok(Number.isInteger(row.steps) && row.steps > 0 && row.steps <= result.certificate.admission.resourcePolicy.interpreterSteps);
 }
 const counterexample = witnesses.find(row => !row.relationEqual) ?? null;
 assert.deepEqual(item.counterexample, counterexample); assert.deepEqual(result.counterexample, counterexample);
 assert.equal(item.relationMatches, witnesses.filter(row => row.relationEqual).length); assert.equal(result.relationMatches, item.relationMatches);
 assert.equal(item.semanticVerdict, item.proofVerdict === 'proved' ? 'proved-in-fragment' : counterexample ? 'refuted-by-source-and-emitted-witness' : 'unknown-with-matching-finite-witnesses');
 assert.equal(result.semanticVerdict, item.semanticVerdict);
 assert.equal(item.provedListLemmas, proof.lemmas.filter(lemma => lemma.verdict === 'proved').length);
 assert.deepEqual(item.obligations, proof.lemmas.map(lemma => ({ function: lemma.function, verdict: lemma.verdict, certificateSha256: lemma.certificateSha256,
  cases: lemma.obligations.map(obligation => ({ constructor: obligation.constructor, established: obligation.established, reason: obligation.reason ?? null, issue: obligation.issue ?? null })), dependencies: lemma.dependencies })));
 assert.deepEqual(item.activeObligation, { established: proof.activeObligation.established, reason: proof.activeObligation.reason ?? null, issue: proof.activeObligation.issue ?? null });
 fifoComparisons += witnesses.length;
}
assert.equal(new Set(fifoInputFingerprints).size, 1);
assert.equal(fifoComparisons, 540);
assert.deepEqual(fifo.frozenConnections.map(item => [item.name, item.verdict]), [['frozen53', 'proved'], ['frozen53-prepend-mutant', 'unknown']]);
for (const connection of fifo.frozenConnections) {
 assert.equal(hash(connection.proofPath), connection.proofSha256); assert.equal(hash(resolve(root, connection.proof.path)), connection.proof.sha256);
 assert.equal(resolve(root, connection.proof.path), connection.proofPath); assert.equal(connection.proof.sha256, connection.proofSha256);
 const proof = json(connection.proofPath); assert.equal(proof.root, connection.directory); verifyFifoProof(proof);
 assert.equal(proof.verdict, connection.verdict); assert.deepEqual(proof.sourceHashes, connection.sourceHashes);
}
assert.equal(fifo.frozenConnections[0].directory, flowDirectory);
assert.equal(fifo.frozenConnections[1].directory, resolve(flowResults, 'compiler-fixtures/21-in-domain-reordering'));
assert.deepEqual(fifo.results, {
 fixtures: 10, proved: 3, unknown: 7, refutedByConcreteWitness: 6, sourceEmittedComparisons: 540, sourceEmittedMatches: 540,
 officialCheckPasses: 10, officialBuildPasses: 10, officialLintPasses: 10, allSourceAdmitted: true, allCertificatesReplayed: true,
 immutableSpecificationRegression: true, immutableEvidenceRegression: true, tamperedObligationReplayRejected: true,
 actualFrozen53Verdict: 'proved', actualFrozen53PrependMutantVerdict: 'unknown',
});
assert.ok(fifo.limits.some(item => item.includes('No proof of drain consumption')));
assert.ok(fifo.limits.some(item => item.includes('Unknown may mean a real violation')));
record('FIFO insertion retains source-bound constructor/induction obligations, 540 closed-instance observations and a distinct unsupported-equivalent control', {
 report: 'experiments/fifo-source-results.json', sha256: hash(resolve(root, 'fifo-source-results.json')),
 fixtures: fifo.cases.length, establishedCertificates: 3, unknownCertificates: 7, concreteRefutations: 6, comparisons: fifoComparisons,
 frozenConnections: fifo.frozenConnections.map(item => ({ name: item.name, verdict: item.verdict })),
 scope: 'Retained proof/source/build/schema/normal-form and runtime-witness integrity. The symbolic kernel and its recorded replay results are trusted and are not re-executed by this audit. Structural insertion is conditional on the recorded source and compiler premises; it does not establish drain order or whole-generator behavior.', limits: fifo.limits,
});
const numberEvidence = json(resolve(root, 'pure-adt-number-results.json'));
const numberAtomAudit = value => Number.isNaN(value) ? 'NaN' : Object.is(value, -0) ? '-0' : String(value);
const numberFromAtomAudit = atom => {
 assert.equal(typeof atom, 'string');
 if (atom === 'NaN') return NaN;
 if (atom === '-0') return -0;
 if (atom === 'Infinity') return Infinity;
 if (atom === '-Infinity') return -Infinity;
 const value = Number(atom); assert.ok(Number.isFinite(value)); assert.equal(numberAtomAudit(value), atom); return value;
};
const decodeAuditWire = wire => {
 let nodes = 0;
 const decode = (node, depth) => {
  assert.ok(++nodes <= 100000 && depth <= 256); assert.ok(Array.isArray(node));
  if (node[0] === 'null') { assert.equal(node.length, 1); return null; }
  assert.equal(node.length, 2);
  if (node[0] === 'number') return numberFromAtomAudit(node[1]);
  if (node[0] === 'text') { assert.equal(typeof node[1], 'string'); return node[1]; }
  if (node[0] === 'boolean') { assert.equal(typeof node[1], 'boolean'); return node[1]; }
  assert.ok(Array.isArray(node[1]));
  if (node[0] === 'tuple') return node[1].map(item => decode(item, depth + 1));
  assert.equal(node[0], 'record'); const keys = new Set();
  return Object.fromEntries(node[1].map(item => {
   assert.ok(Array.isArray(item) && item.length === 2 && typeof item[0] === 'string');
   assert.ok(!keys.has(item[0]) && !['__proto__', 'constructor', 'prototype'].includes(item[0])); keys.add(item[0]);
   return [item[0], decode(item[1], depth + 1)];
  }));
 };
 return decode(wire, 0);
};
const encodeAuditWire = value => value === null ? ['null']
 : typeof value === 'number' ? ['number', numberAtomAudit(value)]
 : typeof value === 'string' ? ['text', value]
 : typeof value === 'boolean' ? ['boolean', value]
 : Array.isArray(value) ? ['tuple', value.map(encodeAuditWire)]
 : ['record', Object.keys(value).sort().map(key => [key, encodeAuditWire(value[key])])];
const readAuditWire = path => decodeAuditWire(json(path));
const numberSchemaContains = (nodes, id, value, budget = { remaining: 1000000 }) => {
 assert.ok(--budget.remaining >= 0); const node = nodes[id]; assert.ok(node);
 if (node.kind === 'number-literal') return typeof value === 'number' && value === numberFromAtomAudit(node.atom);
 if (node.kind === 'literal') return Object.is(node.value, value);
 if (node.kind === 'scalar') return node.name === 'integer' ? Number.isSafeInteger(value) : typeof value === node.name;
 if (node.kind === 'never') return false;
 if (node.kind === 'union') return node.choices.some(choice => numberSchemaContains(nodes, choice, value, budget));
 if (node.kind === 'tuple') return Array.isArray(value) && value.length === node.items.length && node.items.every((item, index) => numberSchemaContains(nodes, item, value[index], budget));
 if (node.kind === 'record') return value !== null && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === node.fields.length && node.fields.every(field => Object.hasOwn(value, field.key) && numberSchemaContains(nodes, field.schema, value[field.key], budget));
 assert.fail(`Unresolved Number entry schema: ${node.kind}`);
};
const verifyNumberObservation = (schema, inputWire, outputWire) => {
 const input = decodeAuditWire(inputWire), output = decodeAuditWire(outputWire);
 assert.deepEqual(encodeAuditWire(input), inputWire); assert.deepEqual(encodeAuditWire(output), outputWire);
 assert.ok(Array.isArray(input)); assert.equal(input.length, schema.parameters.length);
 schema.parameters.forEach((id, index) => assert.ok(numberSchemaContains(schema.nodes, id, input[index])));
 assert.ok(numberSchemaContains(schema.nodes, schema.result, output));
 return { input, output };
};
const verifyNumberAdmission = (admission, directory) => {
 assert.equal(admission.version, numberEvidence.identity.checkerVersion);
 assert.equal(admission.wireVersion, numberEvidence.identity.wireVersion); assert.equal(admission.baseSha256, numberEvidence.identity.baseSha256);
 verifyAdtAdmission(admission, directory, ['number-literal', 'never']);
 for (const node of admission.schemaNodes) if (node.kind === 'number-literal') numberFromAtomAudit(node.atom);
};
assert.equal(numberEvidence.schemaVersion, 1); assert.equal(numberEvidence.status, 'passed'); assert.deepEqual(numberEvidence.errors, []);
assert.deepEqual(numberEvidence.identity.before, numberEvidence.identity.after); assert.equal(numberEvidence.identity.unchanged, true);
for (const item of numberEvidence.identity.before) assert.equal(hash(resolve(root, item.path)), item.sha256);
assert.equal(numberEvidence.identity.baseSha256, hash(resolve(root, 'pure-adt-checker.mjs')));
const numberDelta = numberEvidence.identity.baseDeltaPatch;
assert.equal(hash(numberDelta.path), numberDelta.sha256); assert.equal(numberDelta.exactReconstruction, true);
const deltaLines = text(numberDelta.path).split('\n');
const baseLines = text(resolve(root, 'pure-adt-checker.mjs')).split('\n');
const reconstructedLines = []; let baseCursor = 0; let deltaCursor = 2;
while (deltaCursor < deltaLines.length && deltaLines[deltaCursor] !== '') {
 const hunk = deltaLines[deltaCursor++].match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/); assert.ok(hunk);
 const originalStart = Number(hunk[1]) - 1, oldCount = Number(hunk[2] ?? 1), newCount = Number(hunk[4] ?? 1);
 assert.ok(originalStart >= baseCursor); reconstructedLines.push(...baseLines.slice(baseCursor, originalStart)); baseCursor = originalStart;
 let oldSeen = 0, newSeen = 0;
 while (deltaCursor < deltaLines.length && !deltaLines[deltaCursor].startsWith('@@ ') && deltaLines[deltaCursor] !== '') {
  const line = deltaLines[deltaCursor++], prefix = line[0]; assert.ok([' ', '-', '+'].includes(prefix));
  if (prefix !== '+') { assert.equal(baseLines[baseCursor++], line.slice(1)); oldSeen += 1; }
  if (prefix !== '-') { reconstructedLines.push(line.slice(1)); newSeen += 1; }
 }
 assert.equal(oldSeen, oldCount); assert.equal(newSeen, newCount);
}
reconstructedLines.push(...baseLines.slice(baseCursor));
assert.equal(reconstructedLines.join('\n'), text(resolve(root, 'pure-adt-number.mjs')));
assert.equal(digest(reconstructedLines.join('\n')), numberDelta.reconstructedSha256);
const numberFixtures = new Map(numberEvidence.fixtures.map(item => [item.name, item])); assert.equal(numberFixtures.size, 19);
for (const item of numberEvidence.fixtures) {
 assert.equal(item.directory, resolve(root, 'pure-adt-number-fixtures', item.name));
 for (const config of item.configurationHashes) assert.equal(hash(resolve(item.directory, config.path)), config.sha256);
 verifyNumberAdmission(item.admission, item.directory); assert.equal(item.admission.accepted, item.expectedAccepted);
 assert.equal(item.rejectionCodesMatched, true);
 assert.deepEqual([...new Set(item.admission.issues.map(issue => issue.code))].sort(), [...item.expectedBlockingCodes].sort());
 assert.deepEqual(item.commands.map(command => command.command), ['check', 'build', 'lint']);
 for (const command of item.commands) {
  assert.equal(command.cwd, item.directory); assert.equal(command.signal, null); assert.equal(command.error, null);
  assert.equal(command.status, command.command === 'lint' ? 1 : item.expectedCompilerAccepted ? 0 : command.command === 'check' ? 1 : 2);
  assert.equal(typeof command.stdout, 'string'); assert.equal(typeof command.stderr, 'string');
 }
 const gates = item.gateProvenance;
 assert.ok(['fresh-gates', 'retained-unchanged-fixture-gates'].includes(gates.kind));
 assert.equal(digest(JSON.stringify(item.commands)), gates.kind === 'fresh-gates' ? gates.commandsSha256 : gates.retainedCommandsSha256);
 if (gates.kind !== 'fresh-gates') for (const key of ['sourceHashesUnchanged', 'originalConfigurationBytesVerified', 'toolIdentityUnchanged']) assert.equal(gates[key], true);
 if (item.expectedAccepted) { assert.ok(item.builtImports); verifyAdtBuild(item.builtImports, item.admission, item.directory); }
}
for (const [sha, schema] of Object.entries(numberEvidence.schemaLinks)) assert.equal(digest(JSON.stringify(schema)), sha);
for (const [sha, hashes] of Object.entries(numberEvidence.sourceHashLinks)) assert.equal(digest(JSON.stringify(hashes)), sha);
assert.equal(numberEvidence.calls.length, 70);
const numberCallKeys = new Set();
for (const item of numberEvidence.calls) {
 const fixture = numberFixtures.get(item.fixture); assert.ok(fixture?.admission.accepted);
 const key = `${item.fixture}:${item.name}:${item.label}`; assert.ok(!numberCallKeys.has(key)); numberCallKeys.add(key);
 const schema = numberEvidence.schemaLinks[item.schemaSha256]; assert.ok(schema);
 assert.deepEqual(numberEvidence.sourceHashLinks[item.sourceHashesSha256], fixture.admission.sourceHashes);
 assert.deepEqual(schema.nodes, fixture.admission.schemaNodes);
 const fn = fixture.admission.functions.find(fn => fn.name === item.entry.name && fn.file === item.entry.file); assert.ok(fn);
 assert.equal(item.name, item.entry.name); assert.deepEqual(schema.parameters, fn.parameters); assert.equal(schema.result, fn.result);
 assert.deepEqual(JSON.parse(item.ingressText), item.inputWire); verifyNumberObservation(schema, item.inputWire, item.outputWire);
 assert.deepEqual(item.outputWire, item.compiledWire); assert.deepEqual(item.outputWire, item.expectedWire);
 assert.equal(item.equal, true); assert.equal(item.decodedInputDeepFrozen, true); assert.equal(item.interpretedOutputDeepFrozen, true);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= fixture.admission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  assert.ok(fixture.admission.sourceHashes.some(source => source.file === branch.file));
  const lines = text(resolve(fixture.directory, branch.file)).split('\n');
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1);
  assert.equal(typeof branch.selected, 'boolean');
 }
}
for (const item of numberEvidence.reusedFixtureProvenance) for (const file of item.files) {
 assert.equal(hash(file.original), file.sha256); assert.equal(hash(file.copy), file.sha256);
}
assert.equal(numberEvidence.compatibility.length, 14);
for (const item of numberEvidence.compatibility) {
 const prior = adt.cases[item.priorTypingEvidence.caseIndex]; assert.equal(item.name, prior.name);
 assert.equal(hash(item.priorTypingEvidence.path), item.priorTypingEvidence.sha256);
 assert.deepEqual(item.sourceHashes, prior.admission.sourceHashes);
 for (const source of item.sourceHashes) assert.equal(hash(resolve(item.directory, source.file)), source.sha256);
 assert.equal(item.priorAccepted, prior.admission.accepted); assert.equal(item.currentAccepted, item.priorAccepted); assert.equal(item.equal, true);
 assert.deepEqual(item.priorBlockingCodes, prior.admission.issues.map(issue => issue.code)); assert.deepEqual(item.currentBlockingCodes, item.priorBlockingCodes);
 assert.deepEqual(item.priorTypingEvidence.commands, prior.gates.map(gate => ({ command: gate.command, exitCode: gate.exitCode })));
}
assert.equal(numberEvidence.controls.length, 40);
for (const item of numberEvidence.controls) {
 assert.equal(item.equal, true);
 if (item.outputWire) { assert.deepEqual(item.outputWire, item.expectedWire); assert.deepEqual(encodeAuditWire(decodeAuditWire(JSON.parse(item.ingressText))), item.outputWire); }
 if (Object.hasOwn(item, 'expectedCode')) { assert.equal(item.rejected, true); assert.equal(item.code, item.expectedCode); }
 if (item.zeroText) { assert.notEqual(item.zeroText, item.negativeZeroText); assert.deepEqual(JSON.parse(item.zeroText), ['number', '0']); assert.deepEqual(JSON.parse(item.negativeZeroText), ['number', '-0']); }
 if (Object.hasOwn(item, 'coercions')) assert.equal(item.coercions, 0);
 if (Object.hasOwn(item, 'mutationRejected')) { assert.equal(item.mutationRejected, true); assert.equal(item.deepFrozen, true); assert.ok(numberEvidence.schemaLinks[item.schemaSha256]); }
}
assert.deepEqual(numberEvidence.summary, { fixtures: 19, admittedFixtures: 6, runtimeCalls: 70, equalRuntimeCalls: 70, controls: 40, failures: 0,
 frozenCompatibilityCases: 14, matchingFrozenCompatibilityCases: 14, freshGateFixtures: 7, retainedGateFixtures: 12, nonassociativityObserved: true });
assert.equal(numberEvidence.fixtures.filter(item => item.expectedAccepted).length, 6);
assert.equal(numberEvidence.fixtures.filter(item => item.gateProvenance.kind === 'fresh-gates').length, 7);
assert.deepEqual(numberEvidence.calls.find(item => item.label === 'nonassociative-left').outputWire, ['number', '1']);
assert.deepEqual(numberEvidence.calls.find(item => item.label === 'nonassociative-right').outputWire, ['number', '0']);
const numberLintClassifications = numberEvidence.fixtures.filter(item => item.expectedAccepted).map(item => {
 const lint = item.commands.find(command => command.command === 'lint');
 const diagnostics = (lint.stdout + lint.stderr).split('\n').flatMap(line => {
  const match = line.match(/^(.+\.tsx?):(\d+) (.+)$/); if (!match) return [];
  const message = match[3];
  const category = message.includes('bare keyword annotation') ? 'broad-number-binding-witness-policy'
   : message.includes('constant sits at a wide scalar position') ? 'numeric-literal-refinement-policy'
   : message.includes('unquantified arrow alias') ? 'signature-correlation-policy'
   : message.includes('type parameter correlates nothing') || message.includes('two aliases share one canonical form') ? 'intentional-generic-constraint-and-closed-entry-control'
   : 'routine-or-unclassified';
  return [{ file: match[1], line: Number(match[2]), message, category }];
 });
 return { fixture: item.name, lintExit: lint.status, diagnostics, routineOrUnclassifiedCount: diagnostics.filter(item => item.category === 'routine-or-unclassified').length };
});
assert.deepEqual(numberEvidence.positiveLintClassification, numberLintClassifications);
assert.equal(numberLintClassifications.reduce((count, item) => count + item.diagnostics.length, 0), 14);
assert.ok(numberLintClassifications.every(item => item.routineOrUnclassifiedCount === 0));
record('Full Number source extension retains its exact frozen-base delta, 70 lossless interpreted/emitted calls, 40 controls and 14 unchanged base verdicts', {
 report: 'experiments/pure-adt-number-results.json', sha256: hash(resolve(root, 'pure-adt-number-results.json')),
 fixtures: numberFixtures.size, admitted: 6, calls: numberEvidence.calls.length, controls: numberEvidence.controls.length, frozenCompatibilityCases: 14,
 scope: 'Source/build/schema/wire and retained observation integrity. Signed zero and nonfinite values use tagged transport; source-ordered native binary64 operators and the compiler remain trusted. Historical unchanged-gate flags and object freezing are retained observations, not independently reconstructed execution. This does not imply exact real arithmetic, NaN payload preservation or global pure-authoring admission.', limits: numberEvidence.limitations,
});
const migration = json(resolve(root, 'pure-state-source-results.json'));
const verifyRelativeFingerprint = item => assert.equal(hash(resolve(root, item.file)), item.sha256);
const verifyMigrationAdmission = (admission, ir, directory) => {
 assert.equal(admission.purpose, 'imperative-source-migration-only'); assert.equal(admission.stepLimit, 100000);
 assert.equal(admission.kernelSha256, hash(resolve(root, 'pure-state-source.mjs')));
 assert.equal(admission.compilerSha256, hash('/nix/store/z4cd75y89rd872c9ar9jh9j3xyz6pqbd-linter-ts-1.0.0/lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js'));
 assert.equal(admission.irSha256, digest(JSON.stringify(encodeAuditWire(ir))));
 for (const key of ['functions', 'schemas', 'imports']) assert.deepEqual(admission[key], ir[key]);
 assert.deepEqual(admission.exports, ir.exported);
 const positions = new Map(), bindings = new Set(), arrows = new Map();
 for (const item of [...admission.sourceHashes, ...admission.configHashes]) assert.equal(hash(resolve(directory, item.file)), item.sha256);
 for (const item of admission.sourceHashes) {
  const sf = inventoryParser.createSourceFile(item.file, text(resolve(directory, item.file)), inventoryParser.ScriptTarget.ESNext, true);
  const visit = node => {
   const start = node.getStart(sf), at = sf.getLineAndCharacterOfPosition(start), key = `${item.file}:${at.line + 1}:${at.character + 1}`;
   if (!positions.has(key)) positions.set(key, []); positions.get(key).push(node);
   if (inventoryParser.isVariableDeclaration(node) || inventoryParser.isParameter(node)) bindings.add(`${item.file}:${start}`);
   if (inventoryParser.isArrowFunction(node)) arrows.set(key, { node, sf });
   inventoryParser.forEachChild(node, visit);
  }; visit(sf);
 }
 const sourceKey = source => `${source.file}:${source.line}:${source.column}`;
 const schemaRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < ir.schemas.length);
 const nodeRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < ir.nodes.length && ir.nodes[id]);
 for (const schema of ir.schemas) {
  assert.ok(['tuple', 'array', 'union', 'variable', 'callable', 'scalar', 'literal', 'void', 'undefined', 'null', 'never', 'opaque'].includes(schema.kind));
  for (const id of schema.items ?? schema.choices ?? []) schemaRef(id);
  if (schema.kind === 'array') schemaRef(schema.item);
  if (schema.kind === 'variable' && schema.bound !== null) schemaRef(schema.bound);
 }
 const recordedArrows = [];
 for (const [index, fn] of ir.functions.entries()) {
  if (!fn) { assert.equal(admission.accepted, false); continue; }
  assert.equal(fn.code, index); const actual = arrows.get(sourceKey(fn)); assert.ok(actual); recordedArrows.push(sourceKey(fn));
  assert.equal(fn.syntaxSha256, digest(actual.node.getText(actual.sf)));
  assert.equal(fn.parameter, `${fn.file}:${actual.node.parameters[0].getStart(actual.sf)}`); assert.ok(bindings.has(fn.parameter));
  schemaRef(fn.parameterSchema); schemaRef(fn.returnSchema); nodeRef(fn.body);
  const bodyAt = actual.sf.getLineAndCharacterOfPosition(actual.node.body.getStart(actual.sf));
  assert.deepEqual(ir.nodes[fn.body].source, { file: fn.file, line: bodyAt.line + 1, column: bodyAt.character + 1 });
 }
 if (admission.accepted) assert.deepEqual(recordedArrows.sort(), [...arrows.keys()].sort());
 for (const node of ir.nodes) {
  if (!node) { assert.equal(admission.accepted, false); continue; }
  assert.ok(positions.has(sourceKey(node.source)));
  for (const field of ['schema', 'resultSchema']) if (Object.hasOwn(node, field)) schemaRef(node[field]);
  for (const field of ['base', 'right', 'left', 'expression', 'callee', 'condition', 'yes', 'no']) if (Object.hasOwn(node, field) && node[field] !== null) nodeRef(node[field]);
  for (const id of node.items ?? node.statements ?? []) nodeRef(id);
  for (const arg of node.args ?? []) { nodeRef(arg.expression); assert.equal(typeof arg.spread, 'boolean'); }
  for (const declaration of node.declarations ?? []) { assert.ok(bindings.has(declaration.binding)); nodeRef(declaration.expression); schemaRef(declaration.schema); }
  if (node.kind === 'variable') assert.ok(bindings.has(node.binding));
  if (node.kind === 'closure') assert.ok(ir.functions[node.code]);
  assert.ok(['variable', 'get', 'array', 'declare', 'assign', 'discard', 'call-member', 'return', 'block', 'closure', 'call', 'binary', 'literal', 'intrinsic', 'unary', 'throw', 'if', 'conditional'].includes(node.kind));
  if (node.kind === 'intrinsic') {
   assert.equal(node.intrinsic, 'Math.max');
   for (const site of [...node.binding.object, ...node.binding.property]) {
    const path = resolve(directory, site.file); assert.ok(path.includes('/typescript/lib/lib.')); assert.ok(existsSync(path));
    const lines = text(path).split('\n'); assert.ok(site.line > 0 && site.line <= lines.length && site.column > 0 && site.column <= lines[site.line - 1].length + 1);
   }
  }
 }
 for (const binding of Object.values(ir.exported)) assert.ok(bindings.has(binding));
 for (const item of ir.globals) nodeRef(item.statement);
 return { bindings, ir };
};
const verifyMigrationWorld = (world, admission, structure) => {
 assert.equal(world.project, admission.irSha256); assert.ok(Array.isArray(world.heap));
 const value = item => {
  if (item === null || ['string', 'number', 'boolean'].includes(typeof item)) return;
  assert.ok(item && typeof item === 'object' && !Array.isArray(item));
  if (Object.hasOwn(item, 'ref')) { assert.deepEqual(Object.keys(item), ['ref']); assert.ok(Number.isInteger(item.ref) && item.ref >= 0 && item.ref < world.heap.length); return; }
  if (Object.hasOwn(item, 'capability')) { assert.deepEqual(Object.keys(item), ['capability']); assert.equal(typeof item.capability, 'string'); return; }
  if (Object.hasOwn(item, 'opaque')) { assert.deepEqual(Object.keys(item), ['opaque']); assert.equal(typeof item.opaque, 'string'); return; }
  assert.deepEqual(item, { undefined: true });
 };
 const environment = values => { for (const [binding, item] of Object.entries(values)) { assert.ok(structure.bindings.has(binding)); value(item); } };
 environment(world.globals);
 for (const cell of world.heap) {
  if (cell.kind === 'tuple') cell.items.forEach(value);
  else { assert.equal(cell.kind, 'closure'); assert.ok(structure.ir.functions[cell.value.code]); environment(cell.value.environment); }
 }
 return value;
};
assert.equal(migration.schemaVersion, 1); assert.equal(migration.status, 'bounded-executable-correspondence-evidence');
for (const file of [...migration.implementationFiles, migration.retainedAggregate, migration.retainedOfficialGates, migration.retainedManifest, migration.retainedImportEmissionControl.artifact]) verifyRelativeFingerprint(file);
const migrationAggregate = json(resolve(root, migration.retainedAggregate.file));
const migrationGates = json(resolve(root, migration.retainedOfficialGates.file));
const migrationManifest = json(resolve(root, migration.retainedManifest.file));
for (const file of [migrationAggregate.kernel, ...migrationAggregate.dependencies, migrationAggregate.runner, migrationAggregate.manifest, migrationAggregate.officialGates]) verifyRelativeFingerprint(file);
assert.equal(migration.cases.length, 17); assert.equal(new Set(migration.cases.map(item => item.name)).size, 17);
assert.equal(migrationAggregate.fixtures.length, 17); assert.equal(migrationManifest.fixtures.length, 17);
let migrationDetailed = 0, migrationCompact = 0, migrationRaised = 0;
const migrationAdmissions = new Map();
const migrationExpected = new Map([
 ['01-shared-cell', []], ['02-independent-cells', []], ['03-compound-rhs-order', []], ['04-parenthesized-member', []], ['05-alpha-staged', []],
 ['06-accessor-object', ['SOURCE_INITIALIZATION', 'SOURCE_EXPRESSION']], ['07-class-new', ['SOURCE_MODULE', 'SOURCE_EXPRESSION']],
 ['08-unknown-ambient', ['SOURCE_INITIALIZATION']], ['09-unused-unsupported-body', ['SOURCE_EXPRESSION']],
 ['10-shadowed-math', ['SOURCE_INITIALIZATION', 'SOURCE_EXPRESSION']], ['11-empty-runtime-import', ['SOURCE_IMPORT']],
 ['12-inline-type-only-import', ['SOURCE_IMPORT']], ['13-tsx-owned-sidecar', ['SOURCE_FILE']],
 ['14-generic-number-operations', []], ['15-owned-import-alias', []], ['16-forward-local-capture', ['SOURCE_FORWARD_CAPTURE', 'SOURCE_FORWARD_CAPTURE']], ['17-host-result-schema', []],
]);
for (const item of migration.cases) {
 const directory = resolve(root, 'pure-state-source-fixtures/controls', item.name);
 const aggregate = migrationAggregate.fixtures.find(entry => entry.name === item.name), gates = migrationGates.fixtures.find(entry => entry.name === item.name), manifest = migrationManifest.fixtures.find(entry => entry.name === item.name);
 assert.ok(aggregate && gates && manifest); assert.equal(manifest.directory, `controls/${item.name}`);
 for (const file of [item.admission, item.ir, ...item.rawOfficialEvidence]) verifyRelativeFingerprint(file);
 const admission = readAuditWire(resolve(root, item.admission.file)), ir = readAuditWire(resolve(root, item.ir.file));
 const structure = verifyMigrationAdmission(admission, ir, directory); migrationAdmissions.set(item.name, { admission, ir, structure, directory });
 assert.equal(item.migrationAdmitted, admission.accepted); assert.equal(item.migrationAdmitted, manifest.expectedAdmission);
 assert.deepEqual(item.issueCodes, admission.issues.map(issue => issue.code)); assert.deepEqual(item.issueCodes, migrationExpected.get(item.name));
 assert.equal(item.checkedBodies, admission.functions.filter(Boolean).length); assert.equal(item.irSha256, admission.irSha256);
 assert.deepEqual(item.sourceHashes, admission.sourceHashes); assert.deepEqual(item.configHashes, admission.configHashes);
 assert.equal(aggregate.accepted, item.migrationAdmitted); assert.deepEqual(aggregate.admission, item.admission); assert.deepEqual(aggregate.ir, item.ir);
 assert.deepEqual(aggregate.scenarios, item.scenarios); assert.deepEqual(aggregate.checks, item.integrityChecks);
 assert.deepEqual(item.officialGates, gates.gates); assert.equal(gates.sourceUnchanged, true);
 assert.deepEqual(json(resolve(root, item.rawOfficialEvidence.find(file => file.file.endsWith('/result.json')).file)), gates);
 assert.deepEqual(item.officialGates.map(gate => [gate.command, gate.exitCode, gate.signal, gate.error]), [['check', 0, null, null], ['build', 0, null, null], ['lint', 1, null, null]]);
 for (const file of [...gates.sourceHashes, ...manifest.sourceHashes]) assert.equal(hash(resolve(directory, file.file)), file.sha256);
 assert.equal(hash(resolve(directory, 'dist/probe/probe.js')), gates.emittedSha256);
 if (item.migrationAdmitted) { assert.deepEqual(item.builtImports, aggregate.builtImports); verifyAdtBuild(item.builtImports, { importEdges: admission.imports }, directory); }
 else assert.equal(item.scenarios.length, 0);
 for (const scenario of item.scenarios) {
  assert.equal(scenario.matches, true);
  if (!scenario.artifact) {
   migrationCompact += 1;
   if (scenario.input) assert.deepEqual(encodeAuditWire(decodeAuditWire(scenario.input)), scenario.input);
   if (Array.isArray(scenario.result)) assert.deepEqual(encodeAuditWire(decodeAuditWire(scenario.result)), scenario.result);
   else { assert.equal(scenario.mode, 'typed-host-throw'); assert.equal(scenario.result, 'host-failure'); }
   continue;
  }
  migrationDetailed += 1; verifyRelativeFingerprint(scenario.artifact);
  const witness = readAuditWire(resolve(root, scenario.artifact.file));
  assert.equal(witness.fixture, item.name); assert.equal(witness.mode, scenario.mode); assert.equal(witness.matches, true);
  assert.deepEqual(encodeAuditWire(witness.initial), scenario.input); assert.equal(witness.hostEvents.length, scenario.requests);
  assert.equal(witness.sourceOutcome, scenario.outcome); assert.equal(witness.nativeOutcome, scenario.outcome);
  assert.equal(scenario.outcome, scenario.mode === 'throw' ? 'raised' : 'done'); if (scenario.outcome === 'raised') migrationRaised += 1;
  assert.deepEqual(witness.hostEvents.map(event => event.depth), scenario.mode.startsWith('reentry') ? [0, 1] : [0]);
  const validateValue = verifyMigrationWorld(witness.finalWorld, admission, structure); validateValue(witness.sourceValue);
  for (const event of witness.hostEvents) { validateValue(event.receiver); event.arguments.forEach(validateValue); event.cellAtCall.forEach(validateValue); assert.equal(typeof event.scalar, 'number'); }
  const relations = new Set(); for (const relation of witness.objectRelations) { assert.ok(!relations.has(relation.ref)); relations.add(relation.ref); assert.equal(witness.finalWorld.heap[relation.ref].kind, relation.kind); }
 }
}
assert.equal(migrationDetailed, 175); assert.equal(migrationCompact, 23); assert.equal(migrationRaised, 35);
for (const item of migration.inheritedRejections) {
 verifyRelativeFingerprint(item.admission); const admission = readAuditWire(resolve(root, item.admission.file));
 assert.equal(admission.accepted, false); assert.deepEqual(admission.issues.map(issue => issue.code), item.issueCodes);
 assert.equal(admission.kernelSha256, hash(resolve(root, 'pure-state-source.mjs')));
 assert.deepEqual({ name: item.name, admission: item.admission }, migrationAggregate.inheritedRejects.find(entry => entry.name === item.name));
}
for (const history of migration.historicalRepairs) {
 for (const file of history.retainedFiles) verifyRelativeFingerprint(file);
 const reproductionFile = history.retainedFiles.find(file => file.file.endsWith('/reproduction.json')); assert.ok(reproductionFile);
 assert.deepEqual(json(resolve(root, reproductionFile.file)), history.reproduction);
 for (const file of history.reproduction.files) assert.equal(hash(resolve(dirname(resolve(root, reproductionFile.file)), file.file)), file.sha256);
}
assert.deepEqual(migration.results, { fixtureExpectations: 17, migrationAdmitted: 8, migrationUnknown: 9, additionalInheritedRejections: 2,
 officialCheckPasses: 17, officialBuildPasses: 17, officialLintPasses: 0, compiledCorrespondenceScenarios: 198, allCorrespondenceScenariosMatched: true });
assert.deepEqual(migrationAggregate.counts, { fixtures: 17, admitted: 8, rejected: 9, comparedScenarios: 198, comparisonsMatched: true });
assert.equal(migration.cases.filter(item => item.migrationAdmitted).length, 8);
assert.ok(migration.purpose.includes('not an authoring purity exemption'));
assert.ok(migration.machine.schemaBoundary.includes('opaque'));
record('Imperative migration retains source-selected function/IR/heap identity, separate production rejection and 198 bounded compiled correspondence records', {
 report: 'experiments/pure-state-source-results.json', sha256: hash(resolve(root, 'pure-state-source-results.json')),
 fixtures: migration.cases.length, migrationAdmitted: 8, unknown: 9, productionLintAccepted: 0, detailedWorldWitnesses: migrationDetailed, compactResultWitnesses: migrationCompact,
 scope: 'Artifact, AST location, binding, IR reference, heap graph and retained witness integrity. The retained native-match and freezing assertions are execution evidence, not independently replayed here; compact records do not contain full transition chains. Migration admits a legacy imperative fragment, not pure authoring. Opaque schemas have no structural conformance guarantee, and descendant worlds do not enforce linear ownership.', limits: migration.limitations,
});
const progress = json(resolve(root, 'progress-state-report.json'));
const progressDirectory = resolve(root, 'cases/59-progress-state');
assert.equal(progress.schema, 'progress-state-integration/1'); assert.equal(progress.status, 'frozen-for-independent-review');
for (const [file, sha] of Object.entries(progress.hashes)) assert.equal(hash(resolve(progressDirectory, file)), sha);
for (const [file, sha] of Object.entries(progress.dependencyHashes)) assert.equal(hash(resolve(root, file)), sha);
assert.equal(hash(progress.compiler.path), progress.compiler.sha256); assert.equal(progress.compiler.version, inventoryParser.version);
assert.equal(progress.runtime.node, numberEvidence.runtime.version);
assert.equal(hash(progress.source.sourcePath), progress.source.sourceSha256); assert.equal(hash(progress.source.collectorPath), progress.source.collectorSha256);
assert.equal(progress.source.sourcePath, scheduling.source.path); assert.equal(progress.source.sourceSha256, scheduling.source.sha256);
assert.equal(progress.source.previousSchedulingRunnerSha256, hash(resolve(schedulingDirectory, 'run.mjs')));
assert.equal(progress.source.spans.length, 14); assert.deepEqual(progress.source.telemetry, scheduling.source.telemetry);
for (const [index, span] of progress.source.spans.entries()) {
 assert.equal(span.path, index === 4 ? progress.source.collectorPath : progress.source.sourcePath);
 const excerpt = text(span.path).split('\n').slice(span.startLine - 1, span.endLine).join('\n') + '\n';
 assert.equal(span.text, excerpt); assert.equal(span.sha256, digest(excerpt));
 if (index >= 5) { const { path, ...prior } = span; assert.deepEqual(prior, scheduling.source.spans[index - 5]); }
}
assert.deepEqual(progress.source.spans.slice(0, 5).map(span => [span.startLine, span.endLine]), [[527, 540], [542, 568], [570, 575], [577, 596], [381, 387]]);
const progressProducer = inventoryParser.createSourceFile('standalone.mjs', text(resolve(progressDirectory, 'standalone.mjs')), inventoryParser.ScriptTarget.ESNext, true);
let progressAdditionalTypes, progressCountTelemetry;
const findProgressScaffold = node => {
 if (inventoryParser.isVariableDeclaration(node) && node.name.getText(progressProducer) === 'additionalTypes') {
  assert.ok(inventoryParser.isNoSubstitutionTemplateLiteral(node.initializer)); progressAdditionalTypes = node.initializer.text;
 }
 if (inventoryParser.isVariableDeclaration(node) && node.name.getText(progressProducer) === 'countTelemetry') {
  assert.ok(inventoryParser.isArrayLiteralExpression(node.initializer)); progressCountTelemetry = node.initializer.elements.map(pair => {
   assert.ok(inventoryParser.isArrayLiteralExpression(pair)); return pair.elements.map(value => { assert.ok(inventoryParser.isStringLiteral(value)); return value.text; });
  });
 }
 inventoryParser.forEachChild(node, findProgressScaffold);
}; findProgressScaffold(progressProducer);
assert.equal(typeof progressAdditionalTypes, 'string'); assert.deepEqual(progressCountTelemetry, progress.source.countTelemetry);
const progressScaffold = scheduling.source.scaffold
 .replace('type TProgressState = [number, number, number, number];', 'type TProgressState = [number, number, number, number, number, number, number, number];')
 .replace('const configure = (observer: typeof observe) => { observe = observer; };', 'let countObserve: (stage: string, value: number) => void = () => {};\nconst configure = (observer: typeof observe, counter: typeof countObserve = () => {}) => { observe = observer; countObserve = counter; };') + progressAdditionalTypes;
assert.equal(progressScaffold, progress.source.scaffold); assert.equal(digest(progressScaffold), progress.source.scaffoldSha256);
const progressOriginals = progress.source.spans.slice(5).map(span => span.text);
let progressInstrumented = [...progressOriginals];
for (const [before, after] of [...progress.source.telemetry.map(item => [item.before, item.after]), ...progressCountTelemetry]) {
 assert.equal(progressInstrumented.reduce((count, chunk) => count + chunk.split(before).length - 1, 0), 1);
 progressInstrumented = progressInstrumented.map(chunk => chunk.replace(before, after));
}
const progressCalculations = progress.source.spans.slice(0, 4).map(span => span.text).join('\n'), progressSend = progress.source.spans[4].text;
const progressOracleSource = progressScaffold + '\n' + progressCalculations + '\n' + progressSend + '\n' + progressInstrumented.join('\n')
 + '\nexport { configure, progressReporterFor, progressSend, transferCompleteFor, transferFoldFor, gateTransfer };\n';
assert.equal(progressOracleSource, text(resolve(progressDirectory, 'oracle/src/oracle/oracle.ts'))); assert.equal(digest(progressOracleSource), progress.source.assembledSha256);
const progressMigrationScaffold = progressScaffold.slice(0, progressScaffold.indexOf('const ZERO')) + 'const ZERO = 0;\nconst TRUE = true;\n' + progressAdditionalTypes;
assert.equal(progressMigrationScaffold, progress.source.migrationScaffold); assert.equal(digest(progressMigrationScaffold), progress.source.migrationScaffoldSha256);
const progressMigrationSource = progressMigrationScaffold + '\n' + progressCalculations + '\n' + progressSend + '\n' + progressOriginals[4]
 + '\nexport { progressReporterFor, progressSend, transferCompleteFor };\n';
assert.equal(progressMigrationSource, text(resolve(progressDirectory, 'migration/src/oracle/oracle.ts'))); assert.equal(digest(progressMigrationSource), progress.source.migrationSourceSha256);
const progressDeclarations = source => new Map(source.split(/(?=^const )/m).filter(body => body.startsWith('const ')).map(body => [body.slice(6, body.indexOf(':')), body.split(/\nexport /)[0].trim()]));
assert.equal(progress.schedulerLineage.before, resolve(schedulingDirectory, 'src/scheduling/scheduling.ts'));
assert.equal(progress.schedulerLineage.after, resolve(progressDirectory, 'src/scheduling/scheduling.ts'));
assert.equal(hash(progress.schedulerLineage.before), progress.schedulerLineage.beforeSha256); assert.equal(hash(progress.schedulerLineage.after), progress.schedulerLineage.afterSha256);
const oldProgressDeclarations = progressDeclarations(text(progress.schedulerLineage.before)), newProgressDeclarations = progressDeclarations(text(progress.schedulerLineage.after));
assert.deepEqual(progress.schedulerLineage.declarations, [...newProgressDeclarations].map(([name, body]) => ({ name,
 previousSha256: oldProgressDeclarations.has(name) ? digest(oldProgressDeclarations.get(name)) : null, currentSha256: digest(body),
 disposition: !oldProgressDeclarations.has(name) ? 'new' : oldProgressDeclarations.get(name) === body ? 'verbatim' : 'adapted' })));
assert.deepEqual(['verbatim', 'adapted', 'new'].map(kind => progress.schedulerLineage.declarations.filter(item => item.disposition === kind).length), [15, 9, 8]);
assert.ok([...oldProgressDeclarations.keys()].every(name => newProgressDeclarations.has(name)));
assert.equal(progress.commands.length, 9);
for (const directory of ['cases/59-progress-state', 'cases/59-progress-state/oracle', 'cases/59-progress-state/migration']) {
 const commands = progress.commands.filter(item => item.directory === directory); assert.equal(commands.length, 3);
 verifyRecordedGates(commands, [0, 0, 1]); assert.deepEqual(commands.map(item => item.command), ['check', 'build', 'lint']);
 const lint = commands[2], findings = progress.lintEvidence.findings.find(item => item.directory === directory); assert.ok(findings);
 const diagnostics = (lint.stdout + lint.stderr).split('\n').flatMap(line => {
  const match = line.match(/^(.+\.tsx?):(\d+) (.+)$/); return match ? [{ path: match[1], line: Number(match[2]), message: match[3] }] : [];
 });
 assert.equal(findings.exitCode, lint.exitCode); assert.equal(findings.totalRetainedFindings, diagnostics.length);
 assert.deepEqual(Object.values(findings.groups).flat().sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), diagnostics.sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
}
assert.deepEqual(progress.lintEvidence.findings.map(item => item.totalRetainedFindings), [436, 211, 183]);
assert.deepEqual(Object.values(progress.lintEvidence.findings[0].groups).map(items => items.length), [17, 327, 47, 45]);
verifyNumberAdmission(progress.admission, progressDirectory); assert.equal(progress.admission.accepted, true); assert.equal(progress.admission.functions.length, 49);
verifyAdtBuild(progress.builtImports, progress.admission, progressDirectory);
const progressMigrationStructure = verifyMigrationAdmission(progress.migration.admission, progress.migration.ir, resolve(progressDirectory, 'migration'));
assert.equal(progress.migration.admission.accepted, true); assert.equal(progress.migration.admission.functions.length, 8);
verifyAdtBuild(progress.migration.builtImports, { importEdges: progress.migration.admission.imports }, resolve(progressDirectory, 'migration'));
const progressScenarios = new Map();
for (const item of progress.standalone) {
 assert.ok(!progressScenarios.has(item.name)); const scenario = decodeAuditWire(item.scenarioWire); assert.equal(scenario.name, item.name); progressScenarios.set(item.name, scenario);
 assert.deepEqual(item.resultWire, item.nativeResultWire); assert.deepEqual(item.worldWire, item.nativeWorldWire); assert.deepEqual(item.requests, item.nativeRequests);
 for (const wire of [item.resultWire, item.worldWire, ...item.requests]) assert.deepEqual(encodeAuditWire(decodeAuditWire(wire)), wire);
 assert.equal(item.consumed, scenario.script.length);
}
assert.equal(progress.standalone.length, 20);
for (const item of progress.migration.observations) {
 const standalone = progress.standalone.find(row => row.name === item.name); assert.ok(standalone);
 assert.deepEqual(item.outcomeWire, standalone.resultWire); assert.deepEqual(item.stateWire, standalone.worldWire); assert.deepEqual(item.requests, standalone.requests); assert.equal(item.consumed, standalone.consumed);
}
assert.equal(progress.migration.observations.length, 19); assert.equal(new Set(progress.migration.observations.map(item => item.name)).size, 19);
assert.equal(progress.migration.exclusions.length, 1); assert.equal(progress.migration.exclusions[0].name, 'file-size-read-after-factory');
assert.deepEqual([...progress.migration.observations.map(item => item.name), progress.migration.exclusions[0].name].sort(), [...progressScenarios.keys()].sort());
for (const item of progress.pipelines.observations) {
 const scenario = decodeAuditWire(item.scenarioWire); assert.equal(scenario.name, item.name); assert.ok(!progressScenarios.has(item.name)); progressScenarios.set(item.name, scenario);
 const native = decodeAuditWire(item.nativeWire);
 assert.deepEqual(item.events, native.events); assert.deepEqual(item.flowsWire, encodeAuditWire(native.flows)); assert.deepEqual(item.resultWire, encodeAuditWire(native.result));
 assert.deepEqual(item.finalWorldWire, encodeAuditWire(native.world)); assert.deepEqual(item.requests, native.requests);
 assert.ok(item.jobs.length > 0 && item.jobs.length <= 100);
}
assert.equal(progress.pipelines.observations.length, 12);
const progressMutant = 'control-mutated-count-stage';
progressScenarios.set(progressMutant, progressScenarios.get('pipeline-normal'));
assert.equal(progress.parityRecords.length, 556);
for (const [index, item] of progress.parityRecords.entries()) {
 assert.equal(item.call, index + 1); assert.ok(progressScenarios.has(item.scenario));
 const fns = progress.admission.functions.filter(fn => fn.name === item.function); assert.equal(fns.length, 1); const fn = fns[0];
 verifyNumberObservation({ parameters: fn.parameters, result: fn.result, nodes: progress.admission.schemaNodes }, item.inputWire, item.interpretedWire);
 assert.deepEqual(item.interpretedWire, item.emittedWire);
 assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= progress.admission.resourcePolicy.interpreterSteps);
 for (const branch of item.branchTrace) {
  assert.ok(progress.admission.sourceHashes.some(source => source.file === branch.file)); const lines = text(resolve(progressDirectory, branch.file)).split('\n');
  assert.ok(branch.line > 0 && branch.line <= lines.length && branch.column > 0 && branch.column <= lines[branch.line - 1].length + 1); assert.equal(typeof branch.selected, 'boolean');
 }
}
const progressWorldProjection = world => world.heap.slice(0, 4).map(cell => { assert.equal(cell.kind, 'tuple'); return cell.items; });
const progressCallContexts = new Map(), progressFinalMachines = new Map();
for (const name of [...progress.pipelines.observations.map(item => item.name), progressMutant]) {
 const scenario = progressScenarios.get(name), calls = progress.parityRecords.filter(item => item.scenario === name);
 let cursor = 0, responseCursor = 0, mutations = 0; const jobs = [], requests = [];
 const consume = (fn, input, context) => {
  const item = calls[cursor++]; assert.ok(item); assert.equal(item.function, fn); assert.deepEqual(item.inputWire, encodeAuditWire(input));
  if (context) progressCallContexts.set(item.call, context); return decodeAuditWire(item.interpretedWire);
 };
 let machine = consume('start', [scenario.config, scenario.world, scenario.environment]);
 while (machine.jobs[0] !== 'nil') {
  const job = machine.jobs[1]; jobs.push(job); assert.ok(jobs.length <= 100);
  let action = null;
  if (job[0] === 'reaction' && job[2][0] === 'fulfilled') {
   if (job[1][0][0] === 'transfer') action = { kind: 'report', environment: scenario.environment[2], input: ['transferring', machine.world[scenario.environment[1] === 'file-a' ? 2 : 3][0], 0, true] };
   if (job[1][0][0] === 'complete') action = { kind: 'complete', environment: scenario.environment, count: machine.count };
  }
  const context = { job: jobs.length, action }; let drive = consume('step', [machine], context);
  while (drive[0] !== 'ready') {
   const reply = scenario.script[responseCursor++]; assert.ok(reply); assert.equal(reply.kind, drive[0]); assert.equal(reply.id, drive[2][1]); assert.deepEqual(reply.actions, []);
   requests.push(encodeAuditWire({ operation: drive[2], world: drive[1].world }));
   drive = consume(drive[0] === 'clock' ? 'respondClock' : 'respondListener', [drive, drive[1].world, reply.reply], context);
  }
  machine = drive[1];
  if (name === progressMutant && job[0] === 'reaction' && job[1][0][0] === 'gate-select' && job[2][0] === 'fulfilled') { assert.equal(machine.count, 2); machine = { ...machine, count: 99 }; mutations += 1; }
 }
 assert.equal(cursor, calls.length); assert.equal(responseCursor, scenario.script.length); assert.equal(mutations, name === progressMutant ? 1 : 0);
 progressFinalMachines.set(name, machine);
 if (name !== progressMutant) {
  const observation = progress.pipelines.observations.find(item => item.name === name);
  assert.deepEqual(jobs, observation.jobs); assert.deepEqual(requests, observation.requests); assert.deepEqual(archiveList(machine.events), observation.events);
  assert.deepEqual(encodeAuditWire(archiveList(machine.flows)), observation.flowsWire); assert.deepEqual(encodeAuditWire(machine.world), observation.finalWorldWire);
  const last = archiveList(machine.events).filter(event => event[0] !== 'pulse').at(-1);
  assert.deepEqual(encodeAuditWire(last[0] === 'rejected' ? { status: 'rejected', reason: last[1] } : { status: 'fulfilled', value: machine.count }), observation.resultWire);
 }
}
const verifyProgressSourceRecords = records => {
 const previousWorlds = new Map(), priorContinuations = new Map();
 for (const [index, item] of records.entries()) {
  assert.equal(item.index, index + 1); assert.ok(progressScenarios.has(item.scenario));
  const inputWorld = decodeAuditWire(item.inputWorldWire), world = decodeAuditWire(item.worldWire);
  const inputValue = verifyMigrationWorld(inputWorld, progress.migration.admission, progressMigrationStructure);
  const outputValue = verifyMigrationWorld(world, progress.migration.admission, progressMigrationStructure);
  const previous = previousWorlds.get(item.scenario);
  if (previous) {
   assert.deepEqual(inputWorld.globals, previous.globals); assert.deepEqual(inputWorld.heap.slice(0, previous.heap.length), previous.heap);
   if (inputWorld.heap.length !== previous.heap.length) { assert.equal(records, progress.migration.records); assert.equal(item.index, 78); assert.equal(item.scenario, 'independent-run-reentry'); assert.equal(inputWorld.heap.length, previous.heap.length + 2); }
  }
  else assert.deepEqual(progressWorldProjection(inputWorld), progressScenarios.get(item.scenario).world);
  assert.ok(world.heap.length >= inputWorld.heap.length); previousWorlds.set(item.scenario, world);
  const input = decodeAuditWire(item.inputWire);
  if (item.operation === 'resume') {
   assert.ok(['normal', 'throw'].includes(input.kind)); inputValue(input.value);
   const retained = priorContinuations.get(item.scenario) ?? [];
   assert.ok(retained.some(wire => JSON.stringify(wire) === JSON.stringify(item.inputContinuationWire)));
  } else {
   assert.ok(Array.isArray(input)); input.forEach(inputValue);
   const target = decodeAuditWire(item.targetWire);
   if (typeof target === 'string') assert.ok(Object.hasOwn(progress.migration.ir.exported, target));
   else { inputValue(target); assert.equal(inputWorld.heap[target.ref].kind, 'closure'); }
  }
  assert.ok(['done', 'raised', 'request'].includes(item.kind)); const value = decodeAuditWire(item.valueWire);
  if (item.kind === 'request') {
   assert.equal(typeof value.capability, 'string'); outputValue(value.receiver); value.arguments.forEach(outputValue);
   assert.ok(progress.migration.ir.schemas[value.resultSchema]); assert.ok(item.continuationWire);
   const continuations = priorContinuations.get(item.scenario) ?? []; continuations.push(item.continuationWire); priorContinuations.set(item.scenario, continuations);
  } else { outputValue(value); assert.equal(item.continuationWire, null); }
  assert.ok(Number.isInteger(item.steps) && item.steps > 0 && item.steps <= progress.migration.admission.stepLimit);
  for (const step of item.trace) { assert.ok(progress.migration.ir.nodes[step.node]); assert.equal(progress.migration.ir.nodes[step.node].kind, step.kind); }
 }
};
verifyProgressSourceRecords(progress.migration.records); verifyProgressSourceRecords(progress.pipelines.sourceRecords);
assert.equal(progress.migration.records.length, 108); assert.equal(progress.pipelines.sourceRecords.length, 90);
for (const join of progress.pipelines.sourceJoins) {
 assert.ok(progressScenarios.has(join.scenario)); const call = progress.parityRecords[join.pureCall - 1]; assert.ok(call); assert.equal(call.scenario, join.scenario);
 assert.deepEqual(join.worldWire, join.sourceWorldWire); const pure = decodeAuditWire(call.interpretedWire);
 assert.deepEqual(encodeAuditWire(pure[1].world), join.worldWire);
 const context = progressCallContexts.get(join.pureCall); assert.ok(context); assert.equal(join.job, context.job); assert.deepEqual(join.actionWire, encodeAuditWire(context.action));
 assert.ok(Number.isInteger(join.job) && join.job >= 0);
 if (join.phase === 'request') {
  assert.deepEqual(join.requestWire, join.sourceRequestWire); assert.deepEqual(encodeAuditWire(pure[2]), join.requestWire);
  const source = progress.pipelines.sourceRecords[join.sourceRecord - 1]; assert.equal(source.scenario, join.scenario); assert.equal(source.kind, 'request');
  assert.deepEqual(encodeAuditWire(progressWorldProjection(decodeAuditWire(source.worldWire))), join.sourceWorldWire);
 } else {
  assert.equal(join.phase, 'return'); assert.ok(join.firstSourceRecord > 0 && join.firstSourceRecord <= join.lastSourceRecord);
  const source = progress.pipelines.sourceRecords[join.lastSourceRecord - 1]; assert.equal(source.scenario, join.scenario);
  assert.deepEqual(encodeAuditWire(progressWorldProjection(decodeAuditWire(source.worldWire))), join.sourceWorldWire);
  const outcome = decodeAuditWire(join.sourceOutcomeWire); assert.equal(pure[0], 'ready');
  const target = pure[1].store[context.action.kind === 'report' ? 9 : 8];
  if (outcome.kind === 'raised') assert.deepEqual(target[0], ['settled', ['rejected', outcome.error]]);
  else if (context.action.kind === 'complete') { assert.deepEqual(outcome.value, ['count', pure[1].count]); assert.deepEqual(target[0], ['settled', ['fulfilled', 'complete']]); }
  else assert.deepEqual(outcome.value, ['report']);
 }
}
assert.equal(progress.pipelines.sourceJoins.length, 67); assert.equal(progress.pipelines.controls.length, 1);
const progressControl = progress.pipelines.controls[0], progressNormal = progress.pipelines.observations.find(item => item.name === 'pipeline-normal');
assert.equal(progressControl.verdict, 'rejected'); assert.equal(progressControl.mutation.stage, 'after-gate-before-complete');
assert.deepEqual(progressControl.mutation.originalWire, ['number', '2']); assert.deepEqual(progressControl.mutation.replacementWire, ['number', '99']);
assert.deepEqual(progressControl.sameEvents, progressNormal.events); assert.deepEqual(progressControl.sameWorldWire, progressNormal.finalWorldWire);
assert.deepEqual(progressControl.nativeFlowsWire, progressNormal.flowsWire); assert.deepEqual(progressControl.nativeOutcomeWire, progressNormal.resultWire);
assert.notDeepEqual(progressControl.mutatedFlowsWire, progressControl.nativeFlowsWire); assert.notDeepEqual(progressControl.mutatedOutcomeWire, progressControl.nativeOutcomeWire);
assert.equal(decodeAuditWire(progressControl.mutatedOutcomeWire).value, 100); assert.equal(decodeAuditWire(progressControl.nativeOutcomeWire).value, 3);
assert.deepEqual(encodeAuditWire(archiveList(progressFinalMachines.get(progressMutant).flows)), progressControl.mutatedFlowsWire);
assert.deepEqual(encodeAuditWire(progressFinalMachines.get(progressMutant).world), progressControl.sameWorldWire); assert.equal(progressFinalMachines.get(progressMutant).count, 100);
assert.equal(progress.independentExpectations.length, 26); assert.equal(new Set(progress.independentExpectations.map(item => item.name)).size, 26);
for (const item of progress.independentExpectations) { assert.deepEqual(item.observedWire, item.expectedWire); assert.deepEqual(encodeAuditWire(decodeAuditWire(item.observedWire)), item.observedWire); }
const progressEvidenceProjections = await import('./cases/59-progress-state/evidence.mjs');
assert.deepEqual(progressEvidenceProjections.independentAssertions(progress.standalone, progress.pipelines), progress.independentExpectations);
const progressSplit = rows => [rows.filter(item => item.scenario !== progressMutant).length, rows.filter(item => item.scenario === progressMutant).length];
assert.deepEqual(progressSplit(progress.parityRecords), [517, 39]); assert.deepEqual(progressSplit(progress.pipelines.sourceRecords), [82, 8]); assert.deepEqual(progressSplit(progress.pipelines.sourceJoins), [61, 6]);
assert.deepEqual(progress.counts, { standaloneScenarios: 20, standaloneSourceMigrationScenarios: 19, standaloneSourceMigrationExcluded: 1, standaloneSourceMigrationCalls: 108,
 pipelineScenarios: 12, countMutationControls: 1, pureSourceInterpretedEmittedCalls: 556, purePositiveCalls: 517, pureMutationControlCalls: 39,
 pipelineSourceCalls: 90, pipelinePositiveSourceCalls: 82, pipelineMutationSourceCalls: 8, pipelineSourceJoins: 67, pipelinePositiveSourceJoins: 61, pipelineMutationSourceJoins: 6, independentAssertions: 26 });
record('Selected SWR progress and completion source retains lossless numeric/world/request joins with native scheduling and an observation-discriminating payload control', {
 report: 'experiments/progress-state-report.json', sha256: hash(resolve(root, 'progress-state-report.json')), counts: progress.counts,
 productionLint: { accepted: false, parent: 436, progress: 17, copiedScheduler: 327, nestedMigration: 47, nestedNative: 45 },
 scope: 'Source/build/schema/wire, retained world-lineage and observation integrity only. Source migration covers synchronous report/completion bodies and owned helpers; the native extracted oracle supplies Promise timing evidence. The payload mutation is an observer discriminator, not a source-code mutant. Nineteen of twenty standalone scenarios have migration replay; downstream owned listener bodies, arbitrary schedules, pipeline reentry and global purity remain unresolved.', limits: progress.limitations,
});
const typingObligations = json(resolve(root, 'source-typing-obligations-report.json'));
const typingDirectory = resolve(root, 'cases/60-source-typing-obligations');
assert.equal(typingObligations.schemaVersion, 1); assert.equal(typingObligations.status, 'bounded executable research evidence');
for (const file of [typingObligations.producer, typingObligations.observations, typingObligations.gates, typingObligations.manifest, ...typingObligations.frozenDependencies]) verifyRelativeFingerprint(file);
const typingAggregate = json(resolve(root, typingObligations.observations.file)), typingGates = json(resolve(root, typingObligations.gates.file)), typingManifest = json(resolve(root, typingObligations.manifest.file));
assert.deepEqual(typingAggregate.frozenBefore, typingAggregate.frozenAfter); assert.deepEqual(typingAggregate.frozenBefore, typingObligations.frozenDependencies);
assert.equal(typingObligations.frozenDependenciesUnchanged, true);
for (const file of [typingAggregate.manifest, typingAggregate.gates, typingAggregate.producer]) verifyRelativeFingerprint(file);
assert.equal(hash(typingAggregate.node.path), typingAggregate.node.sha256);
assert.equal(typingObligations.fixtures.length, 8); assert.equal(typingAggregate.fixtures.length, 8); assert.equal(typingGates.fixtures.length, 8); assert.equal(typingManifest.fixtures.length, 8);
const typingExpected = new Map([
 ['01-direct-alias', { input: [0], output: 1, fault: 'RETURN_DOMAIN', lint: 1 }],
 ['02-helper-alias', { input: [0], output: 1, fault: 'RETURN_DOMAIN', lint: 1 }],
 ['03-string-plus', { input: ['left', 'right'], output: 'leftright', fault: 'NUMERIC_DOMAIN', lint: 1 }],
 ['04-broad-cell', { input: [0], output: 1, fault: null, lint: 0 }],
 ['05-fresh-copy', { input: [0], output: 0, fault: null, lint: 1 }],
 ['06-correlated-discriminant', { input: [['number', 1]], output: ['text', 1], fault: 'RETURN_DOMAIN', lint: 1 }],
 ['07-contextual-void', { input: [], output: false, fault: null, lint: 1 }],
 ['08-numeric-heap-flow', { input: [0], output: 'x1', fault: 'NUMERIC_DOMAIN', lint: 0 }],
]);
for (const fixtures of [typingObligations.fixtures, typingAggregate.fixtures, typingGates.fixtures, typingManifest.fixtures]) assert.deepEqual(fixtures.map(item => item.name), [...typingExpected.keys()]);
let typingScenarioCount = 0, typingDone = 0, typingFaults = 0;
for (const fixture of typingObligations.fixtures) {
 const expected = typingExpected.get(fixture.name); assert.ok(expected); const directory = resolve(root, fixture.directory);
 const aggregate = typingAggregate.fixtures.find(item => item.name === fixture.name), gates = typingGates.fixtures.find(item => item.name === fixture.name), manifest = typingManifest.fixtures.find(item => item.name === fixture.name);
 assert.ok(aggregate && gates && manifest); assert.equal(directory, resolve(typingDirectory, manifest.directory));
 for (const key of Object.keys(aggregate)) assert.deepEqual(fixture[key], aggregate[key]);
 for (const file of [fixture.producer, ...Object.values(fixture.artifacts), ...fixture.sourceFiles, ...fixture.compilerInputs, ...fixture.emittedFiles]) verifyRelativeFingerprint(file);
 for (const file of [...gates.sourceHashes, ...gates.renderedCompilerInputs, ...gates.emittedFiles, ...manifest.sourceHashes]) assert.equal(hash(resolve(directory, file.file)), file.sha256);
 assert.equal(gates.sourceUnchanged, true); assert.equal(gates.sourceExecuted, false);
 assert.deepEqual(fixture.gates.map(item => [item.command, item.exitCode, item.signal]), [['check', 0, null], ['build', 0, null], ['lint', expected.lint, null]]);
 assert.deepEqual(fixture.gates, gates.gates.map(({ command, exitCode, signal }) => ({ command, exitCode, signal })));
 for (const item of fixture.rawGates) {
  const gate = gates.gates.find(gate => gate.command === item.command); assert.ok(gate); assert.equal(item.exitCode, gate.exitCode); assert.equal(item.signal, gate.signal); assert.equal(gate.error, null);
  for (const stream of ['stdout', 'stderr']) { verifyRelativeFingerprint(item[stream]); assert.equal(hash(resolve(typingDirectory, gate[stream].file)), gate[stream].sha256); assert.equal(item[stream].sha256, gate[stream].sha256); }
 }
 const admission = json(resolve(root, fixture.artifacts.admission.file)), ir = readAuditWire(resolve(root, fixture.artifacts.ir.file));
 const structure = verifyMigrationAdmission(admission, ir, directory); assert.equal(admission.accepted, true); assert.equal(fixture.admissionAccepted, true); assert.equal(fixture.irSha256, admission.irSha256);
 const observations = json(resolve(root, fixture.artifacts.observations.file)), types = json(resolve(root, fixture.artifacts.types.file));
 assert.equal(observations.name, fixture.name); assert.equal(observations.declaredResult, fixture.declaredResult); assert.deepEqual(observations.sourceHashes, admission.sourceHashes); assert.deepEqual(observations.configHashes, admission.configHashes);
 assert.deepEqual(observations.officialGates, fixture.gates); verifyAdtBuild(observations.builtImports, { importEdges: admission.imports }, directory);
 assert.equal(observations.sourcePaths.length, ir.nodes.length);
 for (const [id, node] of ir.nodes.entries()) {
  const recorded = observations.sourcePaths[id]; assert.equal(recorded.id, id); assert.equal(recorded.kind, node.kind); assert.deepEqual(recorded.source, node.source);
  assert.deepEqual(recorded.termWire, encodeAuditWire(node)); assert.equal(recorded.sourceLine, text(resolve(directory, node.source.file)).split('\n')[node.source.line - 1]);
 }
 assert.equal(hash(types.compiler.path), types.compiler.sha256); assert.equal(types.compiler.version, inventoryParser.version); verifyRelativeFingerprint(types.config);
 assert.equal(types.compiler.sha256, admission.compilerSha256); assert.equal(types.compiler.path, progress.compiler.path);
 assert.equal(resolve(root, types.config.file), resolve(directory, 'tsconfig.json')); assert.equal(types.config.sha256, admission.configHashes.find(item => item.file === 'tsconfig.json').sha256);
 const parsedConfig = inventoryParser.readConfigFile(resolve(directory, 'tsconfig.json'), inventoryParser.sys.readFile); assert.equal(parsedConfig.error, undefined);
 const config = inventoryParser.parseJsonConfigFileContent(parsedConfig.config, inventoryParser.sys, directory); assert.equal(config.errors.length, 0);
 const program = inventoryParser.createProgram(config.fileNames, config.options), checker = program.getTypeChecker(), typeRows = [];
 const typeText = node => checker.typeToString(checker.getTypeAtLocation(node));
 for (const source of program.getSourceFiles().filter(source => source.fileName.startsWith(resolve(directory, 'src') + '/'))) {
  const visit = node => {
   if (inventoryParser.isVariableDeclaration(node) || inventoryParser.isElementAccessExpression(node) || inventoryParser.isCallExpression(node) || inventoryParser.isBinaryExpression(node) || inventoryParser.isArrowFunction(node) || inventoryParser.isReturnStatement(node)) {
    const at = source.getLineAndCharacterOfPosition(node.getStart()); const file = relative(directory, source.fileName);
    const row = { kind: inventoryParser.SyntaxKind[node.kind], file, line: at.line + 1, column: at.character + 1, offset: node.getStart(), text: node.getText(), type: typeText(node) };
    if (inventoryParser.isVariableDeclaration(node)) row.binding = `${file}:${node.getStart()}`;
    if (inventoryParser.isBinaryExpression(node)) Object.assign(row, { operator: node.operatorToken.getText(), leftType: typeText(node.left), rightType: typeText(node.right) });
    if (inventoryParser.isCallExpression(node)) row.resultType = typeText(node);
    if (inventoryParser.isReturnStatement(node) && node.expression) row.expressionType = typeText(node.expression);
    typeRows.push(row);
   } inventoryParser.forEachChild(node, visit);
  }; visit(source);
 }
 assert.deepEqual(types.observations, typeRows);
 assert.deepEqual(fixture.sourceOperationSites, typeRows.filter(row => ['BinaryExpression', 'ReturnStatement', 'CallExpression'].includes(row.kind)));
 assert.equal(observations.scenarios.length, fixture.name === '06-correlated-discriminant' ? 2 : 1);
 assert.deepEqual(observations.scenarios.map(item => item.name), fixture.name === '06-correlated-discriminant' ? ['primary', 'already-text'] : ['primary']);
 for (const scenario of observations.scenarios) {
  typingScenarioCount += 1; assert.equal(scenario.expectationMatched, true); assert.equal(scenario.native.kind, 'done');
  const primary = scenario.name === 'primary'; const input = primary ? expected.input : [['text', 'payload']], output = primary ? expected.output : ['text', 'payload'], fault = primary ? expected.fault : null;
  assert.deepEqual(scenario.inputWire, encodeAuditWire(input)); assert.deepEqual(scenario.native.valueWire, encodeAuditWire(output));
  assert.equal(scenario.native.returnsArgumentZero, fixture.name === '06-correlated-discriminant');
  assert.deepEqual(scenario.native.argumentsAfterWire, encodeAuditWire(fixture.name === '06-correlated-discriminant' ? [output] : input));
  const initialWorld = decodeAuditWire(scenario.initialWorldWire); verifyMigrationWorld(initialWorld, admission, structure);
  const graph = decodeAuditWire(scenario.graphWire); assert.ok(Array.isArray(graph.cells) && Array.isArray(graph.roots)); assert.equal(graph.roots.length, input.length);
  const graphIds = new Map(graph.cells.map((cell, index) => [cell.id, index])); assert.equal(graphIds.size, graph.cells.length);
  const graphReference = value => {
   if (value && typeof value === 'object' && Object.hasOwn(value, 'ref')) { assert.ok(graphIds.has(value.ref)); return { ref: graphIds.get(value.ref) }; }
   return value;
  };
  assert.deepEqual(initialWorld.heap.slice(0, graph.cells.length), graph.cells.map(cell => ({ kind: 'tuple', items: cell.items.map(graphReference) })));
  const roots = graph.roots.map(graphReference);
  const decodeGraph = value => value && typeof value === 'object' && Object.hasOwn(value, 'ref') ? graph.cells.find(cell => cell.id === value.ref).items.map(decodeGraph) : value;
  assert.deepEqual(graph.roots.map(decodeGraph), input);
  const modeled = scenario.migration; assert.equal(modeled.initialWorldUnchanged, true);
  if (fault) {
   typingFaults += 1; assert.equal(modeled.kind, 'inspector-fault'); assert.equal(modeled.code, fault); assert.equal(modeled.returnsCurrentWorld, false);
   assert.equal(modeled.message, fault === 'RETURN_DOMAIN' ? 'Result violates the source return-type bound' : 'Numeric operations require primitive Numbers; coercion is excluded');
   assert.ok(!modeled.ownProperties.includes('world')); assert.ok(!Object.hasOwn(modeled, 'completionWire')); assert.ok(modeled.classification.includes('not a modeled source Raised completion'));
  } else {
   typingDone += 1; assert.equal(modeled.kind, 'done'); assert.deepEqual(modeled.valueWire, scenario.native.valueWire); assert.deepEqual(modeled.argumentsAfterWire, scenario.native.argumentsAfterWire); assert.equal(modeled.returnsArgumentZero, scenario.native.returnsArgumentZero);
   const completion = decodeAuditWire(modeled.completionWire); assert.equal(completion.kind, 'done'); const validate = verifyMigrationWorld(completion.world, admission, structure); validate(completion.value);
   assert.ok(completion.steps > 0 && completion.steps <= admission.stepLimit);
   for (const step of completion.trace) assert.equal(ir.nodes[step.node].kind, step.kind);
   const expand = value => value && typeof value === 'object' && Object.hasOwn(value, 'ref') ? completion.world.heap[value.ref].items.map(expand) : value;
   assert.deepEqual(encodeAuditWire(expand(completion.value)), modeled.valueWire);
   assert.deepEqual(encodeAuditWire(roots.map(expand)), modeled.argumentsAfterWire);
   assert.equal(modeled.returnsArgumentZero, Boolean(completion.value && typeof completion.value === 'object' && Object.hasOwn(completion.value, 'ref') && roots[0] && typeof roots[0] === 'object' && roots[0].ref === completion.value.ref));
  }
  const recorded = fixture.observations.find(item => item.scenario === scenario.name); assert.ok(recorded); assert.deepEqual(recorded.inputWire, scenario.inputWire); assert.deepEqual(recorded.native, scenario.native);
  const { completionWire, initialWorldUnchanged, ...publicModel } = modeled;
  assert.deepEqual(recorded.migration, fault ? modeled : publicModel);
  const summary = fixture.scenarios.find(item => item.name === scenario.name); assert.deepEqual(summary, { name: scenario.name, nativeKind: 'done', migrationKind: modeled.kind, migrationCode: modeled.code ?? null, expectationMatched: true });
 }
}
assert.deepEqual(typingObligations.summary, { fixtures: 8, officialCheckPass: 8, officialBuildPass: 8, officialLintPass: 2, migrationAdmitted: 8, scenarios: 9, nativeDone: 9, migrationDone: 4, migrationFaults: 5 });
assert.deepEqual(typingAggregate.summary, typingObligations.summary); assert.equal(typingScenarioCount, 9); assert.equal(typingDone, 4); assert.equal(typingFaults, 5);
assert.deepEqual(typingObligations.history.map(item => item.directory.split('/').at(-1)), ['08-before-formatting', '08-with-anf']);
for (const snapshot of typingObligations.history) for (const file of snapshot.retainedFiles) verifyRelativeFingerprint(file);
const typingInitial08 = text(resolve(typingDirectory, 'history/08-before-formatting/fixture/src/probe/probe.ts'));
const typingCurrent08 = text(resolve(typingDirectory, 'fixtures/08-numeric-heap-flow/src/probe/probe.ts'));
const typingArrowBody = body => { const start = body.indexOf('const probe:'); assert.ok(start >= 0); return body.slice(start); };
assert.equal(typingArrowBody(typingInitial08), typingArrowBody(typingCurrent08)); assert.equal(typingObligations.case08MinimalChange.finalBodyEqualsInitialBody, true);
assert.equal(digest(typingArrowBody(typingCurrent08)), typingObligations.case08MinimalChange.bodySha256);
record('Source typing obligations retain compiler judgments, two production-lint passes and distinct native results versus migration host diagnostics', {
 report: 'experiments/source-typing-obligations-report.json', sha256: hash(resolve(root, 'source-typing-obligations-report.json')), fixtures: 8, scenarios: 9,
 officialCheckPass: 8, officialBuildPass: 8, officialLintPass: 2, migrationAdmitted: 8, migrationNormalResults: 4, migrationHostDiagnostics: 5,
 scope: 'Source/config/build/IR/type-query and retained execution-record integrity. Static admission is distinct from runtime success: the five migration diagnostics are host Errors without the transient latest world, not source Raised completions. These finite witnesses identify preservation obligations; they supply no emitter, lowering-ready certificate or new authoring exemption.', limits: typingObligations.limits,
});
const loweringAstFiles = new Map();
const verifyLoweringMetadata = (certificate, admission, ir) => {
 const payload = certificate.payload; assert.equal(digest(JSON.stringify(payload)), certificate.certificateSha256);
 assert.equal(payload.version, 'source-lowering-prerequisites-v1'); assert.equal(payload.status, 'prerequisite-metadata-only');
 assert.ok(payload.purpose.includes('no runtime target or preservation claim'));
 const identity = payload.identities; assert.equal(identity.baseIRSha256, admission.irSha256);
 for (const file of [...identity.sourceHashes, ...identity.configurationHashes]) assert.equal(hash(resolve(payload.root, file.file)), file.sha256);
 assert.deepEqual(identity.sourceHashes.filter(item => item.file.endsWith('.ts')), admission.sourceHashes);
 for (const file of [identity.migrationKernel, identity.analyzer, identity.wire]) verifyRelativeFingerprint(file);
 assert.equal(hash(identity.compiler.file), identity.compiler.sha256); assert.equal(identity.compiler.version, inventoryParser.version);
 for (const file of identity.compiler.libraryFiles) assert.equal(hash(file.file), file.sha256);
 const allowedPaths = new Set([...identity.sourceHashes.map(file => resolve(payload.root, file.file)), ...identity.compiler.libraryFiles.map(file => file.file)]);
 const span = item => {
  assert.ok(item && Number.isInteger(item.start) && Number.isInteger(item.end)); const path = resolve(payload.root, item.file); assert.ok(allowedPaths.has(path));
  if (!loweringAstFiles.has(path)) {
   const sf = inventoryParser.createSourceFile(path, text(path), inventoryParser.ScriptTarget.ESNext, true), nodes = new Map();
   const visit = node => { nodes.set(`${node.getStart(sf)}:${node.getEnd()}:${node.kind}`, node); inventoryParser.forEachChild(node, visit); }; visit(sf); loweringAstFiles.set(path, { sf, nodes });
  }
  const { sf, nodes } = loweringAstFiles.get(path); const ast = nodes.get(`${item.start}:${item.end}:${item.syntaxKindId}`); assert.ok(ast);
  assert.equal(inventoryParser.SyntaxKind[ast.kind], item.syntaxKind); assert.equal(digest(sf.text.slice(item.start, item.end)), item.textSha256);
  const at = sf.getLineAndCharacterOfPosition(item.start); assert.equal(item.line, at.line + 1); assert.equal(item.column, at.character + 1); return ast;
 };
 const walkSpans = value => {
  if (value === null || typeof value !== 'object') return;
  if (Object.hasOwn(value, 'textSha256')) {
   span(value); if (Object.hasOwn(value, 'id')) assert.equal(value.id, `${value.file}:${value.start}:${value.end}:${value.syntaxKind}`);
  }
  for (const child of Object.values(value)) walkSpans(child);
 }; walkSpans(payload);
 const typeRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < payload.typeGraph.length);
 const signatureRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < payload.signatureGraph.length);
 const nodeRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < payload.nodes.length);
 const binderMap = new Map(payload.genericBinders.map(item => [item.id, item])); assert.equal(binderMap.size, payload.genericBinders.length);
 for (const item of payload.genericBinders) {
  const ast = span(item.declaration); assert.ok(inventoryParser.isTypeParameterDeclaration(ast)); assert.equal(ast.name.text, item.name); assert.equal(ast.parent, span(item.owner));
  assert.equal(item.id, `${item.declaration.file}:${item.declaration.start}:${item.declaration.end}:${item.declaration.syntaxKind}`);
 }
 const binder = item => { if (item.status === 'source-binder') assert.ok(binderMap.has(item.id)); else assert.equal(item.status, 'unknown'); };
 for (const [id, type] of payload.typeGraph.entries()) {
  assert.equal(type.id, id); assert.notEqual(type.kind, 'pending'); assert.equal(typeof type.display, 'string'); assert.equal(typeof type.flags, 'number');
  for (const argument of type.alias?.arguments ?? []) typeRef(argument);
  if (type.kind === 'variable') { binder(type.binder); for (const key of ['declaredConstraint', 'baseConstraint', 'declaredDefault']) if (type[key] !== null) typeRef(type[key]); assert.equal(type.obligation.status, 'unresolved-variable'); }
  else if (type.kind === 'number-literal') numberFromAtomAudit(type.atom);
  else if (type.kind === 'union' || type.kind === 'intersection') (type.choices ?? type.parts).forEach(typeRef);
  else if (type.kind === 'indexed-access') { typeRef(type.object); typeRef(type.index); }
  else if (type.kind === 'conditional') { typeRef(type.check); typeRef(type.extends); }
  else if (type.kind === 'substitution') { typeRef(type.base); typeRef(type.constraint); }
  else if (type.kind === 'tuple') { assert.equal(typeof type.readonly, 'boolean'); type.elements.forEach(element => { typeRef(element.type); assert.equal(typeof element.flags, 'number'); }); }
  else if (type.kind === 'array') typeRef(type.element);
  else if (type.kind === 'external-object') type.arguments.forEach(typeRef);
  else if (type.kind === 'object') { type.callSignatures.forEach(signatureRef); type.constructSignatures.forEach(signatureRef); type.fields.forEach(field => typeRef(field.type)); type.indices.forEach(index => { typeRef(index.key); typeRef(index.value); }); }
  else assert.ok(['literal', 'primitive', 'unsupported'].includes(type.kind));
 }
 for (const [id, signature] of payload.signatureGraph.entries()) { assert.equal(signature.id, id); signature.typeParameters.forEach(typeRef); signature.parameters.forEach(parameter => typeRef(parameter.type)); typeRef(signature.result); }
 assert.equal(payload.nodes.length, ir.nodes.length); assert.equal(payload.joins.total, ir.nodes.length); assert.equal(payload.joins.exact, ir.nodes.length);
 const productions = ['literal', 'variable', 'array', 'closure', 'get', 'assign', 'unary', 'binary', 'conditional', 'intrinsic', 'call-member', 'call', 'block', 'declare', 'return', 'throw', 'discard', 'if'];
 assert.deepEqual(Object.keys(payload.joins.coverage), productions);
 for (const kind of productions) assert.deepEqual(payload.joins.coverage[kind], ir.nodes.flatMap((node, id) => node.kind === kind ? [id] : []));
 const arrowOwner = ast => { for (let parent = ast.parent; parent; parent = parent.parent) if (inventoryParser.isArrowFunction(parent)) return parent; return null; };
 const arrowAsts = payload.functions.map(fn => span(fn.source));
 for (const [id, node] of payload.nodes.entries()) {
  assert.equal(node.id, id); assert.equal(node.kind, ir.nodes[id].kind); assert.equal(node.joinStatus, 'exact-structural-join');
  assert.deepEqual({ file: node.source.file, line: node.source.line, column: node.source.column }, ir.nodes[id].source);
  const ast = span(node.source), owner = arrowAsts.indexOf(arrowOwner(ast)); assert.equal(node.ownerCode, owner < 0 ? null : owner);
  if (node.type !== null) typeRef(node.type); assert.equal(node.migrationSchema, ir.nodes[id].schema ?? ir.nodes[id].resultSchema ?? null);
  assert.ok(['source', 'ambient-undefined', 'concise-arrow-return', 'bare-return-undefined'].includes(node.role));
  if (node.role === 'bare-return-undefined') assert.deepEqual(node.syntheticValue, { kind: 'primitive', name: 'undefined' }); else assert.equal(node.syntheticValue, null);
 }
 for (const [code, fn] of payload.functions.entries()) {
  assert.equal(fn.code, code); const old = ir.functions[code]; assert.ok(old); assert.equal(fn.parameterBinding, old.parameter); assert.equal(fn.migrationParameterSchema, old.parameterSchema); assert.equal(fn.migrationReturnSchema, old.returnSchema);
  assert.ok(inventoryParser.isArrowFunction(arrowAsts[code])); assert.equal(digest(arrowAsts[code].getText()), old.syntaxSha256);
  assert.deepEqual({ file: fn.source.file, line: fn.source.line, column: fn.source.column }, { file: old.file, line: old.line, column: old.column });
  for (const key of ['parameterType', 'implementationType', 'contextualType', 'bindingType']) if (fn[key] !== null) typeRef(fn[key]); signatureRef(fn.implementationSignature);
  assert.deepEqual(fn.directVariableUses, ir.nodes.flatMap((node, id) => node.kind === 'variable' && payload.nodes[id].ownerCode === code ? [id] : []));
  assert.deepEqual(fn.nestedCodes, arrowAsts.flatMap((ast, index) => arrowOwner(ast) === arrowAsts[code] ? [index] : []));
  for (const key of ['lexicalLocalCaptures', 'globalBindings']) for (const capture of fn[key]) {
   const declaration = span(capture.declaration); assert.equal(capture.binding, `${capture.declaration.file}:${capture.declaration.start}`); typeRef(capture.declaredType); assert.equal(capture.valueTargets.status, 'unknown');
   assert.equal(Boolean(arrowOwner(declaration)), key === 'lexicalLocalCaptures');
   for (const id of capture.useNodes) { nodeRef(id); assert.equal(ir.nodes[id].kind, 'variable'); assert.equal(ir.nodes[id].binding, capture.binding); assert.ok(payload.nodes[id].source.start >= fn.source.start && payload.nodes[id].source.end <= fn.source.end); }
  }
  for (const edge of fn.globalCodeEdges) assert.ok(ir.functions[edge]);
  for (const site of fn.returnSites) { nodeRef(site.node); assert.equal(ir.nodes[site.node].kind, 'return'); assert.equal(site.valueNode, ir.nodes[site.node].expression); assert.equal(site.valueType, payload.nodes[site.valueNode].type); assert.deepEqual(site.syntheticValue, payload.nodes[site.valueNode].syntheticValue); }
  assert.equal(fn.argumentCaptureSeparation.status, 'unknown'); assert.equal(fn.returnObligation.status, 'unknown');
 }
 assert.deepEqual(payload.calls.map(call => call.node).sort((a,b)=>a-b), ir.nodes.flatMap((node,id)=>['call','call-member','intrinsic'].includes(node.kind)?[id]:[]));
 for (const call of payload.calls) {
  const node = ir.nodes[call.node]; typeRef(call.calleeType); call.sourceSignatures.forEach(signatureRef); if (call.resolvedSignature !== null) signatureRef(call.resolvedSignature);
  call.callableComponents.forEach(component => { typeRef(component.type); component.signatures.forEach(signatureRef); }); call.sourceGenericBinders.forEach(binder); call.explicitTypeArguments.forEach(typeRef); typeRef(call.staticResultType);
  assert.equal(call.arguments.length, node.args.length); call.arguments.forEach((argument, index) => { assert.equal(argument.position, index); assert.equal(argument.spread, node.args[index].spread); typeRef(argument.type); });
  if (call.substitutions.status === 'explicit-source-substitution') { assert.equal(call.substitutions.mapping.length, call.explicitTypeArguments.length); call.substitutions.mapping.forEach((entry,index) => { binder(entry.binder); assert.deepEqual(entry.binder,call.sourceGenericBinders[index]); assert.equal(entry.type,call.explicitTypeArguments[index]); }); }
  else assert.ok(['unknown','not-generic'].includes(call.substitutions.status));
  if (call.targets.status === 'direct-owned-arrow') { assert.equal(call.targets.codes.length, 1); assert.equal(span(call.targets.declaration), arrowAsts[call.targets.codes[0]]); }
  else if (call.targets.status === 'source-resolved-intrinsic') { assert.equal(call.targets.name,node.intrinsic); assert.deepEqual(call.targets.declarations,node.binding); }
  else assert.equal(call.targets.status,'unknown'); assert.equal(call.resultPreservation.status,'unknown');
 }
 assert.deepEqual(payload.storageViews.map(item=>item.node).sort((a,b)=>a-b),ir.nodes.flatMap((node,id)=>['get','assign','call-member'].includes(node.kind)?[id]:[]));
 for(const item of payload.storageViews) { assert.equal(item.operation,ir.nodes[item.node].kind); assert.equal(item.literalSlot,ir.nodes[item.node].index); for(const key of ['baseType','slotType','assignedValueType','expressionResultType'])if(item[key]!==null)typeRef(item[key]); assert.equal(item.allocationIdentity.status,'unknown'); assert.equal(item.invariantRegion.status,'unknown'); }
 assert.deepEqual(payload.numericObligations.map(item=>item.node).sort((a,b)=>a-b),ir.nodes.flatMap((node,id)=>node.kind==='unary'||node.kind==='binary'&&!['===','!=='].includes(node.operator)||node.kind==='assign'&&node.operator!=='='||node.kind==='intrinsic'?[id]:[]));
 for(const item of payload.numericObligations) { item.operands.forEach(operand=>{typeRef(operand.type);assert.equal(typeof operand.staticPrimitiveNumber,'boolean');}); assert.equal(item.staticPrecondition,item.operands.every(operand=>operand.staticPrimitiveNumber)?'satisfied-by-source-types-only':'not-established-as-primitive-Number'); assert.equal(item.executionPrecondition.status,'unknown'); }
 for(const item of payload.declarations) { const declaration=ir.nodes[item.node].declarations[item.index];assert.ok(declaration);assert.equal(item.binding,declaration.binding);assert.equal(item.initializerNode,declaration.expression);typeRef(item.declaredType);typeRef(item.initializerType);assert.equal(item.aliasRelation.status,'unknown'); }
 assert.deepEqual(payload.obligations.map(item=>[item.topic,item.status]), [['source/IR correspondence','checked-structural-join'],['source typing','external-premise'],['allocation/alias/whole-product invariant','unknown'],['generic correlation','unknown'],['target generation and source equivalence','not-implemented']]);
};
const loweringAnalysis = json(resolve(root, 'source-lowering-analysis-results.json'));
assert.equal(loweringAnalysis.schemaVersion, 1); assert.equal(loweringAnalysis.status, 'source-linked prerequisite metadata; no lowering or preservation certificate');
for (const file of [loweringAnalysis.producer, loweringAnalysis.analyzer, ...loweringAnalysis.dependenciesBefore, ...loweringAnalysis.sourceReports]) verifyRelativeFingerprint(file);
assert.deepEqual(loweringAnalysis.dependenciesBefore, loweringAnalysis.dependenciesAfter); assert.equal(loweringAnalysis.frozenDependenciesUnchanged, true); assert.equal(hash(loweringAnalysis.node.path), loweringAnalysis.node.sha256);
assert.deepEqual(loweringAnalysis.projects.map(item=>item.name), ['59-progress-migration', ...typingObligations.fixtures.map(item=>`60-${item.name}`), 'coverage']);
const loweringCertificates = new Map();
for (const project of loweringAnalysis.projects) {
 verifyRelativeFingerprint(project.certificate); const certificate=json(resolve(root,project.certificate.file)), payload=certificate.payload, evidence=project.officialEvidence;
 assert.equal(payload.root,resolve(root,project.directory)); assert.equal(project.status,payload.status); assert.equal(project.certificateSha256,certificate.certificateSha256); assert.equal(project.baseIRSha256,payload.identities.baseIRSha256);
 assert.deepEqual(project.replay,{status:'exact-replay',certificateSha256:certificate.certificateSha256});
 assert.deepEqual(evidence.sourceHashes,payload.identities.sourceHashes); assert.deepEqual(evidence.configurationHashes,payload.identities.configurationHashes);
 for(const file of [...evidence.retainedFiles,...(evidence.logs??[]),...(evidence.retainedArtifacts??[])])verifyRelativeFingerprint(file);
 for(const key of ['retainedReport','retainedGates','retainedObservations'])if(evidence[key])verifyRelativeFingerprint(evidence[key]);
 let admission,ir;
 if(project.name==='59-progress-migration') {
  admission=progress.migration.admission;ir=progress.migration.ir;
  assert.equal(evidence.retainedReport.sha256,hash(resolve(root,'progress-state-report.json')));
  assert.deepEqual(evidence.commands,progress.commands.filter(item=>item.directory==='cases/59-progress-state/migration').map(item=>({command:item.command,exitCode:item.exitCode,signal:item.signal,stdoutSha256:digest(item.stdout),stderrSha256:digest(item.stderr)})));
 } else if(project.name.startsWith('60-')) {
  const fixture=typingObligations.fixtures.find(item=>`60-${item.name}`===project.name);assert.ok(fixture);
  admission=json(resolve(root,fixture.artifacts.admission.file));ir=readAuditWire(resolve(root,fixture.artifacts.ir.file));
  assert.deepEqual(evidence.commands,fixture.gates);assert.deepEqual(evidence.observedScenarios,fixture.scenarios);
  assert.equal(evidence.retainedGates.sha256,typingObligations.gates.sha256);assert.equal(evidence.retainedObservations.sha256,typingObligations.observations.sha256);
 } else {
  const admissionFile=evidence.retainedArtifacts.find(item=>item.file.endsWith('admission.json'));
  const irFile=evidence.retainedArtifacts.find(item=>item.file.endsWith('ir.wire.json'));assert.ok(admissionFile&&irFile);
  admission=json(resolve(root,admissionFile.file));ir=readAuditWire(resolve(root,irFile.file));
  const retained=json(resolve(root,evidence.retainedGates.file));assert.deepEqual(evidence.commands,retained.commands);
  for(const command of retained.commands)for(const key of ['stdout','stderr'])assert.equal(hash(resolve(payload.root,command[key].file)),command[key].sha256);
 }
 verifyMigrationAdmission(admission,ir,payload.root);verifyLoweringMetadata(certificate,admission,ir);loweringCertificates.set(project.name,certificate);
 assert.deepEqual(evidence.commands.map(item=>[item.command,item.exitCode,item.signal]).slice(0,2),[['check',0,null],['build',0,null]]);
 assert.deepEqual(project.metrics,{irNodes:payload.nodes.length,exactJoins:payload.joins.exact,functions:payload.functions.length,typeNodes:payload.typeGraph.length,signatures:payload.signatureGraph.length,genericBinders:payload.genericBinders.length,calls:payload.calls.length,
  lexicalCaptureRelations:payload.functions.reduce((n,item)=>n+item.lexicalLocalCaptures.length,0),numericSites:payload.numericObligations.length,storageViews:payload.storageViews.length});
 const comparison=project.renderedConfigTypeComparisons;
 if(comparison){
  verifyRelativeFingerprint(comparison.artifact);verifyRelativeFingerprint(comparison.config);const retained=json(resolve(root,comparison.artifact.file));assert.equal(comparison.compilerSha256,payload.identities.compiler.sha256);
  const accounted=new Set();
  for(const item of comparison.comparisons){
   assert.ok(!accounted.has(item.observation));accounted.add(item.observation);const old=retained.observations[item.observation];assert.ok(old);
   assert.equal(item.source.file,old.file);assert.equal(item.source.start,old.offset);assert.equal(item.source.textSha256,digest(old.text));assert.equal(item.sameDisplay,true);
   assert.equal(item.renderedConfigDisplay,old.kind==='ReturnStatement'?old.expressionType:old.type);assert.ok(item.views.length>0);
   for(const view of item.views){assert.equal(payload.typeGraph[view.type].display,view.display);assert.equal(view.display,item.renderedConfigDisplay);
    if(view.relation==='implementation-arrow'){assert.equal(payload.functions[view.code].implementationType,view.type);assert.deepEqual(payload.functions[view.code].source,item.source);}
    else if(view.relation==='expression'||view.relation==='return-expression')assert.equal(payload.nodes[view.node].type,view.type);
    else if(view.relation==='tuple-slot-view')assert.ok(payload.storageViews.some(row=>row.node===view.node&&row.slotType===view.type));
    else {assert.equal(view.relation,'declaration');assert.ok(payload.declarations.some(row=>row.node===view.node&&row.declaredType===view.type));}
   }
  }
  for(const item of comparison.unrepresented){assert.ok(!accounted.has(item.observation));accounted.add(item.observation);const old=retained.observations[item.observation];assert.equal(item.kind,old.kind);assert.equal(item.file,old.file);assert.equal(item.offset,old.offset);}
  assert.equal(accounted.size,retained.observations.length);
 }
}
const loweringCoverage=Object.fromEntries(Object.keys(loweringAnalysis.coverage).map(kind=>[kind,loweringAnalysis.projects.flatMap(project=>loweringCertificates.get(project.name).payload.joins.coverage[kind].map(node=>({project:project.name,node})))]));
assert.deepEqual(loweringCoverage,loweringAnalysis.coverage);assert.equal(Object.keys(loweringCoverage).length,18);assert.ok(Object.values(loweringCoverage).every(items=>items.length>0));
assert.equal(loweringAnalysis.controls.length,9);assert.ok(loweringAnalysis.controls.every(item=>item.passed));assert.equal(new Set(loweringAnalysis.controls.map(item=>item.name)).size,9);
const loweringNumber=loweringCertificates.get('60-08-numeric-heap-flow').payload,loweringVoid=loweringCertificates.get('60-07-contextual-void').payload,loweringGap=loweringCertificates.get('coverage').payload;
const loweringControl=name=>{const item=loweringAnalysis.controls.find(item=>item.name===name);assert.ok(item);return item;};
const loweringCollisions=Object.values(Object.groupBy(loweringGap.nodes,item=>`${item.source.file}:${item.source.start}:${item.source.syntaxKind}`)).filter(items=>new Set(items.map(item=>item.source.end)).size>1);
assert.ok(loweringCollisions.length>0);assert.deepEqual(loweringControl('Parent-child zipper resolves same-start AST collisions').groups,loweringCollisions.map(items=>items.map(item=>({node:item.id,start:item.source.start,end:item.source.end,kind:item.source.syntaxKind}))));
assert.deepEqual(loweringControl('Same-spelled generic binders retain distinct declaration identities').binders,loweringGap.genericBinders);
assert.ok(Object.values(Object.groupBy(loweringGap.genericBinders,item=>item.name)).some(items=>items.length>1&&new Set(items.map(item=>item.id)).size===items.length));
assert.deepEqual(loweringControl('Required lexical capture is not an alias/value target solution').codeCaptures,loweringGap.functions.filter(item=>item.lexicalLocalCaptures.length>0).map(item=>({code:item.code,bindings:item.lexicalLocalCaptures.map(capture=>capture.binding)})));
assert.deepEqual(loweringControl('Explicit substitution and inferred unknown remain separate').explicit,loweringGap.calls.filter(item=>item.substitutions.status==='explicit-source-substitution').map(item=>({node:item.node,substitutions:item.substitutions})));
assert.ok(loweringNumber.numericObligations.some(item=>item.operation==='+'&&item.staticPrecondition==='satisfied-by-source-types-only'&&item.executionPrecondition.status==='unknown'));
assert.ok(loweringVoid.functions.some(fn=>loweringVoid.typeGraph[loweringVoid.signatureGraph[fn.implementationSignature].result].name==='number'&&fn.contextualType!==null&&loweringVoid.typeGraph[fn.contextualType].callSignatures?.some(id=>loweringVoid.typeGraph[loweringVoid.signatureGraph[id].result].name==='void')));
assert.ok(loweringCertificates.get('60-03-string-plus').payload.numericObligations.some(item=>item.staticPrecondition==='not-established-as-primitive-Number'));
assert.ok(loweringGap.nodes.some(item=>item.role==='concise-arrow-return'));assert.ok(loweringGap.nodes.some(item=>item.role==='bare-return-undefined'&&item.syntheticValue?.name==='undefined'&&item.type===null));
assert.ok(loweringGap.calls.some(item=>item.substitutions.status==='explicit-source-substitution'&&item.substitutions.mapping.length>0));
assert.ok([...loweringCertificates.values()].some(item=>item.payload.calls.some(call=>call.sourceGenericBinders.length>0&&call.substitutions.status==='unknown')));
assert.ok(loweringGap.functions.some(item=>item.lexicalLocalCaptures.length>0));
assert.equal(loweringAnalysis.tamperControls.length,8);
for(const item of loweringAnalysis.tamperControls){
 const base=loweringCertificates.get(item.baseProject);assert.ok(base);assert.equal(item.baseCertificateSha256,base.certificateSha256);assert.equal(item.passed,true);
 const changed=structuredClone(base), parts=item.change.path.replaceAll('[','.').replaceAll(']','').split('.');let object=changed;
 for(const key of parts.slice(0,-1))object=object[key];object[parts.at(-1)]=item.change.after;
 const modified=digest(JSON.stringify(changed.payload));assert.notEqual(modified,base.certificateSha256);
 assert.equal(item.modifiedCertificateSha256,item.resigned?modified:base.certificateSha256);assert.equal(item.rejectedWith,item.resigned?'CERTIFICATE_REPLAY':'CERTIFICATE_HASH');
}
const loweringSum=key=>loweringAnalysis.projects.reduce((n,item)=>n+item.metrics[key],0);
assert.deepEqual(loweringAnalysis.summary,{projects:10,sourceFiles:[...loweringCertificates.values()].reduce((n,item)=>n+item.payload.identities.sourceHashes.length,0),irNodes:loweringSum('irNodes'),exactJoins:loweringSum('exactJoins'),coveredProductions:18,functions:loweringSum('functions'),typeNodes:loweringSum('typeNodes'),genericBinders:loweringSum('genericBinders'),lexicalCaptureRelations:loweringSum('lexicalCaptureRelations'),signatures:loweringSum('signatures'),calls:loweringSum('calls'),numericSites:loweringSum('numericSites'),storageViews:loweringSum('storageViews'),exactReplays:10,
 renderedConfigTypeComparisons:loweringAnalysis.projects.reduce((n,item)=>n+(item.renderedConfigTypeComparisons?.comparisons.length??0),0),regressionControls:9,rejectedTamperControls:8,officialCheckPass:10,officialBuildPass:10,officialLintPass:2});
record('Source-lowering prerequisite metadata retains exact source/IR identities, structured type and binder graphs, capture/call references and explicit unresolved preservation obligations',{
 report:'experiments/source-lowering-analysis-results.json',sha256:hash(resolve(root,'source-lowering-analysis-results.json')),summary:loweringAnalysis.summary,
 scope:'Artifact, source-span, base-IR, graph-reference, retained type-display and replay/tamper-record integrity. The analyzer is not rerun by this audit; its recorded replay is self-consistency evidence. Eighteen forms and ten projects provide finite metadata coverage, not a source semantics theorem, invariant solver, generated pure implementation or lowering-ready certificate.',limits:loweringAnalysis.limits,
});
const writeRuleTrace = json(resolve(root, 'production-write-rule-trace.json'));
assert.equal(writeRuleTrace.schema, 'production-write-rule-trace/1');
assert.equal(writeRuleTrace.status, 'source-evidence-only');
assert.equal(writeRuleTrace.parser.path, inventory.parser.path);
assert.equal(writeRuleTrace.parser.sha256, inventory.parser.sha256);
let writeTraceIdentities = 0, writeTraceSpans = 0;
const verifyWriteTraceRecord = value => {
 if (!value || typeof value !== 'object') return;
 if (value.path && value.sha256) {
  const bytes = readFileSync(value.path); assert.equal(digest(bytes), value.sha256);
  if (value.bytes !== undefined) assert.equal(bytes.length, value.bytes);
  writeTraceIdentities += 1;
 }
 if (value.path && value.startLine && value.textSha256) {
  const source = text(value.path), excerpt = source.slice(value.startOffsetUtf16, value.endOffsetUtf16Exclusive);
  assert.equal(digest(excerpt), value.textSha256);
  assert.equal(excerpt, source.split('\n').slice(value.startLine - 1, value.endLine).join('\n') + '\n');
  if (value.text !== undefined) assert.equal(excerpt, value.text);
  writeTraceSpans += 1;
 }
 Object.values(value).forEach(verifyWriteTraceRecord);
};
verifyWriteTraceRecord(writeRuleTrace);
assert.equal(writeRuleTrace.files.length, 13); assert.equal(writeRuleTrace.spans.length, 21);
for (const file of writeRuleTrace.files) {
 assert.equal(file.current.path, resolve(writeRuleTrace.roots.current, file.file));
 assert.equal(file.installed.path, resolve(writeRuleTrace.roots.installed, file.file));
 assert.equal(file.current.sha256, file.installed.sha256); assert.equal(file.byteIdentical, true);
}
for (const span of writeRuleTrace.spans) {
 assert.equal(span.current.textSha256, span.installed.textSha256); assert.equal(span.byteIdentical, true);
}
assert.deepEqual(writeRuleTrace.absenceEvidence.scans.map(item => item.name), ['current', 'installed']);
for (const scan of writeRuleTrace.absenceEvidence.scans) {
 assert.equal(scan.root, resolve(writeRuleTrace.roots[scan.name], 'src'));
 assert.deepEqual(scan.manifest.map(item => item.path), inventoryPaths(scan.root).sort());
 assert.equal(digest(JSON.stringify(scan.manifest)), scan.manifestSha256); assert.equal(scan.manifest.length, 104);
 const ruleDirectories = readdirSync(resolve(scan.root, 'lints/rules'), { withFileTypes: true }).filter(item => item.isDirectory()).map(item => item.name).sort();
 assert.deepEqual(scan.ruleDirectories, ruleDirectories);
 assert.ok(!ruleDirectories.includes('mutation-form') && !ruleDirectories.includes('cell-form'));
 assert.deepEqual(scan.queries.map(item => item.id), ['rule-name', 'assignment-token', 'variance-token']);
 for (const query of scan.queries) {
  const matches = scan.manifest.flatMap(file => {
   const source = text(file.path);
   return [...source.matchAll(new RegExp(query.pattern, query.flags))].map(match => ({ path: file.path, offsetUtf16: match.index, line: source.slice(0, match.index).split('\n').length, text: match[0] }));
  });
  assert.deepEqual(query.matches, matches); assert.equal(matches.length, 0);
 }
}
assert.deepEqual(writeRuleTrace.absenceEvidence.registry.map(item => item.file), ['src/engine/pipeline/pipeline.ts', 'src/lints/rules/rules.ts']);
for (const registry of writeRuleTrace.absenceEvidence.registry) {
 assert.equal(registry.parsedUsing, inventory.parser.path);
 const path = resolve(writeRuleTrace.roots.current, registry.file), parsed = inventoryParser.createSourceFile(path, text(path), inventoryParser.ScriptTarget.ESNext, true);
 assert.equal(parsed.parseDiagnostics.length, 0);
 assert.deepEqual(registry.imports, parsed.statements.filter(inventoryParser.isImportDeclaration).map(item => ({ module: item.moduleSpecifier.text, text: item.getText(parsed) })));
 assert.deepEqual(registry.exports, parsed.statements.filter(inventoryParser.isExportDeclaration).map(item => ({ module: item.moduleSpecifier?.text ?? null, text: item.getText(parsed) })));
}
const writeTraceGate = typingGates.fixtures[7]; assert.equal(writeRuleTrace.case60.gates.pointer, '/fixtures/7');
assert.equal(writeRuleTrace.case60.gates.path, resolve(typingDirectory, 'gates.json'));
assert.equal(writeRuleTrace.case60.gates.recordSha256, digest(JSON.stringify(writeTraceGate)));
assert.deepEqual(writeRuleTrace.case60.commands, typingGates.commands);
assert.deepEqual(writeRuleTrace.case60.gateOutcomes, writeTraceGate.gates.map(({ command, exitCode, signal, error }) => ({ command, exitCode, signal, error })));
const writeTraceObservation = json(writeRuleTrace.case60.observations.path).scenarios[0];
for (const key of ['inputWire', 'native', 'migration']) assert.deepEqual(writeRuleTrace.case60.observations[key], writeTraceObservation[key]);
assert.deepEqual(writeTraceObservation.native.valueWire, encodeAuditWire('x1'));
assert.equal(writeTraceObservation.migration.code, 'NUMERIC_DOMAIN');
for (const file of writeRuleTrace.case60.executionChain) assert.equal(text(file.path), file.text);
assert.equal(writeRuleTrace.storageAnalysis.sha256, hash(resolve(root, 'source-lowering-analysis.mjs')));
record('Production write-rule trace retains current and installed source identities, exact predicates, named-rule absence and the accepted numeric alias witness', {
 report: 'experiments/production-write-rule-trace.json', sha256: hash(resolve(root, 'production-write-rule-trace.json')),
 pairedFiles: 13, predicateSpans: 21, checkedFileIdentities: writeTraceIdentities, checkedSpanRecords: writeTraceSpans,
 scope: 'Source, registry syntax, exact lexical absence and retained gate integrity only. No linter semantics theorem, universal absence proof, storage invariant or authoring exemption is inferred.', limits: writeRuleTrace.scope.limitations,
});
const flowControls = json(resolve(root, 'flow-preservation-controls-report.json'));
assert.equal(flowControls.schemaVersion, 1);
assert.equal(flowControls.status, 'frozen executable control packet; solver verdicts recorded separately');
for (const file of [flowControls.producer, flowControls.runner, flowControls.observations, flowControls.manifest, flowControls.gates, ...flowControls.frozenDependencies]) verifyRelativeFingerprint(file);
const flowControlDirectory = resolve(root, 'cases/61-flow-preservation-controls');
const flowControlAggregate = json(resolve(root, flowControls.observations.file)), flowControlGates = json(resolve(root, flowControls.gates.file)), flowControlManifest = json(resolve(root, flowControls.manifest.file));
for (const file of [flowControlGates.producer, flowControlGates.runner, flowControlGates.manifest, ...flowControlGates.environment]) assert.equal(hash(resolve(flowControlDirectory, file.file)), file.sha256);
for (const command of flowControlGates.commands) assert.equal(hash(command.path), command.sha256);
assert.deepEqual(flowControlAggregate.frozenBefore, flowControlAggregate.frozenAfter);
assert.deepEqual(flowControlAggregate.frozenBefore, flowControls.frozenDependencies);
for (const file of [flowControlAggregate.producer, flowControlAggregate.manifest, flowControlAggregate.gates]) verifyRelativeFingerprint(file);
assert.equal(hash(flowControlAggregate.node.path), flowControlAggregate.node.sha256);
const flowControlExpected = new Map([
 ['01-public-alias', [['same-public-cell', 'x1', 'NUMERIC_DOMAIN'], ['distinct-public-cells', 1, null]]],
 ['02-reference-copy', [['fresh-outer-shared-inner', 'x1', 'NUMERIC_DOMAIN']]],
 ['03-branch-repair', [['number-to-number', ['number', 1], null], ['number-to-text', ['text', 'payload'], null], ['text-to-number', ['number', 1], null], ['text-to-text', ['text', 'payload'], null]]],
 ['04-captured-storage', [['two-factories-and-persistent-captures', null, null]]],
 ['05-compound-order', [['old-one-before-rhs-ten', 3, null]]],
 ['06-callee-order', [['old-callee-before-replacement', [11, 21], null]]],
 ['07-callback-reentry', [['no-op-callback', 1, null], ['reentrant-owned-write', 'x1', 'NUMERIC_DOMAIN']]],
 ['08-actual-generic', [['literal-count-refinement', 1, 'RETURN_DOMAIN']]],
]);
for (const rows of [flowControls.fixtures, flowControlAggregate.fixtures, flowControlGates.fixtures, flowControlManifest.fixtures]) assert.deepEqual(rows.map(row => row.name), [...flowControlExpected.keys()]);
const flowControlEntries = new Map(); let flowControlScenarios = 0;
const flowGraphFromWorld = (world, roots) => {
 const cells = [], seen = new Map();
 const value = item => {
  if (!item || typeof item !== 'object' || !Object.hasOwn(item, 'ref')) return item;
  if (seen.has(item.ref)) return { ref: seen.get(item.ref) };
  const actual = world.heap[item.ref]; assert.equal(actual.kind, 'tuple');
  const id = `cell-${cells.length}`, cell = { id, items: [] }; seen.set(item.ref, id); cells.push(cell);
  cell.items = actual.items.map(value); return { ref: id };
 };
 return { cells, roots: roots.map(value) };
};
for (const fixture of flowControls.fixtures) {
 const directory = resolve(root, fixture.directory), aggregate = flowControlAggregate.fixtures.find(row => row.name === fixture.name);
 const gates = flowControlGates.fixtures.find(row => row.name === fixture.name), manifest = flowControlManifest.fixtures.find(row => row.name === fixture.name);
 assert.equal(directory, resolve(flowControlDirectory, manifest.directory));
 for (const key of Object.keys(aggregate)) assert.deepEqual(fixture[key], aggregate[key]);
 for (const file of [...Object.values(fixture.artifacts), ...fixture.sourceFiles, ...fixture.compilerInputs, ...fixture.emittedFiles]) verifyRelativeFingerprint(file);
 for (const file of [...gates.sourceHashes, ...gates.renderedCompilerInputs, ...gates.emittedFiles, ...manifest.sourceHashes]) assert.equal(hash(resolve(directory, file.file)), file.sha256);
 assert.equal(gates.producerSha256, flowControlGates.producer.sha256); assert.equal(gates.runnerSha256, flowControlGates.runner.sha256); assert.equal(gates.manifestSha256, flowControlGates.manifest.sha256);
 assert.equal(gates.sourceUnchanged, true); assert.equal(gates.sourceExecuted, false);
 const lintExit = ['01-public-alias', '02-reference-copy'].includes(fixture.name) ? 0 : 1;
 assert.deepEqual(fixture.gates, gates.gates.map(({ command, exitCode, signal }) => ({ command, exitCode, signal })));
 assert.deepEqual(fixture.gates.map(row => [row.command, row.exitCode, row.signal]), [['check', 0, null], ['build', 0, null], ['lint', lintExit, null]]);
 for (const command of fixture.rawGates) {
  const original = gates.gates.find(row => row.command === command.command); assert.equal(original.error, null);
  assert.equal(original.exitCode, command.exitCode); assert.equal(original.signal, command.signal);
  for (const stream of ['stdout', 'stderr']) { verifyRelativeFingerprint(command[stream]); assert.equal(command[stream].sha256, original[stream].sha256); assert.equal(hash(resolve(flowControlDirectory, original[stream].file)), original[stream].sha256); }
 }
 const admission = json(resolve(root, fixture.artifacts.admission.file)), ir = readAuditWire(resolve(root, fixture.artifacts.ir.file));
 const structure = verifyMigrationAdmission(admission, ir, directory); assert.equal(admission.accepted, true); assert.equal(fixture.admissionAccepted, true); assert.equal(fixture.irSha256, admission.irSha256);
 const observations = json(resolve(root, fixture.artifacts.observations.file)), types = json(resolve(root, fixture.artifacts.types.file));
 flowControlEntries.set(fixture.name, { admission, ir, structure, observations });
 assert.deepEqual(observations.sourceHashes, admission.sourceHashes); assert.deepEqual(observations.configHashes, admission.configHashes);
 verifyAdtBuild(observations.builtImports, { importEdges: admission.imports }, directory);
 assert.equal(types.compiler.path, inventory.parser.path); assert.equal(types.compiler.sha256, inventory.parser.sha256); verifyRelativeFingerprint(types.config);
 for (const site of types.observations) {
  const source = text(resolve(directory, site.file)); assert.equal(source.slice(site.offset, site.offset + site.text.length), site.text);
  const before = source.slice(0, site.offset).split('\n'); assert.equal(site.line, before.length); assert.equal(site.column, before.at(-1).length + 1);
 }
 assert.deepEqual(observations.sourceSites, ir.nodes.map((node, id) => ({ id, kind: node.kind, source: node.source, termWire: encodeAuditWire(node) })));
 const completion = wire => {
  const result = decodeAuditWire(wire); assert.ok(['done', 'raised', 'request'].includes(result.kind));
  const value = verifyMigrationWorld(result.world, admission, structure);
  if (result.kind !== 'request') value(result.value);
  else { value(result.request.receiver); result.request.arguments.forEach(value); }
  for (const step of result.trace ?? []) assert.equal(ir.nodes[step.node].kind, step.kind);
  return result;
 };
 const modelResult = model => {
  if (model.kind === 'inspector-fault') {
   assert.equal(model.carriesCurrentWorld, false); assert.ok(!model.ownProperties.includes('world'));
   assert.ok(!Object.hasOwn(model, 'completionWire')); assert.ok(model.classification.includes('not a source Raised completion'));
   verifyMigrationWorld(decodeAuditWire(model.lastObservableWorldWire), admission, structure);
  } else { assert.equal(model.kind, 'done'); completion(model.completionWire); }
  for (const event of model.events) {
   if (event.kind === 'request') assert.equal(completion(event.suspensionWire).kind, 'request');
   else if (event.kind === 'reply') { verifyMigrationWorld(decodeAuditWire(event.worldWire), admission, structure); assert.equal(decodeAuditWire(event.completionWire).kind, 'normal'); }
   else if (event.evidence) modelResult(event.evidence);
  }
 };
 assert.deepEqual(observations.scenarios.map(row => row.name), flowControlExpected.get(fixture.name).map(row => row[0]));
 assert.equal(fixture.scenarioCount, observations.scenarios.length);
 for (const [index, scenario] of observations.scenarios.entries()) {
  flowControlScenarios += 1; assert.equal(scenario.expectationMatched, true);
  const recorded = fixture.observations[index], expected = flowControlExpected.get(fixture.name)[index]; assert.equal(recorded.name, scenario.name);
  if (!scenario.native) {
   assert.equal(fixture.name, '04-captured-storage'); assert.equal(scenario.nativeAllocationsDistinct, true);
   modelResult(scenario.factoryA); modelResult(scenario.factoryB);
   const a = completion(scenario.factoryA.completionWire), b = completion(scenario.factoryB.completionWire), refs = scenario.modelReferences;
   assert.equal(a.value.ref, refs.pairA); assert.equal(b.value.ref, refs.pairB); assert.notEqual(refs.pairA, refs.pairB);
   assert.deepEqual(b.world.heap[refs.pairA].items, [{ ref: refs.readA }, { ref: refs.writeA }]);
   assert.deepEqual(b.world.heap[refs.pairB].items, [{ ref: refs.readB }, { ref: refs.writeB }]);
   assert.notEqual(refs.readA, refs.readB); assert.notEqual(refs.writeA, refs.writeB);
   assert.equal(b.world.heap[refs.readA].value.code, b.world.heap[refs.readB].value.code);
   assert.equal(b.world.heap[refs.writeA].value.code, b.world.heap[refs.writeB].value.code);
   assert.deepEqual(b.world.heap.slice(0, a.world.heap.length), a.world.heap);
   const capturedA = b.world.heap[refs.readA].value.environment['src/probe/probe.ts:134'];
   const capturedB = b.world.heap[refs.readB].value.environment['src/probe/probe.ts:134'];
   assert.notEqual(capturedA.ref, capturedB.ref);
   for (const [reader, writer, cell] of [[refs.readA, refs.writeA, capturedA], [refs.readB, refs.writeB, capturedB]]) {
    for (const ref of [reader, writer]) for (const binding of ['src/probe/probe.ts:134', 'src/probe/probe.ts:177']) assert.deepEqual(b.world.heap[ref].value.environment[binding], cell);
   }
   const outputs = [1, 11, 0, 'x1', 11, 'x1']; assert.equal(scenario.steps.length, outputs.length);
   let successfulWorld = b.world;
   for (const [stepIndex, step] of scenario.steps.entries()) {
    assert.equal(step.expectationMatched, true); assert.deepEqual(step.native.valueWire, encodeAuditWire(outputs[stepIndex])); modelResult(step.migration);
    if ([3, 5].includes(stepIndex)) { assert.equal(step.migration.code, 'NUMERIC_DOMAIN'); assert.deepEqual(decodeAuditWire(step.migration.lastObservableWorldWire), successfulWorld); }
    else {
     const result = completion(step.migration.completionWire); assert.deepEqual(encodeAuditWire(result.value), step.native.valueWire); successfulWorld = result.world;
     assert.deepEqual(successfulWorld.heap[capturedA.ref].items, [stepIndex >= 2 ? 'x' : 0]); assert.deepEqual(successfulWorld.heap[capturedB.ref].items, [10]);
    }
   }
   assert.deepEqual(recorded.modelReferences, refs); assert.equal(recorded.faultContinuationScope, scenario.faultContinuationScope);
   assert.deepEqual(recorded.steps, scenario.steps.map(step => ({ name: step.name, native: step.native, migrationKind: step.migration.kind, migrationCode: step.migration.code ?? null })));
   continue;
  }
  assert.equal(scenario.native.kind, 'done'); assert.deepEqual(scenario.native.valueWire, encodeAuditWire(expected[1])); modelResult(scenario.migration);
  assert.equal(scenario.migration.code ?? null, expected[2]); assert.deepEqual(recorded.native, scenario.native);
  assert.equal(recorded.migrationKind, scenario.migration.kind); assert.equal(recorded.migrationCode, scenario.migration.code ?? null); assert.deepEqual(recorded.migrationEvents, scenario.migration.events);
  const input = decodeAuditWire(scenario.ingressGraphWire), initial = decodeAuditWire(scenario.initialWorldWire); verifyMigrationWorld(initial, admission, structure);
  const ids = new Map(input.cells.map((cell, index) => [cell.id, index])); assert.equal(ids.size, input.cells.length);
  const mapped = value => value && typeof value === 'object' && Object.hasOwn(value, 'ref') ? { ref: ids.get(value.ref) } : value;
  const roots = input.roots.map(mapped); assert.deepEqual(initial.heap.slice(0, input.cells.length), input.cells.map(cell => ({ kind: 'tuple', items: cell.items.map(mapped) })));
  if (!expected[2]) {
   const result = completion(scenario.migration.completionWire);
   assert.deepEqual(scenario.migration.argumentsAndResultGraphWire, scenario.native.argumentsAndResultGraphWire);
   assert.deepEqual(encodeAuditWire(flowGraphFromWorld(result.world, [...roots, result.value])), scenario.native.argumentsAndResultGraphWire);
   if (fixture.name === '03-branch-repair') assert.equal(result.value.ref, roots[0].ref);
   if (fixture.name === '05-compound-order') assert.deepEqual(result.world.heap[roots[0].ref].items, [3]);
  } else assert.equal(recorded.faultBoundary.carriesCurrentWorld, false);
  if (fixture.name === '01-public-alias') assert.equal(input.roots[0].ref === input.roots[1].ref, index === 0);
  if (['07-callback-reentry', '08-actual-generic'].includes(fixture.name)) {
   const request = completion(scenario.migration.events.find(event => event.kind === 'request').suspensionWire);
   assert.equal(request.request.capability, fixture.name === '07-callback-reentry' ? 'callback' : 'reporter');
   const receiver = encodeAuditWire(flowGraphFromWorld(request.world, [request.request.receiver]));
   assert.deepEqual(receiver, scenario.native.events[0].receiverGraphWire);
   const witness = scenario.migration.events.find(event => Object.hasOwn(event, 'receiverGraphWire')); assert.deepEqual(witness.receiverGraphWire, receiver);
   const reply = scenario.migration.events.find(event => event.kind === 'reply'), replyWorld = decodeAuditWire(reply.worldWire), replyValue = decodeAuditWire(reply.completionWire);
   if (fixture.name === '07-callback-reentry') {
    assert.deepEqual(request.request.arguments, [roots[0]]);
    assert.deepEqual(scenario.native.events[0].beforeWire, encodeAuditWire([0]));
    assert.deepEqual(scenario.native.events[1].afterWire, encodeAuditWire([index === 0 ? 0 : 'x']));
    assert.deepEqual(replyValue, { kind: 'normal', value: 0 });
    const kinds = scenario.migration.events.map(event => event.kind);
    assert.deepEqual(kinds, index === 0 ? ['request', 'receiver-correspondence', 'reply'] : ['request', 'receiver-correspondence', 'owned-reentry', 'reply']);
    if (index === 0) assert.deepEqual(replyWorld, request.world);
    else {
     const nested = completion(scenario.migration.events.find(event => event.kind === 'owned-reentry').evidence.completionWire);
     assert.equal(nested.kind, 'done'); assert.equal(nested.value, 0); assert.deepEqual(replyWorld, nested.world);
     const mutateBinding = ir.exported['src/probe/probe.ts#mutate'], mutateRef = request.world.globals[mutateBinding];
     const mutateCode = request.world.heap[mutateRef.ref].value.code; assert.ok(nested.trace.some(step => step.node === ir.functions[mutateCode].body));
    }
   } else {
    assert.deepEqual(request.request.arguments, ['transferring', null, 0, true]);
    assert.deepEqual(witness.argumentsWire, scenario.native.events[0].reporterArgumentsWire);
    assert.deepEqual(replyWorld, request.world); assert.deepEqual(replyValue, { kind: 'normal', value: { undefined: true } });
    assert.deepEqual(scenario.migration.events.map(event => event.kind), ['request', 'reporter-state', 'reply']);
    assert.ok(types.observations.some(row => row.kind === 'CallExpression' && row.text === 'transferCompleteFor<TRefinedDeps>(...deps)'));
    assert.ok(types.observations.some(row => row.kind === 'CallExpression' && row.text === 'complete<0>(0)'));
    assert.ok(types.observations.some(row => row.kind === 'ReturnStatement' && row.expressionType === '0'));
   }
   if (expected[2]) assert.deepEqual(decodeAuditWire(scenario.migration.lastObservableWorldWire), replyWorld);
  }
 }
}
assert.equal(flowControlScenarios, 13);
assert.deepEqual(flowControls.summary, { fixtures: 8, officialCheckPass: 8, officialBuildPass: 8, officialLintPass: 2, migrationAdmitted: 8, scenarios: 13, allExpectationsMatched: true });
assert.deepEqual(flowControlAggregate.summary, flowControls.summary);
const controlProvenance = flowControls.actualSourceProvenance;
for (const key of ['original', 'copy', 'independentCaller', 'callerTypes']) verifyRelativeFingerprint(controlProvenance[key]);
assert.equal(controlProvenance.original.sha256, controlProvenance.copy.sha256); assert.equal(controlProvenance.copiedByteForByte, true);
const actualControl = flowControlEntries.get('08-actual-generic'), actualRequest = decodeAuditWire(actualControl.observations.scenarios[0].migration.events.find(event => event.kind === 'request').suspensionWire);
const countSnapshot = controlProvenance.countVersusProgressSnapshot;
assert.equal(actualRequest.continuation.env[countSnapshot.countBinding].ref, countSnapshot.countLocation);
assert.equal(actualRequest.continuation.env[countSnapshot.dependencyBinding].ref, countSnapshot.dependencyLocation);
assert.deepEqual(actualRequest.world.heap[countSnapshot.countLocation].items, countSnapshot.countItems); assert.deepEqual(countSnapshot.countItems, [0]);
assert.equal(actualRequest.world.heap[countSnapshot.dependencyLocation].items[3].ref, countSnapshot.progressLocation);
assert.deepEqual(actualRequest.world.heap[countSnapshot.progressLocation].items, countSnapshot.progressItems); assert.equal(countSnapshot.progressItems[1], 1); assert.equal(countSnapshot.progressItems[3], 7);
record('Eight source-flow controls retain alias graphs, persistent captures, evaluation order, request receivers and the literal-refined generic dependency counterexample', {
 report: 'experiments/flow-preservation-controls-report.json', sha256: hash(resolve(root, 'flow-preservation-controls-report.json')), fixtures: 8, scenarios: 13,
 officialCheckPass: 8, officialBuildPass: 8, officialLintPass: 2,
 scope: 'Retained source/config/build/IR/type-span and observation integrity. Native samples and domain diagnostics remain distinct from solver certificates; request and last-success worlds are not fabricated final fault worlds. No universal callback, lifecycle, generic or source-preservation theorem is inferred.', limits: flowControls.limits,
});
const sourceFlowReport = json(resolve(root, 'source-flow-preservation/results.json'));
assert.equal(sourceFlowReport.schema, 'source-flow-preservation-evidence/1');
assert.equal(sourceFlowReport.status, 'frozen-for-independent-review');
for (const file of [sourceFlowReport.producer, sourceFlowReport.harness, ...sourceFlowReport.dependencies, sourceFlowReport.domainTests, sourceFlowReport.withdrawnReview]) verifyRelativeFingerprint(file);
assert.equal(sourceFlowReport.dependenciesUnchanged, true);
const flowEvidenceProjects = new Map(sourceFlowReport.projects.map(project => [project.project, project]));
assert.equal(flowEvidenceProjects.size, 17);
for (const project of sourceFlowReport.projects) {
 assert.equal(project.directory, resolve(root, project.project));
 for (const file of [...project.sourceAndConfig, ...project.emitted, ...(project.logs ?? []), ...(project.observations ?? []), project.retainedReport, ...(project.retainedGates ? [project.retainedGates, project.retainedObservations] : [])]) verifyRelativeFingerprint(file);
 for (const command of ['check', 'build']) assert.equal(project.gates.find(gate => gate.command === command).exitCode, 0);
}
const flowEstablished = 'established-for-supplied-views', flowRefuted = 'refuted-by-concrete-source-transfer', flowUnknown = 'unknown';
const flowExpectedStatuses = new Map([
 ...typingObligations.fixtures.map((item, index) => [`60-${item.name}`, [flowRefuted, flowRefuted, flowEstablished, flowEstablished, flowEstablished, flowRefuted, flowEstablished, flowRefuted][index]]),
 ...flowControls.fixtures.map((item, index) => [`61-${item.name}`, [flowRefuted, flowRefuted, flowEstablished, flowUnknown, flowEstablished, flowEstablished, flowUnknown, flowUnknown][index]]),
 ...Array.from({ length: 8 }, (_, code) => [`59-code${code}`, code < 3 ? flowEstablished : flowUnknown]),
]);
assert.deepEqual(sourceFlowReport.entries.map(item => item.id), [...flowExpectedStatuses.keys()]);
const flowCertificates = new Map();
const flowCounterexampleGraph = witness => {
 assert.equal(witness.proof.outputs.length, 1); const out = witness.proof.outputs[0]; assert.equal(out.completion.kind, 'value');
 const heap = new Map(witness.proof.states[out.state].heap.map(cell => [cell.location, cell]));
 const originals = witness.concreteInput.heap.filter(cell => cell.origin === 'input').map(cell => cell.location);
 const cells = [], seen = new Map(); let fresh = 0;
 const value = item => {
  if (item.kind === 'scalar') {
   if (item.domain.kind === 'literal') return item.domain.value;
   assert.ok(['null', 'undefined'].includes(item.domain.kind)); return { tag: item.domain.kind };
  }
  assert.equal(item.kind, 'ref'); if (seen.has(item.location)) return { ref: seen.get(item.location) };
  const input = originals.includes(item.location), id = input ? `input:${item.location}` : `fresh:${fresh++}`;
  const cell = { id, inputLocation: input ? item.location : null, items: [] }; seen.set(item.location, id); cells.push(cell);
  assert.ok(heap.has(item.location)); cell.items = heap.get(item.location).items.map(value); return { ref: id };
 };
 const roots = { arguments: witness.concreteInput.args.map(value), result: value(out.completion.value), originalInputCells: originals.map(location => ({ location, value: value({ kind: 'ref', location }) })) };
 return { roots, cells };
};
const verifyFlowProofStructure = (proof, input, payload) => {
 assert.ok(Number.isInteger(proof.root) && proof.root >= 0 && proof.root < proof.steps.length);
 const stateRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < proof.states.length);
 const nodeRef = id => assert.ok(Number.isInteger(id) && id >= 0 && id < payload.ir.nodes.length);
 for (const state of proof.states) {
  assert.ok(Number.isInteger(state.nextAllocation) && state.nextAllocation >= 0); assert.ok(Number.isInteger(state.nextInvocation) && state.nextInvocation >= 0);
  const locations = new Set(state.heap.map(cell => cell.location)); assert.equal(locations.size, state.heap.length);
  const value = item => {
   assert.ok(item && typeof item === 'object');
   if (item.kind === 'ref') assert.ok(locations.has(item.location));
   else if (item.kind === 'closure') { assert.ok(payload.ir.functions[item.code]); Object.values(item.captures).forEach(value); }
   else assert.ok(['scalar', 'unknown'].includes(item.kind));
  };
  for (const cell of state.heap) { assert.ok(['rest', 'input', 'private'].includes(cell.origin)); cell.items.forEach(value); for (const view of cell.views ?? []) assert.ok(payload.metadata.payload.typeGraph[view]); }
  Object.values(state.globals).forEach(value);
 }
 const visited = new Set();
 const visit = id => {
  assert.ok(!visited.has(id)); visited.add(id); const step = proof.steps[id]; assert.ok(step); assert.equal(step.id, id); stateRef(step.request.state);
  if (step.request.kind === 'invoke') assert.ok(payload.ir.functions[step.request.code]);
  else { assert.equal(step.request.kind, 'node'); nodeRef(step.request.node); }
  for (const out of step.outputs) stateRef(out.state);
  step.children.forEach(visit);
 };
 visit(proof.root); assert.equal(visited.size, proof.steps.length); assert.deepEqual(proof.outputs, proof.steps[proof.root].outputs);
 const initial = proof.steps[proof.root].request; assert.equal(initial.kind, 'invoke'); assert.equal(initial.code, payload.entry.code);
 assert.deepEqual(initial.args, input.args); assert.equal(initial.entryRest, input.argsLocation);
 assert.deepEqual(proof.states[initial.state].heap, input.heap); assert.equal(proof.states[initial.state].nextAllocation, 0); assert.equal(proof.states[initial.state].nextInvocation, 0);
};
const verifyFlowCertificateIdentity = (certificate, admission, expectedIR) => {
 const p = certificate.payload; assert.equal(certificate.certificateSha256, digest(JSON.stringify(p))); assert.equal(p.version, 'source-flow-preservation-v1');
 assert.equal(p.identities.irSha256, admission.irSha256); assert.deepEqual(p.ir, expectedIR);
 assert.equal(p.identities.metadataSha256, p.metadata.certificateSha256);
 for (const file of p.identities.dependencies) verifyRelativeFingerprint(file);
 verifyLoweringMetadata(p.metadata, admission, expectedIR);
 assert.deepEqual(p.entry.source, p.metadata.payload.functions[p.entry.code].source);
 assert.ok(['selected-internal-owned-code', 'exported-owned-code'].includes(p.entry.kind));
 if (p.entry.kind === 'exported-owned-code') {
  const binding = p.ir.exported[p.entry.export]; assert.ok(binding);
  const declaration = p.ir.globals.flatMap(item => p.ir.nodes[item.statement].declarations).find(item => item.binding === binding); assert.ok(declaration);
  assert.equal(p.ir.nodes[declaration.expression].kind, 'closure'); assert.equal(p.ir.nodes[declaration.expression].code, p.entry.code);
 }
 const inputs = new Map(p.cover.cases.map(item => [item.id, item])); assert.equal(inputs.size, p.cover.cases.length);
 for (const item of p.cases) { assert.ok(inputs.has(item.input)); verifyFlowProofStructure(item.proof, inputs.get(item.input), p); }
 for (const witness of p.counterexamples) {
  assert.ok(inputs.has(witness.input)); verifyFlowProofStructure(witness.proof, witness.concreteInput, p);
  assert.ok(witness.summary.failures.some(failure => failure.answer.status === 'no')); assert.equal(witness.summary.unknowns.length, 0);
 }
 const complete = p.cover.status === 'covered' && p.cases.length === p.cover.cases.length && new Set(p.cases.map(item => item.input)).size === p.cover.cases.length;
 const established = complete && p.reasons.length === 0 && p.cases.every(item => item.summary.status === flowEstablished);
 assert.equal(p.status, p.counterexamples.length ? flowRefuted : established ? flowEstablished : flowUnknown);
 return { complete, established };
};
for (const entry of sourceFlowReport.entries) {
 for (const file of [entry.certificate, entry.verified, ...(entry.counterexampleObservation ? [entry.counterexampleObservation] : [])]) verifyRelativeFingerprint(file);
 const certificate = json(resolve(root, entry.certificate.file)), p = certificate.payload, verified = json(resolve(root, entry.verified.file));
 const project = flowEvidenceProjects.get(entry.evidenceProject); assert.ok(project); assert.equal(entry.project, project.project); assert.equal(p.directory, project.directory);
 let admission, ir;
 if (entry.id.startsWith('59-')) { admission = progress.migration.admission; ir = progress.migration.ir; }
 else if (entry.id.startsWith('61-')) { ({ admission, ir } = flowControlEntries.get(entry.id.slice(3))); }
 else { const fixture = typingObligations.fixtures.find(item => item.name === entry.id.slice(3)); admission = json(resolve(root, fixture.artifacts.admission.file)); ir = readAuditWire(resolve(root, fixture.artifacts.ir.file)); }
 const result = verifyFlowCertificateIdentity(certificate, admission, ir); flowCertificates.set(entry.id, certificate);
 assert.equal(project.expectedIRSha256, p.identities.irSha256); assert.deepEqual(entry.sourceAndIR, p.identities); assert.deepEqual(entry.entry, p.entry);
 assert.equal(entry.status, flowExpectedStatuses.get(entry.id)); assert.equal(entry.expected, entry.status); assert.equal(p.status, entry.status);
 assert.equal(entry.certificateSha256, certificate.certificateSha256); assert.equal(verified.certificateSha256, certificate.certificateSha256);
 assert.equal(verified.status, p.status === flowRefuted ? 'verified-concrete-contract-counterexample' : result.established ? 'verified-supplied-view-preservation' : 'verified-partial-obligations; preservation-unknown');
 assert.equal(entry.verifierStatus, verified.status); assert.equal(verified.completeInputCover, result.complete); assert.equal(entry.completeInputCover, result.complete);
 assert.equal(entry.coverStatus, p.cover.status); assert.equal(entry.coverCases, p.cover.cases.length); assert.equal(entry.analyzedCases, p.cases.length); assert.equal(verified.cases, p.cases.length);
 assert.deepEqual(verified.entry, p.entry); assert.deepEqual(verified.summary, p.cases.map(item => item.summary)); assert.deepEqual(entry.reasons, p.reasons);
 assert.equal(entry.proofNodes, p.cases.reduce((sum, item) => sum + item.proof.steps.length, 0)); assert.equal(entry.counterexamples, p.counterexamples.length);
 assert.deepEqual(entry.summaryStatuses, p.cases.map(item => item.summary.status)); assert.deepEqual(entry.suppliedViewScope, p.cases.map(item => item.summary.suppliedViewScope)); assert.deepEqual(entry.modularComposition, p.cases.map(item => item.summary.modularComposition));
 assert.equal(entry.allCasesNoPublicWrites, p.cases.length > 0 && p.cases.every(item => item.summary.noPublicWrites)); assert.equal(entry.allCasesNoExternalCalls, p.cases.length > 0 && p.cases.every(item => item.summary.noExternalCalls));
 if (entry.counterexamples) {
  const observed = json(resolve(root, entry.counterexampleObservation.file)); assert.equal(observed.status, 'observed');
  assert.equal(observed.certificateSha256, certificate.certificateSha256); assert.equal(observed.project, p.directory); assert.deepEqual(observed.entry, p.entry);
  assert.deepEqual(observed.officialGates, project.gates); assert.equal(observed.verification.status, 'verified-concrete-contract-counterexample');
  for (const file of [...observed.identities.observerAndDependencies, ...observed.identities.source, ...observed.identities.configuration, ...observed.identities.emitted]) assert.equal(hash(file.file), file.sha256);
  assert.equal(hash(observed.identities.runtime.execPath), observed.identities.runtime.execSha256);
  verifyAdtBuild(observed.builtImports, { importEdges: admission.imports }, p.directory);
  assert.deepEqual(observed.identities.emitted.map(file => ({ file: relative(root, file.file), sha256: file.sha256 })), project.emitted);
  assert.equal(observed.observations.length, p.counterexamples.length);
  for (const [index, row] of observed.observations.entries()) {
   assert.equal(row.index, index); assert.equal(row.input, p.counterexamples[index].input); assert.equal(row.status, 'matched');
   assert.deepEqual(row.expected, flowCounterexampleGraph(p.counterexamples[index])); assert.deepEqual(row.actual, row.expected);
   assert.equal(row.graphSha256.expected, digest(JSON.stringify(row.expected))); assert.equal(row.graphSha256.actual, digest(JSON.stringify(row.actual)));
  }
 }
 else assert.equal(entry.counterexampleObservation, null);
}
for (const code of [0, 1, 2]) {
 const p = flowCertificates.get(`59-code${code}`).payload; assert.equal(p.entry.kind, 'selected-internal-owned-code');
 assert.ok(p.cases.every(item => item.summary.noPublicWrites && item.summary.noExternalCalls && item.summary.escapedClosures.length === 0));
}
assert.equal(flowCertificates.get('61-01-public-alias').payload.cover.cases.length, 3);
assert.ok(flowCertificates.get('61-03-branch-repair').payload.cases.some(item => !item.summary.noPublicWrites));
assert.ok(flowCertificates.get('61-03-branch-repair').payload.cases.every(item => item.summary.modularComposition.includes('unknown')));
for (const control of sourceFlowReport.controls) assert.equal(control.status, 'passed');
for (const control of sourceFlowReport.tamperControls) {
 verifyRelativeFingerprint(control.baseline); const modified = structuredClone(json(resolve(root, control.baseline.file)));
 for (const change of control.changes) { let target = modified; for (const key of change.path.slice(0, -1)) target = target[key]; const key = change.path.at(-1); if (change.action === 'delete') Array.isArray(target) ? target.splice(key, 1) : delete target[key]; else target[key] = change.value; }
 assert.equal(digest(JSON.stringify(modified.payload)), control.mutatedCertificateSha256); assert.equal(control.rejected, true); assert.ok(control.failure.message.length > 0);
}
for (const file of Object.values(sourceFlowReport.resourceControl)) verifyRelativeFingerprint(file);
const resourceCertificate = json(resolve(root, sourceFlowReport.resourceControl.certificate.file)), resourceVerified = json(resolve(root, sourceFlowReport.resourceControl.verified.file));
verifyFlowCertificateIdentity(resourceCertificate, progress.migration.admission, progress.migration.ir);
assert.equal(resourceCertificate.payload.status, flowUnknown); assert.equal(resourceVerified.completeInputCover, false);
assert.ok(resourceCertificate.payload.reasons.some(item => item.reason === 'analysis-resource-limit'));
const flowDomainTests = json(resolve(root, sourceFlowReport.domainTests.file)); assert.equal(flowDomainTests.version, 'finite-tuple-input-cover-v1'); assert.equal(flowDomainTests.status, 'passed');
for (const file of flowDomainTests.sourceHashes) verifyRelativeFingerprint(file);
for (const join of flowDomainTests.certificateJoins) {
 verifyRelativeFingerprint(join); const certificate = json(resolve(root, join.file)); assert.equal(join.certificateSha256, certificate.certificateSha256);
 assert.equal(join.parameterType, certificate.payload.functions[join.code].parameterType); assert.ok(['covered', 'unknown'].includes(join.status));
 if (join.status === 'covered') assert.deepEqual(join.exclusions, []); else assert.ok(join.exclusions.length > 0);
}
const flowCounts = {
 projects: flowEvidenceProjects.size, entries: sourceFlowReport.entries.length,
 established: sourceFlowReport.entries.filter(item => item.status === flowEstablished).length,
 refuted: sourceFlowReport.entries.filter(item => item.status === flowRefuted).length,
 unknown: sourceFlowReport.entries.filter(item => item.status === flowUnknown).length,
 analyzedInputCases: sourceFlowReport.entries.reduce((sum, item) => sum + item.analyzedCases, 0),
 proofNodes: sourceFlowReport.entries.reduce((sum, item) => sum + item.proofNodes, 0),
 concreteCounterexamples: sourceFlowReport.entries.reduce((sum, item) => sum + item.counterexamples, 0), verifiedCertificates: sourceFlowReport.entries.length,
 officialCheckBuildProjects: flowEvidenceProjects.size, officialLintPassingProjects: sourceFlowReport.projects.filter(item => item.gates.find(gate => gate.command === 'lint').exitCode === 0).length,
 domainTests: flowDomainTests.tests.length, sourceSchemaDomainJoins: flowDomainTests.certificateJoins.length,
 semanticControls: sourceFlowReport.controls.length, tamperControls: sourceFlowReport.tamperControls.length,
};
assert.deepEqual(sourceFlowReport.counts, flowCounts);
assert.deepEqual(flowCounts, { projects: 17, entries: 24, established: 10, refuted: 6, unknown: 8, analyzedInputCases: 32, proofNodes: 1244, concreteCounterexamples: 6, verifiedCertificates: 24, officialCheckBuildProjects: 17, officialLintPassingProjects: 4, domainTests: 17, sourceSchemaDomainJoins: 18, semanticControls: 10, tamperControls: 11 });
const flowRefresh = sourceFlowReport.metadataRefresh;
assert.equal(flowRefresh.semanticCodeChanged, false); assert.equal(flowRefresh.certificatesAndNativeObservationsChanged, false); assert.equal(flowRefresh.verificationSuiteRerun, false);
assert.equal(flowRefresh.changes.length, 1); const flowLabel = flowRefresh.changes[0];
assert.equal(digest(text(resolve(root, sourceFlowReport.harness.file)).replace(flowLabel.after, flowLabel.before)), flowRefresh.priorHarnessSha256);
assert.ok(sourceFlowReport.controls.some(item => item.name === flowLabel.after));
const priorFlowReport = structuredClone(sourceFlowReport); delete priorFlowReport.metadataRefresh;
priorFlowReport.harness.sha256 = flowRefresh.priorHarnessSha256;
priorFlowReport.dependencies.find(item => item.file === priorFlowReport.harness.file).sha256 = flowRefresh.priorHarnessSha256;
priorFlowReport.controls.find(item => item.name === flowLabel.after).name = flowLabel.before;
assert.equal(digest(JSON.stringify(priorFlowReport, null, 2) + '\n'), flowRefresh.priorReportSha256);
record('Source-flow evidence retains selected source/IR/type identities, closed input alias covers, derivation references, concrete refutations and explicit unknown obligations', {
 report: 'experiments/source-flow-preservation/results.json', sha256: hash(resolve(root, 'source-flow-preservation/results.json')), counts: sourceFlowReport.counts,
 scope: 'Artifact and structural certificate integrity plus retained verifier/native evidence. The shared transfer kernel is trusted; this audit does not independently establish its semantic soundness. Supplied-view establishment is distinct from preservation of unseen caller refinements and from the separate pure target.', limits: sourceFlowReport.limits,
});
const regionReport = json(resolve(root, 'pure-region-lowering-results.json'));
assert.equal(regionReport.schemaVersion, 1); assert.equal(regionReport.status, 'source-derived verified private-region compiler experiment');
for (const file of [regionReport.producer, ...regionReport.dependencies, ...regionReport.certificates, regionReport.lowering, ...regionReport.generatedSources, regionReport.gates, regionReport.pureAdmission, regionReport.observations, regionReport.controls, regionReport.controlProducer, ...(regionReport.repairEvidence ?? [])]) verifyRelativeFingerprint(file);
assert.equal(regionReport.compiler.version, 'pure-private-region-lowering-v1'); assert.equal(regionReport.compiler.sha256, hash(resolve(root, 'pure-region-lowering.mjs')));
const regionDirectory = resolve(root, 'pure-region-lowering-fixtures'), regionGeneratedDirectory = resolve(regionDirectory, 'generated');
const regionLowering = json(resolve(root, regionReport.lowering.file)), regionGates = json(resolve(root, regionReport.gates.file));
assert.equal(regionLowering.status, 'lowered-verified-private-regions'); assert.deepEqual(regionLowering.source, regionReport.source); assert.deepEqual(regionReport.source, progress.migration.admission);
assert.deepEqual(regionLowering.compiler, regionReport.compiler); assert.deepEqual(regionLowering.entryCodes, [0, 1, 2]);
assert.equal(regionReport.sourceDirectory, 'cases/59-progress-state/migration');
assert.equal(regionReport.certificates.length, 3); assert.equal(regionReport.verification.length, 3);
const regionCertificates = regionReport.certificates.map((file, code) => {
 const certificate = json(resolve(root, file.file)); verifyFlowCertificateIdentity(certificate, progress.migration.admission, progress.migration.ir);
 assert.equal(certificate.certificateSha256, flowCertificates.get(`59-code${code}`).certificateSha256);
 assert.equal(certificate.payload.entry.code, code); assert.equal(certificate.payload.status, flowEstablished);
 assert.ok(certificate.payload.cases.every(item => item.summary.noPublicWrites && item.summary.noExternalCalls && item.summary.escapedClosures.length === 0));
 assert.deepEqual(regionReport.verification[code], { status: 'verified-supplied-view-preservation', cases: certificate.payload.cases.length, completeInputCover: true, entry: certificate.payload.entry });
 assert.deepEqual(regionLowering.certificates[code], { code, certificateSha256: certificate.certificateSha256, status: 'verified-supplied-view-preservation', cases: certificate.payload.cases.length });
 return certificate;
});
const regionPrivateWrites = [...new Set(regionCertificates.flatMap(cert => cert.payload.cases.flatMap(item => item.summary.privateWrites.map(write => write.node))))].sort((a, b) => a - b);
const regionErasedWrites = [...new Set(regionLowering.maps.filter(item => item.role === 'write-erased-to-ssa').map(item => item.node))].sort((a, b) => a - b);
assert.deepEqual(regionLowering.sourceCoverage.privateWriteNodes, regionPrivateWrites);
assert.deepEqual(regionLowering.sourceCoverage.erasedWriteNodes, regionErasedWrites);
assert.deepEqual(regionPrivateWrites, regionErasedWrites); assert.equal(regionLowering.sourceCoverage.exactWriteJoin, true);
for (const map of regionLowering.maps) {
 assert.ok(progress.migration.ir.nodes[map.node]);
 if (map.role === 'write-erased-to-ssa') { const source = progress.migration.ir.nodes[map.node]; assert.equal(source.kind, 'assign'); assert.equal(map.index, source.index); assert.equal(map.operator, source.operator); assert.equal(map.order, 'capture-reference-and-old-before-rhs'); }
}
for (const region of regionLowering.regions) { assert.equal(progress.migration.ir.nodes[region.node].kind, 'array'); assert.ok(regionLowering.maps.some(map => map.node === region.node && map.role === 'fresh-private-location')); }
assert.equal(text(resolve(regionGeneratedDirectory, 'src/region/region.ts')), regionLowering.codeText);
assert.equal(text(resolve(regionGeneratedDirectory, 'src/region/region.types.ts')), regionLowering.typesText);
assert.equal(regionLowering.outputSha256, digest(regionLowering.codeText + regionLowering.typesText));
const regionSourceAst = inventoryParser.createSourceFile('region.ts', regionLowering.codeText, inventoryParser.ScriptTarget.ESNext, true);
assert.equal(regionSourceAst.parseDiagnostics.length, 0);
const checkRegionSyntax = node => {
 if (inventoryParser.isBinaryExpression(node)) assert.ok(node.operatorToken.kind < inventoryParser.SyntaxKind.FirstAssignment || node.operatorToken.kind > inventoryParser.SyntaxKind.LastAssignment);
 if (inventoryParser.isVariableDeclarationList(node)) assert.ok(node.flags & inventoryParser.NodeFlags.Const);
 inventoryParser.forEachChild(node, checkRegionSyntax);
};
checkRegionSyntax(regionSourceAst);
assert.deepEqual(regionReport.commands, regionGates); assert.deepEqual(regionGates.map(item => item.command), ['check', 'build', 'lint']);
for (const gate of regionGates) assert.equal(gate.signal, null);
assert.equal(regionGates[0].exitCode, 0); assert.equal(regionGates[1].exitCode, 0); assert.ok([0, 1].includes(regionGates[2].exitCode));
const regionAdmission = json(resolve(root, regionReport.pureAdmission.file)); assert.equal(regionAdmission.accepted, true); assert.equal(regionAdmission.version, 'pure-adt-number-v1');
verifyAdtAdmission(regionAdmission, regionGeneratedDirectory); verifyAdtBuild(regionReport.buildVerification, regionAdmission, regionGeneratedDirectory);
verifyRelativeFingerprint(regionReport.sourceOfficialEvidence.report);
assert.deepEqual(regionReport.sourceOfficialEvidence.commands, progress.commands.filter(item => item.directory === 'cases/59-progress-state/migration'));
verifyAdtBuild(regionReport.sourceBuildVerification, { importEdges: progress.migration.admission.imports }, resolve(root, regionReport.sourceDirectory));
verifyRelativeFingerprint(regionReport.nativeObservation.compiledOriginal);
assert.equal(regionReport.nativeObservation.compiledOriginal.file, 'cases/59-progress-state/migration/dist/oracle/oracle.js');
assert.equal(regionReport.nativeObservation.appendedExportText, '\nexport { speedOf, progressOf, progressDue };\n');
const regionObservations = json(resolve(root, regionReport.observations.file));
const regionScenarioCodes = new Map();
for (const row of regionObservations) {
 assert.ok([0, 1, 2].includes(row.code)); assert.ok(row.sourceSteps > 0 && row.sourceSteps <= regionReport.source.stepLimit);
 assert.equal(row.publicInputsUnchanged, true); assert.equal(row.freshResult, row.code === 1);
 for (const key of ['sourceWire', 'generatedWire', 'interpretedWire']) assert.deepEqual(row[key], row.nativeWire);
 assert.deepEqual(encodeAuditWire(decodeAuditWire(row.inputWire)), row.inputWire); assert.deepEqual(encodeAuditWire(decodeAuditWire(row.nativeWire)), row.nativeWire);
 if (!regionScenarioCodes.has(row.scenario)) regionScenarioCodes.set(row.scenario, []); regionScenarioCodes.get(row.scenario).push(row.code);
}
assert.equal(regionScenarioCodes.size, 147); assert.equal(regionObservations.length, 441);
for (const codes of regionScenarioCodes.values()) assert.deepEqual(codes, [0, 1, 2]);
assert.deepEqual(regionObservations.find(row => row.scenario === 'overflow-order' && row.code === 0).nativeWire, ['number', 'NaN']);
const regionControls = json(resolve(root, regionReport.controls.file));
for (const control of regionControls) {
 const directory = resolve(regionDirectory, 'controls', control.name), sourceDirectory = resolve(directory, 'source');
 assert.equal(hash(resolve(sourceDirectory, 'src/probe/probe.ts')), control.sourceSha256);
 for (const gate of control.sourceGates) { assert.ok(['check', 'build'].includes(gate.command)); assert.equal(gate.exitCode, 0); assert.equal(gate.signal, null); }
 if (control.rejected) { assert.ok(control.rejected.code || control.rejected.message); continue; }
 if (control.nativeWire) {
  const generated = resolve(directory, 'generated'); assert.equal(control.certificateStatus, flowEstablished);
  assert.deepEqual(control.nativeWire, control.expectedWire); assert.deepEqual(control.generatedWire, control.nativeWire); assert.deepEqual(control.interpretedWire, control.nativeWire);
  assert.equal(control.pureAdmission.accepted, true); verifyAdtAdmission(control.pureAdmission, generated); verifyAdtBuild(control.build, control.pureAdmission, generated);
  assert.equal(hash(resolve(generated, 'src/region/region.ts')), control.generatedSources.codeSha256); assert.equal(hash(resolve(generated, 'src/region/region.types.ts')), control.generatedSources.typesSha256);
  assert.deepEqual(control.compilerSourceCoverage.privateWriteNodes, control.compilerSourceCoverage.erasedWriteNodes); assert.equal(control.compilerSourceCoverage.exactWriteJoin, true);
  for (const gate of control.generatedGates) { assert.equal(gate.signal, null); if (gate.command !== 'lint') assert.equal(gate.exitCode, 0); }
 } else {
  assert.ok(['renamed-owned-helpers', 'changed-source-constant'].includes(control.name));
  assert.ok(control.certificateStatuses.every(status => status === flowEstablished)); assert.equal(control.exactPrivateWriteJoin, true);
  if (control.name === 'renamed-owned-helpers') { assert.equal(control.sameGeneratedCode, true); assert.equal(control.outputSha256, regionLowering.outputSha256); }
  else { assert.equal(control.sourceConstantPropagates, true); assert.notEqual(control.outputSha256, regionLowering.outputSha256); }
 }
}
assert.deepEqual(regionReport.summary, { selectedHelpers: 3, scenarios: regionScenarioCodes.size, nativeSourceGeneratedInterpreterComparisons: regionObservations.length, branchHelpers: regionLowering.helperCount, sourceRelations: regionLowering.maps.length, regions: regionLowering.regions.length, controls: regionControls.length });
assert.equal(regionReport.checks.allSourceWritesJoinVerifiedPrivateTransfers, true); assert.deepEqual(regionReport.checks.privateWriteNodes, regionPrivateWrites);
assert.equal(regionReport.checks.outputContainsNoAssignments, true); assert.equal(regionReport.checks.outputContainsNoRuntimeStateMachine, true);
record('Private-region lowering retains the three selected source helpers, certified supplied-view premises, erased-write joins, generated pure source and lossless native/source/target observations', {
 report: 'experiments/pure-region-lowering-results.json', sha256: hash(resolve(root, 'pure-region-lowering-results.json')), summary: regionReport.summary,
 productionLintExit: regionGates[2].exitCode,
 scope: 'Retained compiler artifact, source-map, source/generated build, certificate and concrete observation integrity. Source-flow and lowering kernels remain trusted research implementations; finite comparisons do not establish general compiler correctness or a canonical minimum implementation. Fresh-result and unchanged-input assertions are retained execution evidence.', limits: regionReport.limits,
});
const requirementsLedger = json(resolve(docs, 'PURITY-REQUIREMENTS.json'));
assert.equal(requirementsLedger.schemaVersion, 1);
assert.equal(requirementsLedger.producer.path, 'experiments/requirements-ledger.mjs');
assert.equal(hash(resolve(docs, requirementsLedger.producer.path)), requirementsLedger.producer.sha256);
assert.deepEqual(Object.keys(requirementsLedger.statusMeaning).sort(), ['maintained-process', 'partial']);
assert.equal(requirementsLedger.requirementSource.path, 'PURE-EFFECTS.md');
assert.equal(requirementsLedger.requirementSource.anchor, 'pure-requirements');
const requirementSection = text(resolve(docs, requirementsLedger.requirementSource.path))
 .match(/<requirements id="pure-requirements">([\s\S]*?)<\/requirements>/)?.[1];
assert.ok(requirementSection);
const canonicalRequirements = [...requirementSection.matchAll(/^- (\d+)\. (.+)$/gm)]
 .map(match => ({ number: Number(match[1]), text: match[2] }));
assert.deepEqual(canonicalRequirements.map(item => item.number), Array.from({ length: 15 }, (_, index) => index + 1));
assert.equal(requirementsLedger.requirementSource.count, canonicalRequirements.length);
assert.equal(requirementsLedger.requirementSource.textSha256, digest(canonicalRequirements.map(item => `${item.number}. ${item.text}`).join('\n')));
const ledgerEvidencePaths = {
 attacks: 'experiments/purity-attacks.md', scalar: 'experiments/pure-ts-checker-results.json',
 adt: 'experiments/pure-adt-checker-results.json', core: 'experiments/pure-programs-results.json',
 operations: 'experiments/operation-family-results.json', lowering: 'experiments/pure-state-lowering-results.json',
 protocol: 'experiments/protocol-refinement.json', generator: 'experiments/generator-flow-report.json',
 specialization: 'experiments/pure-adt-parametric-results.json', ownership: 'experiments/archive-ack.json',
 composition: 'experiments/generator-composition-report.json', dispatch: 'experiments/dispatch-source-report.json',
 scheduling: 'experiments/promise-scheduling-report.json', fifo: 'experiments/fifo-source-results.json',
 corpus: 'experiments/purity-corpus.json', inventory: 'experiments/purity-function-inventory.json',
 number: 'experiments/pure-adt-number-results.json', migration: 'experiments/pure-state-source-results.json', progress: 'experiments/progress-state-report.json',
 typing: 'experiments/source-typing-obligations-report.json', sourceFacts: 'experiments/source-lowering-analysis-results.json',
 writeTrace: 'experiments/production-write-rule-trace.json', flowControls: 'experiments/flow-preservation-controls-report.json',
 sourceFlow: 'experiments/source-flow-preservation/results.json', regionLowering: 'experiments/pure-region-lowering-results.json',
};
assert.deepEqual(Object.keys(requirementsLedger.evidence).sort(), Object.keys(ledgerEvidencePaths).sort());
for (const [id, path] of Object.entries(ledgerEvidencePaths)) {
 const item = requirementsLedger.evidence[id];
 assert.equal(item.path, path); assert.equal(hash(resolve(docs, path)), item.sha256);
 assert.ok(typeof item.scope === 'string' && item.scope.length > 0);
}
assert.equal(requirementsLedger.requirements.length, canonicalRequirements.length);
const ledgerCorpusIds = new Set(corpus.records.map(item => item.id));
for (const [index, item] of requirementsLedger.requirements.entries()) {
 assert.equal(item.id, `R${String(index + 1).padStart(2, '0')}`);
 assert.equal(item.requirement, canonicalRequirements[index].text);
 assert.equal(item.status, [11, 12, 14].includes(index) ? 'maintained-process' : 'partial');
 assert.ok(item.supportingEvidence.length > 0 && new Set(item.supportingEvidence).size === item.supportingEvidence.length);
 for (const id of item.supportingEvidence) assert.ok(requirementsLedger.evidence[id]);
 assert.ok(typeof item.observed === 'string' && item.observed.length > 0);
 assert.ok(item.unresolved.length > 0 && item.unresolved.every(gap => typeof gap === 'string' && gap.length > 0));
 for (const id of item.remainingCorpusExamples) assert.ok(ledgerCorpusIds.has(id));
}
assert.equal(requirementsLedger.completion.status, 'not-established');
assert.ok(requirementsLedger.completion.exclusions.some(item => item.includes('Hash consistency does not prove')));
assert.ok(requirementsLedger.completion.exclusions.some(item => item.includes('No completion percentage')));
assert.ok(requirementsLedger.requirements[6].unresolved.length > 0);
record('Requirement ledger preserves the exact 15 canonical requirements, retained evidence identity and explicit unresolved scope', {
 report: 'PURITY-REQUIREMENTS.json', sha256: hash(resolve(docs, 'PURITY-REQUIREMENTS.json')),
 requirements: canonicalRequirements.length, evidence: Object.keys(ledgerEvidencePaths).length,
 statuses: { partial: 12, maintainedProcess: 3 }, completion: requirementsLedger.completion.status,
 scope: 'Text, reference, status and artifact integrity only. The assessments are research judgments; this check proves neither their semantic truth nor coverage of all 497 inventoried function bodies.',
});
let links = 0;
const documents = ['PURE-EFFECTS.md', 'EFFECT-GRAMMAR.md', 'THESIS.md', 'EXPERIMENTS.md', 'PROOFS.md', 'CORPUS-STUDY.md', 'SOURCE-LOWERING.md', 'experiments/purity-attacks.md'];
const documentHashes = {};
for (const name of documents) {
 const path = resolve(docs, name);
 const body = text(path);
 documentHashes[name] = hash(path);
 let fence = null;
 let roots = 0;
 const stack = [];
 for (const line of body.split('\n')) {
  const delimiter = line.match(/^\s*(`{3,})(.*)$/);
  if (delimiter) {
   if (fence === null) fence = delimiter[1].length;
   else if (fence === delimiter[1].length && delimiter[2].trim() === '') fence = null;
   continue;
  }
  if (fence !== null) continue;
  const tag = line.match(/^<(\/?)([a-z][a-z0-9-]*)(?:\s[^>]*)?>$/);
  if (!tag) continue;
  if (tag[1]) assert.equal(stack.pop(), tag[2], name);
  else { if (stack.length === 0) roots += 1; stack.push(tag[2]); }
 }
 assert.equal(fence, null, name);
 assert.equal(roots, 1, name);
 assert.equal(stack.length, 0, name);
 for (const match of body.matchAll(/\[[^\]]+\]\(([^\s)]+)\)/g)) {
  const target = match[1];
  if (/^[a-z]+:\/\//i.test(target)) continue;
  const [file, anchor] = target.split('#');
  const local = file ? resolve(dirname(path), decodeURI(file).replace(/:\d+$/, '')) : path;
  assert.ok(existsSync(local), `${name}: missing ${target}`);
  if (anchor) assert.ok(text(local).includes(`id="${anchor}"`), `${name}: missing anchor ${target}`);
  links += 1;
 }
}
record('Current design and attack documents have balanced structure and resolvable local evidence links', { documents: documentHashes, links });
const output = {
 objective: 'Continue deriving a robust representation for all internal effectful functions while enforcing maximum purity elsewhere',
 recordedAt: new Date().toISOString(),
 scope: 'Artifact/source-integrity audit. It does not prove the complete grammar, source translator, normalization rules or all corpus mechanisms.',
 checks,
 completion: 'not established',
 remaining: [
  'Typed source generation beyond prerequisite metadata: allocation-wide and whole-product write invariants, value/alias flow, contextual and generic result preservation, a generated pure target and source-equivalence evidence remain unresolved',
  'General typed operation and code-registry enforcement beyond the measured variance and finite-code controls',
  'Native async, general generator composition and lifecycle correspondence beyond the bounded transitions, settled composition, archive acknowledgement, live dispatch and selected Promise-job/progress observations; downstream owned listener bodies, arbitrary schedules and pipeline reentry remain unresolved',
  'Canonical extraction beyond the single measured private-counter lowering rule',
  'Specification refinement beyond the finite audit protocol and active-queue insertion relation: general input/state/reply domains, complete generator drain ordering, independent requirement validation, failures, concurrency and progress beyond the explicit eventual-reply premise',
 ],
};
writeFileSync(resolve(docs, 'PURITY-AUDIT.json'), JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({ checks: checks.length, sourceCases: bridge.cases.length, corpusSpans: spans, localLinks: links, completion: output.completion }));
