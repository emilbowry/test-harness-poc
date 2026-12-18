import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { analyzeSourceFlow, verifyFlowCertificate } from "../../../source-flow-preservation.mjs";
import { lowerPrivateRegions as historical } from "./pure-region-lowering.mjs";
import { lowerPrivateRegions as current } from "./isolated-repair.mjs";
import { inspectStateSourceProject } from "../../../pure-state-source.mjs";
import { inspectNumberProject } from "../../../pure-adt-number.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const hash = text => createHash("sha256").update(text).digest("hex");
const sourceText = 'type TCell = [number];\ntype TInput = [boolean];\ntype TProbe = (...args: TInput) => number;\nconst probe: TProbe = (...args) => { const cell: TCell = [0]; const chosen: number = args[0] ? (cell[0] = 1) : (cell[0] = 2); return cell[0]; };\nexport { probe };\n';
function configure(directory, files) {
    mkdirSync(join(directory, "src/region"), { recursive: true });
    writeFileSync(join(directory, "CONFIG.pkl"), 'amends "modulepath:/CONFIG.types.pkl"\n\nname = "conditional-reproduction"\nversion = "1.0.0"\n`project-type` = "node"\n');
    writeFileSync(join(directory, "package.json"), '{"private":true,"type":"module"}\n');
    for (const [file, contents] of Object.entries(files)) writeFileSync(join(directory, "src/region", file), contents);
}
const source = join(here, "source"), target = join(here, "target");
configure(source, { "region.ts": sourceText });
function gates(directory) { return ["check", "build", "lint"].map(command => { const r = spawnSync(command, [], { cwd: directory, encoding: "utf8" }); return { command, exitCode: r.status, stdout: r.stdout, stderr: r.stderr }; }); }
const sourceGates = gates(source); assert.equal(sourceGates[0].exitCode, 0); assert.equal(sourceGates[1].exitCode, 0);
const extraction = inspectStateSourceProject(source).result; assert.equal(extraction.accepted, true);
const certificate = analyzeSourceFlow(source, { entry: { code: 0 } });
const verification = verifyFlowCertificate(certificate); assert.equal(verification.status, "verified-supplied-view-preservation");
const before = await historical(source, [certificate], [0]); assert.equal(before.status, "lowered-verified-private-regions");
configure(target, { "region.ts": before.codeText, "region.types.ts": before.typesText });
const targetGates = gates(target); assert.equal(targetGates[0].exitCode, 0); assert.equal(targetGates[1].exitCode, 0);
const pure = inspectNumberProject(target).result; assert.equal(pure.accepted, true);
const native = await import(pathToFileURL(join(source, "dist/region/region.js")).href);
const wrong = await import(pathToFileURL(join(target, "dist/region/region.js")).href);
const observations = [false, true].map(flag => ({ input: flag, native: native.probe(flag), historicalTarget: wrong.code0(flag) }));
assert.deepEqual(observations, [{ input: false, native: 2, historicalTarget: 0 }, { input: true, native: 1, historicalTarget: 0 }]);
let rejection; try { await current(source, [certificate], [0]); } catch (error) { rejection = { code: error.code, detail: error.message }; }
assert.equal(rejection?.code, "EXPRESSION_BRANCH");
const report = { baselineCompilerSha256: hash(readFileSync(join(here, "pure-region-lowering.mjs"))), repairedCompilerSha256: hash(readFileSync(join(here, "isolated-repair.mjs"))),
    sourceSha256: hash(sourceText), sourceGates, targetGates, extraction, certificateSha256: certificate.certificateSha256,
    verification: { status: verification.status, completeInputCover: verification.completeInputCover, cases: verification.cases }, pureAdmission: pure,
    observations, repair: rejection, mechanism: "Conditional branches mutated cloned private heaps, but the pre-repair lowering discarded those heaps because their writes created no SSA lines. Exact source write-ID coverage did not establish state preservation.",
    smallestCorrection: "Require expression-branch heaps, environments and materialization maps to remain unchanged; otherwise refuse until an expression continuation translation exists.",
    outcome: "Baseline admitted counterexample reproduced; isolated current compiler refuses the same certified source before generating output." };
writeFileSync(join(here, "certificate.json"), JSON.stringify(certificate, null, 2) + "\n");
writeFileSync(join(here, "reproduction.json"), JSON.stringify(report, null, 2) + "\n");
process.stdout.write(JSON.stringify({ observations, repair: rejection }) + "\n");
