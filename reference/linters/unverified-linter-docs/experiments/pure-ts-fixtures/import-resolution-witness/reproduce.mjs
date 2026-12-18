import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspectProject } from "./checker-before-repair.mjs";

// Historical source snapshot deliberately retains the import-admission bug.
// These isolated runtime probes print a marker and return another string; they
// do not touch external state. Current admission is tested by the main runner.
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = dirname(here);
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const cases = [];
for (const name of ["negative-package-import", "negative-relative-js-shadow", "negative-relative-js-source", "accepted-relative-helper"]) {
    const directory = join(fixtures, name);
    const compilation = ["check", "build"].map(command => {
        const run = spawnSync(command, [], { cwd: directory, encoding: "utf8" });
        assert.equal(run.status, 0, `${name} ${command}: ${run.stdout}${run.stderr}`);
        return { command, exitCode: run.status, stdout: run.stdout, stderr: run.stderr };
    });
    const inspected = inspectProject(directory);
    const lint = spawnSync("lint", [], { cwd: directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    const files = ["package.json", "src/probe/probe.ts", "dist/probe/probe.js", "tsconfig.json", "tsconfig.build.json"];
    if (name === "negative-package-import") files.push("src/helper.ts", "runtime/evil.mjs");
    if (name === "negative-relative-js-shadow") files.push("src/probe/helper.d.ts", "src/probe/helper.js");
    else files.push("src/helper.ts", "dist/helper.js");
    const record = { name, compilation, currentProductionLint: { exitCode: lint.status, signal: lint.signal, stdout: lint.stdout, stderr: lint.stderr }, beforeRepair: inspected.result,
        hashes: files.map(file => ({ file, sha256: hash(join(directory, file)) })) };
    if (inspected.result.accepted) {
        record.extracted = inspected.extract("src/probe/probe.ts", "build", ["source-value"]);
        const runtime = spawnSync("node", ["--input-type=module", "-e", "import('./dist/probe/probe.js').then(m => console.log(JSON.stringify({result:m.build('source-value')})))"], { cwd: directory, encoding: "utf8" });
        assert.equal(runtime.status, 0, runtime.stderr);
        record.builtRuntime = { exitCode: runtime.status, stdout: runtime.stdout, stderr: runtime.stderr };
        if (name === "negative-package-import") {
            assert.equal(record.extracted, "source-value");
            assert.equal(runtime.stdout, 'CONDITIONAL_IMPORT_RUNTIME_EVENT\n{"result":"runtime-shadow"}\n');
            record.conclusion = "Previous checker accepts and extracts source-value, while emitted JS imports a different module, prints an import-time event and returns runtime-shadow";
        } else {
            assert.equal(runtime.stdout, '{"result":"source-value"}\n');
            record.conclusion = "This explicit build agrees; .js-to-.ts resolution is still outside the repaired edge grammar";
        }
    } else {
        assert.ok(inspected.result.issues.some(issue => issue.code === "EXTERNAL_VALUE_IMPORT"));
        record.conclusion = "Adjacent declaration/runtime-JS shadow was already rejected: declaration-only provenance plus unsupported owned JS source. No unadmitted source is run";
    }
    cases.push(record);
}
const output = { command: "nix develop path:. --command node pure-ts-fixtures/import-resolution-witness/reproduce.mjs",
    oldCheckerSha256: hash(join(here, "checker-before-repair.mjs")),
    reproductionSourceSha256: hash(fileURLToPath(import.meta.url)),
    scope: "Historical pre-repair witness only; the copied checker is intentionally vulnerable and is not the current admission entry point",
    cases };
writeFileSync(join(here, "pre-repair.json"), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify({ reproduced: cases.map(item => ({ name: item.name, oldAccepted: item.beforeRepair.accepted })) }));
