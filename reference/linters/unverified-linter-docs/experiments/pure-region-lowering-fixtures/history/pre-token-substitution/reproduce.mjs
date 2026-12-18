import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { analyzeSourceFlow, verifyFlowCertificate } from "../../../source-flow-preservation.mjs";
import { lowerPrivateRegions as historical } from "./pure-region-lowering.mjs";
import { lowerPrivateRegions as current } from "./isolated-repair.mjs";
import { inspectNumberProject } from "../../../pure-adt-number.mjs";
const here = dirname(fileURLToPath(import.meta.url)), source = join(here, "source");
const hash = text => createHash("sha256").update(text).digest("hex");
const sourceText = 'type TInput = [string, boolean];\ntype TCell = [boolean];\ntype TProbe = (...args: TInput) => boolean;\nconst probe: TProbe = (...args) => { const text: string = args[0]; const cell: TCell = [false]; if (args[1]) { cell[0] = text === "v0"; } return cell[0]; };\nexport { probe };\n';
function configure(directory, files) {
    mkdirSync(join(directory, "src/region"), { recursive: true });
    writeFileSync(join(directory, "CONFIG.pkl"), 'amends "modulepath:/CONFIG.types.pkl"\n\nname = "substitution-reproduction"\nversion = "1.0.0"\n`project-type` = "node"\n');
    writeFileSync(join(directory, "package.json"), '{"private":true,"type":"module"}\n');
    for (const [file, contents] of Object.entries(files)) writeFileSync(join(directory, "src/region", file), contents);
}
function gates(directory) { return ["check", "build", "lint"].map(command => { const r = spawnSync(command, [], { cwd: directory, encoding: "utf8" }); return { command, exitCode: r.status, stdout: r.stdout, stderr: r.stderr }; }); }
configure(source, { "region.ts": sourceText });
const sourceGates = gates(source); assert.equal(sourceGates[0].exitCode, 0); assert.equal(sourceGates[1].exitCode, 0);
const certificate = analyzeSourceFlow(source, { entry: { code: 0 } });
const verification = verifyFlowCertificate(certificate); assert.equal(verification.status, "verified-supplied-view-preservation");
const native = await import(pathToFileURL(join(source, "dist/region/region.js")).href);
const results = [];
for (const [name, lower] of [["baseline", historical], ["candidate", current]]) {
    const output = await lower(source, [certificate], [0]);
    const directory = join(here, name); configure(directory, { "region.ts": output.codeText, "region.types.ts": output.typesText });
    const commands = gates(directory); assert.equal(commands[0].exitCode, 0, commands[0].stdout); assert.equal(commands[1].exitCode, 0, commands[1].stdout);
    const pure = inspectNumberProject(directory).result; assert.equal(pure.accepted, true);
    const target = await import(pathToFileURL(join(directory, "dist/region/region.js")).href + `?${output.outputSha256}`);
    const observations = ["v0", "args[0]", 'a"v0"b', "v0\\n"].flatMap(text => [false, true].map(flag => ({ text, flag, native: native.probe(text, flag), generated: target.code0(text, flag) })));
    results.push({ name, commands, pureAdmission: pure, code: output.codeText, observations });
}
assert.ok(results[0].observations.some(item => item.native !== item.generated));
if (process.argv.includes("--expect-repaired")) assert.ok(results[1].observations.every(item => item.native === item.generated));
const report = { baselineCompilerSha256: hash(readFileSync(join(here, "pure-region-lowering.mjs"))), candidateCompilerSha256: hash(readFileSync(join(here, "isolated-repair.mjs"))),
    sourceSha256: hash(sourceText), sourceGates, certificateSha256: certificate.certificateSha256, verification: { status: verification.status, completeInputCover: verification.completeInputCover }, results,
    mechanism: "Regex substitution over complete emitted expression text rewrote v0 inside a quoted literal, changing a string equality while source-flow preservation and private-write joins remained valid.",
    outcome: process.argv.includes("--expect-repaired") ? "Token-aware substitution preserves all literal tokens; the same certified input control now agrees" : "Full admitted source and target baseline divergence reproduced" };
writeFileSync(join(here, process.argv.includes("--expect-repaired") ? "repair.json" : "baseline.json"), JSON.stringify(report, null, 2) + "\n");
process.stdout.write(JSON.stringify(results.map(result => ({ name: result.name, differingObservations: result.observations.filter(item => item.native !== item.generated) }))) + "\n");
