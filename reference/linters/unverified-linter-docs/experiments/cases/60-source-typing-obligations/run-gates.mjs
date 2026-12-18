import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = join(root, "../..");
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const manifestPath = join(root, "fixtures/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
assert.equal(manifest.fixtures.length, 8);
const selected = process.argv[2] ? manifest.fixtures.filter(row => row.name === process.argv[2]) : manifest.fixtures;
assert.ok(selected.length, "No selected fixture");
const commandIdentity = command => {
    const path = process.env.PATH.split(":").map(directory => join(directory, command)).find(file => existsSync(file) && statSync(file).isFile());
    return path ? { command, path, resolvedPath: realpathSync(path), sha256: hash(path) } : { command, path: null };
};
const commands = ["check", "build", "lint"].map(commandIdentity);
const walk = directory => existsSync(directory) ? readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name)]) : [];
const records = [];
for (const fixture of selected) {
    const directory = join(root, fixture.directory);
    const output = join(root, "raw-gates", fixture.name);
    mkdirSync(output, { recursive: true });
    for (const source of fixture.sourceHashes) assert.equal(hash(join(directory, source.file)), source.sha256, "Source changed before gate execution");
    const gates = [];
    for (const { command } of commands) {
        const run = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
        const streams = {};
        for (const stream of ["stdout", "stderr"]) {
            const file = join(output, `${command}.${stream}.txt`);
            writeFileSync(file, run[stream] ?? "");
            streams[stream] = { file: relative(root, file), sha256: hash(file) };
        }
        gates.push({ command, exitCode: run.status, signal: run.signal, error: run.error ? String(run.error) : null, ...streams });
        console.log(fixture.name, command, run.status);
    }
    for (const source of fixture.sourceHashes) assert.equal(hash(join(directory, source.file)), source.sha256, "Source changed during gate execution");
    const record = {
        name: fixture.name, gates, sourceUnchanged: true, sourceHashes: fixture.sourceHashes,
        renderedCompilerInputs: ["tsconfig.json", "tsconfig.build.json"].filter(file => existsSync(join(directory, file))).map(file => ({ file, sha256: hash(join(directory, file)) })),
        emittedFiles: walk(join(directory, "dist")).map(file => ({ file: relative(directory, file), sha256: hash(file) })),
        sourceExecuted: false,
    };
    writeFileSync(join(output, "result.json"), JSON.stringify(record, null, 2) + "\n");
    records.push(record);
}
if (manifest.fixtures.every(fixture => existsSync(join(root, "raw-gates", fixture.name, "result.json")))) {
const allRecords = manifest.fixtures.map(fixture => {
    const record = JSON.parse(readFileSync(join(root, "raw-gates", fixture.name, "result.json"), "utf8"));
    assert.deepEqual(record.sourceHashes, fixture.sourceHashes, "Retained gate source hashes differ from current fixture");
    for (const source of fixture.sourceHashes) assert.equal(hash(join(root, fixture.directory, source.file)), source.sha256);
    return record;
});
const summary = {
    fixtures: allRecords.length,
    checkPass: allRecords.filter(row => row.gates.find(gate => gate.command === "check").exitCode === 0).length,
    buildPass: allRecords.filter(row => row.gates.find(gate => gate.command === "build").exitCode === 0).length,
    lintPass: allRecords.filter(row => row.gates.find(gate => gate.command === "lint").exitCode === 0).length,
};
writeFileSync(join(root, "gates.json"), JSON.stringify({
    schemaVersion: 1, recordedAt: new Date().toISOString(), nodeVersion: process.version,
    manifest: { file: "fixtures/manifest.json", sha256: hash(manifestPath) },
    producer: { file: "prepare.mjs", sha256: hash(join(root, "prepare.mjs")) },
    runner: { file: "run-gates.mjs", sha256: hash(fileURLToPath(import.meta.url)) },
    environment: ["flake.nix", "flake.lock"].map(file => ({ file: relative(root, join(experiments, file)), sha256: hash(join(experiments, file)) })),
    commands, summary, fixtures: allRecords,
    collection: "Current records are collected by fixture and verified against exact current source hashes. Unchanged fixtures retain their prior official runs; only newly added controls receive another run.",
    initialFiveEvidence: ["gates.json", "manifest.json", "prepare.mjs", "run-gates.mjs"].map(file => ({ file: `raw-gates/initial-five/${file}`, sha256: hash(join(root, "raw-gates/initial-five", file)) })),
    initialSixEvidence: ["gates.json", "manifest.json", "prepare.mjs", "run-gates.mjs"].map(file => ({ file: `raw-gates/initial-six/${file}`, sha256: hash(join(root, "raw-gates/initial-six", file)) })),
    limits: "These are official source check/build/lint observations only. Every command is recorded regardless of preceding exit status. No source function, emitted program, or source interpreter was executed.",
}, null, 2) + "\n");
console.log(JSON.stringify(summary));
}
