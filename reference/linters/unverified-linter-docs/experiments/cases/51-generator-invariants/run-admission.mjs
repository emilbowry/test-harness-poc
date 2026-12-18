import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/51-generator-invariants");
const started = new Date().toISOString();
const result = spawnSync(process.execPath, ["verify-admission.mjs"], {
    cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024,
});
for (const stream of ["stdout", "stderr"]) {
    writeFileSync(resolve(out, `admission.${stream}.txt`), result[stream] ?? "");
}
writeFileSync(resolve(out, "admission-status.json"), JSON.stringify({
    command: process.execPath, args: ["verify-admission.mjs"], cwd: root,
    started, status: result.status, signal: result.signal,
    error: result.error?.message ?? null,
}, null, 2) + "\n");
console.log((result.stdout ?? "") + (result.stderr ?? ""));
process.exitCode = result.status ?? 1;
