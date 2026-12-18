import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { analyzeSourceFlow, verifyFlowCertificate } from "../../../source-flow-preservation.mjs";
import { lowerPrivateRegions as historical } from "./pure-region-lowering.mjs";
import { lowerPrivateRegions as current } from "./isolated-repair.mjs";
const here = dirname(fileURLToPath(import.meta.url)), source = join(here, "source");
const hash = text => createHash("sha256").update(text).digest("hex");
const sourceText = 'type TInput = [number, boolean];\ntype TCell = [number];\ntype TProbe = (...args: TInput) => number;\nconst probe: TProbe = (...args) => { const cell: TCell = [0]; if (args[1]) { cell[0] = Math.max(0, args[0]); } return cell[0]; };\nexport { probe };\n';
mkdirSync(join(source, "src/region"), { recursive: true });
writeFileSync(join(source, "src/region/region.ts"), sourceText);
writeFileSync(join(source, "CONFIG.pkl"), 'amends "modulepath:/CONFIG.types.pkl"\n\nname = "speculation-reproduction"\nversion = "1.0.0"\n`project-type` = "node"\n');
writeFileSync(join(source, "package.json"), '{"private":true,"type":"module"}\n');
const gates = ["check", "build"].map(command => { const result = spawnSync(command, [], { cwd: source, encoding: "utf8" }); return { command, exitCode: result.status, stdout: result.stdout, stderr: result.stderr }; });
gates.forEach(gate => assert.equal(gate.exitCode, 0, gate.stdout));
const certificate = analyzeSourceFlow(source, { entry: { code: 0 } });
const verified = verifyFlowCertificate(certificate); assert.equal(verified.status, "verified-supplied-view-preservation");
function orphanHelpers(output) {
    const declarations = [...output.codeText.matchAll(/^const (branch\d+):/gm)].map(match => match[1]);
    const mapped = new Set(output.maps.flatMap(item => item.role === "intrinsic-helper" ? [item.helper] : item.role === "branch-continuation" ? [item.yes, item.no] : []));
    return declarations.filter(name => !mapped.has(name));
}
const before = await historical(source, [certificate], [0]);
const beforeOrphans = orphanHelpers(before); assert.deepEqual(beforeOrphans, ["branch0"]);
const after = await current(source, [certificate], [0]);
const afterOrphans = orphanHelpers(after);
if (process.argv.includes("--expect-repaired")) assert.deepEqual(afterOrphans, []);
const report = { baselineCompilerSha256: hash(readFileSync(join(here, "pure-region-lowering.mjs"))), candidateCompilerSha256: hash(readFileSync(join(here, "isolated-repair.mjs"))),
    sourceSha256: hash(sourceText), gates, certificateSha256: certificate.certificateSha256, verification: { status: verified.status, completeInputCover: verified.completeInputCover },
    before: { helpers: before.helperCount, orphans: beforeOrphans, code: before.codeText, maps: before.maps },
    after: { helpers: after.helperCount, orphans: afterOrphans, code: after.codeText, maps: after.maps },
    mechanism: "Speculative assignment transfer compiled an intrinsic helper before deciding the branch contained runtime operations. Rollback discarded source maps but retained the helper table, creating an unreachable unmapped helper.",
    outcome: afterOrphans.length ? "baseline source-map violation reproduced; no correction yet" : "isolated syntactic preflight prevents helper-producing expressions during the assignment-only phi probe" };
writeFileSync(join(here, process.argv.includes("--expect-repaired") ? "repair.json" : "baseline.json"), JSON.stringify(report, null, 2) + "\n");
process.stdout.write(JSON.stringify({ beforeOrphans, afterOrphans }) + "\n");
