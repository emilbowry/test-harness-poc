import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { analyzeSourceFlow, verifyFlowCertificate } from "../source-flow-preservation.mjs";
import { lowerPrivateRegions, compilerIdentity } from "../pure-region-lowering.mjs";
import { inspectStateSourceProject } from "../pure-state-source.mjs";
import { inspectNumberProject, verifyBuiltImports } from "../pure-adt-number.mjs";
import { stringifyWire, encodeWire } from "../pure-number-wire.mjs";
import { runControls } from "./controls.mjs";

const folder = dirname(fileURLToPath(import.meta.url)), root = dirname(folder);
const hash = value => createHash("sha256").update(value).digest("hex");
const identity = file => ({ file: relative(root, file), sha256: hash(readFileSync(file)) });
const save = (file, value) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 2) + "\n"); return identity(file); };
const dependencies = ["pure-region-lowering.mjs", "source-flow-preservation.mjs", "source-flow-preservation/domain.mjs", "source-lowering-analysis.mjs", "pure-state-source.mjs", "pure-adt-number.mjs", "pure-number-wire.mjs"].map(file => identity(join(root, file)));
const sourceDirectory = join(root, "cases/59-progress-state/migration"), generatedDirectory = join(folder, "generated");
const codes = [0, 1, 2], names = ["speedOf", "progressOf", "progressDue"];
const certificates = codes.map(code => analyzeSourceFlow(sourceDirectory, { entry: { code } }));
const certificateFiles = certificates.map((cert, index) => save(join(folder, "certificates", `code${codes[index]}.json`), cert));
const output = await lowerPrivateRegions(sourceDirectory, certificates, codes);
const lowering = save(join(folder, "lowering.json"), output);
function configure(directory, codeText, typesText) {
    mkdirSync(join(directory, "src/region"), { recursive: true });
    writeFileSync(join(directory, "CONFIG.pkl"), 'amends "modulepath:/CONFIG.types.pkl"\n\nname = "pure-region-lowering"\nversion = "1.0.0"\n`project-type` = "node"\n');
    writeFileSync(join(directory, "package.json"), JSON.stringify({ private: true, type: "module" }, null, 2) + "\n");
    writeFileSync(join(directory, "src/region/region.ts"), codeText);
    writeFileSync(join(directory, "src/region/region.types.ts"), typesText);
}
configure(generatedDirectory, output.codeText, output.typesText);
const gates = [];
for (const command of ["check", "build", "lint"]) {
    const result = spawnSync(command, [], { cwd: generatedDirectory, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
    gates.push({ command, exitCode: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr });
    process.stdout.write(`generated ${command}: ${result.status}\n`);
}
const gatesFile = save(join(folder, "gates.json"), gates);
assert.equal(gates[0].exitCode, 0, gates[0].stdout + gates[0].stderr);
assert.equal(gates[1].exitCode, 0, gates[1].stdout + gates[1].stderr);
const pure = inspectNumberProject(generatedDirectory);
const admissionFile = save(join(folder, "pure-admission.json"), pure.result);
assert.equal(pure.result.accepted, true, JSON.stringify(pure.result.issues));
const buildVerification = verifyBuiltImports(generatedDirectory, pure.result);
const emitted = await import(pathToFileURL(join(generatedDirectory, "dist/region/region.js")).href + `?hash=${hash(output.codeText)}`);
const source = inspectStateSourceProject(sourceDirectory);
const sourceBuildVerification = source.verifyBuiltImports();
const retainedSourceReport = JSON.parse(readFileSync(join(root, "progress-state-report.json"), "utf8"));
assert.deepEqual(retainedSourceReport.migration.admission.sourceHashes, source.result.sourceHashes);
const sourceOfficialEvidence = { report: identity(join(root, "progress-state-report.json")),
    commands: retainedSourceReport.commands.filter(item => item.directory === "cases/59-progress-state/migration"),
    explanation: "Retained official check/build/lint for the exact current source hashes; generated target gates below are distinct." };
const nativeFile = join(sourceDirectory, "dist/oracle/oracle.js");
const nativeText = readFileSync(nativeFile, "utf8");
const exposure = `\nexport { ${names.join(", ")} };\n`;
const native = await import(`data:text/javascript;base64,${Buffer.from(nativeText + exposure).toString("base64")}`);
function sourceCall(code, args) {
    const cells = [], aliases = new Map();
    function pack(value) {
        if (!Array.isArray(value)) return value;
        if (aliases.has(value)) return { ref: aliases.get(value) };
        const id = `input${cells.length}`; aliases.set(value, id);
        const cell = { id, items: [] }; cells.push(cell); cell.items = value.map(pack); return { ref: id };
    }
    const roots = args.map(pack);
    const created = source.createWorld(stringifyWire({ cells, roots }));
    const binding = source.ir.globals.flatMap(global => source.ir.nodes[global.statement].declarations).find(item => source.ir.nodes[item.expression].kind === "closure" && source.ir.nodes[item.expression].code === code).binding;
    const result = source.call(created.world, created.world.globals[binding], stringifyWire(created.roots));
    assert.equal(result.kind, "done");
    function read(value, seen = new Map()) {
        if (!value || typeof value !== "object" || !Object.hasOwn(value, "ref")) return value;
        if (seen.has(value.ref)) return seen.get(value.ref);
        const answer = []; seen.set(value.ref, answer); answer.push(...source.observe(result.world, value).items.map(item => read(item, seen))); return answer;
    }
    assert.deepEqual(created.roots.map(value => read(value)), args, "Source writes changed a public input");
    return { value: read(result.value), steps: result.steps, resultReference: result.value?.ref ?? null, inputReferences: created.roots.filter(item => item && typeof item === "object").map(item => item.ref) };
}
const numeric = [0, -0, 1, -1, Number.MIN_VALUE, 1e-300, Number.MAX_VALUE, Infinity, -Infinity, NaN, 250, 1000];
const scenarios = numeric.flatMap((a, ai) => numeric.map((b, bi) => ({ name: `binary64-${ai}-${bi}`, args: [[a, 2, 3, a, b, b, a, b], ["phase", ai % 2 ? null : "file", b, Boolean(bi % 2)], a] })));
scenarios.push({ name: "overflow-order", args: [[0, 2, 3, Number.MAX_VALUE, Number.MAX_VALUE, 0, 0, 0], ["phase", null, 0, false], Infinity] });
scenarios.push({ name: "ordinary-positive-speed", args: [[0, 2, 3, 50, 1000, 0, 0, 0], ["phase", "file", 50, false], 500] });
scenarios.push({ name: "negative-elapsed", args: [[0, 2, 3, 50, 1000, 1000, 0, 0], ["phase", null, 50, false], 500] });
const observations = [];
for (const scenario of scenarios) for (const code of codes) {
    const args = code === 2 ? [scenario.args[1], scenario.args[0][6], scenario.args[2]] : scenario.args;
    const before = stringifyWire(args), nativeValue = native[names[code]](...args);
    assert.equal(stringifyWire(args), before, "Native helper changed its public input");
    const emittedValue = emitted[`code${code}`](...args);
    assert.equal(stringifyWire(args), before, "Generated helper changed its public input");
    const modeled = sourceCall(code, args);
    const interpreted = pure.runWireJson("src/region/region.ts", `code${code}`, stringifyWire(args));
    assert.equal(stringifyWire(emittedValue), stringifyWire(nativeValue));
    assert.equal(stringifyWire(modeled.value), stringifyWire(nativeValue));
    assert.equal(stringifyWire(interpreted.output), stringifyWire(nativeValue));
    if (code === 1) {
        assert.notEqual(emittedValue, emitted.code1(...args));
        assert.notEqual(nativeValue, native.progressOf(...args));
        assert.ok(!modeled.inputReferences.includes(modeled.resultReference));
    }
    observations.push({ scenario: scenario.name, code, inputWire: encodeWire(args), nativeWire: encodeWire(nativeValue), sourceWire: encodeWire(modeled.value), generatedWire: encodeWire(emittedValue), interpretedWire: interpreted.outputWire, sourceSteps: modeled.steps, publicInputsUnchanged: true, freshResult: code === 1 });
}
assert.ok(Number.isNaN(native.speedOf(...scenarios.find(item => item.name === "overflow-order").args)), "Overflow control must distinguish reassociation");
const observationsFile = save(join(folder, "observations.json"), observations);
const controls = await runControls(folder, root, output);
const controlsFile = save(join(folder, "controls.json"), controls);
const repairEvidence = ["history/pre-conditional-write/reproduction.json", "history/pre-conditional-write/pure-region-lowering.mjs", "history/pre-conditional-write/isolated-repair.mjs", "history/pre-conditional-write/reproduce.mjs", "history/pre-speculative-branch/baseline.json", "history/pre-speculative-branch/repair.json", "history/pre-speculative-branch/pure-region-lowering.mjs", "history/pre-speculative-branch/isolated-repair.mjs", "history/pre-speculative-branch/reproduce.mjs"].map(file => identity(join(folder, file)));
repairEvidence.push(...["baseline.json", "repair.json", "pure-region-lowering.mjs", "isolated-repair.mjs", "reproduce.mjs"].map(file => identity(join(folder, "history/pre-token-substitution", file))));
const checks = {
    allSourceWritesJoinVerifiedPrivateTransfers: output.sourceCoverage.exactWriteJoin,
    privateWriteNodes: output.sourceCoverage.privateWriteNodes,
    hasLiftedStatementBranch: output.maps.filter(item => item.role === "branch-continuation").length > 0,
    outputContainsNoAssignments: !/\]\s*(?:[+*/-]?=)/.test(output.codeText),
    outputContainsNoRuntimeStateMachine: !/\b(?:Frame|World|Value|DomainFault)\b/.test(output.codeText),
    sourceResultIdentityPreservedForFreshProduct: true,
    sourceAliasPremise: "Read-only use of public input locations during the closed synchronous calculation, with private fresh locations and no unresolved callbacks; source tuple types remain mutable"
};
const report = { schemaVersion: 1, recordedAt: new Date().toISOString(), status: "source-derived private-region lowering with checked premises and bounded correspondence",
    producer: identity(fileURLToPath(import.meta.url)), compiler: compilerIdentity(), dependencies,
    sourceDirectory: relative(root, sourceDirectory), source: output.source, certificates: certificateFiles,
    verification: certificates.map(verifyFlowCertificate).map(item => ({ status: item.status, cases: item.cases, completeInputCover: item.completeInputCover, entry: item.entry })),
    lowering, generatedSources: ["src/region/region.ts", "src/region/region.types.ts"].map(file => identity(join(generatedDirectory, file))),
    gates: gatesFile, commands: gates, pureAdmission: admissionFile, buildVerification, sourceOfficialEvidence, sourceBuildVerification, repairEvidence,
    nativeObservation: { compiledOriginal: identity(nativeFile), appendedExportText: exposure, explanation: "The exact original emitted helper implementations are exposed through an appended export declaration in an isolated data module; their bodies are not rewritten." },
    observations: observationsFile, controls: controlsFile, controlProducer: identity(join(folder, "controls.mjs")), summary: { selectedHelpers: 3, scenarios: scenarios.length, nativeSourceGeneratedInterpreterComparisons: observations.length, branchHelpers: output.helperCount, sourceRelations: output.maps.length, regions: output.regions.length, controls: controls.length, isolatedRepairControls: 3 },
    checks, limits: ["Source-flow preservation and source write-ID joins do not prove the compiler preserves expressions or control flow. Retained compiler counterexamples demonstrate this separate obligation; the measured correspondence is bounded.", "The preservation verifier and transformation are executable JavaScript research kernels, not a mechanized proof of implementation correctness.", "Only these closed synchronous private-region helpers are lowered; callback ownership, external effects, scheduling and the full objective remain unresolved.", "Full production lint is reported separately from check/build and the additional pure Number gate. Scalar locals use honest primitive annotations; no unrelated source projection is presented as an expression provenance relation.", "Intact standard Math.max and primitive Number ingress are explicit premises."] };
for (const item of dependencies) assert.equal(identity(join(root, item.file)).sha256, item.sha256, `Dependency changed during run: ${item.file}`);
save(join(root, "pure-region-lowering-results.json"), report);
process.stdout.write(`${observations.length} native/source/generated/interpreter correspondences; ${output.regions.length} private regions\n`);
