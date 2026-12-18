import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const controls = dirname(fileURLToPath(import.meta.url));
const root = dirname(controls);
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const manifest = JSON.parse(readFileSync(join(controls, "manifest.json"), "utf8"));
const selected = process.argv[2]
    ? manifest.fixtures.filter(row => row.name === process.argv[2])
    : manifest.fixtures;
assert.ok(selected.length, "No selected fixture");
const records = [];
for (const fixture of selected) {
    const directory = join(root, fixture.directory);
    const output = join(controls, "results", fixture.name);
    mkdirSync(output, { recursive: true });
    for (const source of fixture.sourceHashes) assert.equal(hash(join(directory, source.file)), source.sha256);
    const gates = [];
    for (const command of ["check", "build", "lint"]) {
        const result = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
        for (const stream of ["stdout", "stderr"]) writeFileSync(join(output, `${command}.${stream}.txt`), result[stream] ?? "");
        gates.push({ command, exitCode: result.status, signal: result.signal, error: result.error ? String(result.error) : null });
        console.log(fixture.name, command, result.status);
    }
    for (const source of fixture.sourceHashes) assert.equal(hash(join(directory, source.file)), source.sha256);
    const result = {
        name: fixture.name, expectedAdmission: fixture.expectedAdmission,
        gates, sourceUnchanged: true, sourceHashes: fixture.sourceHashes,
        emittedSha256: hash(join(directory, "dist/probe/probe.js")),
        meaning: "Official check/build/lint outcomes only. No source-interpreter admission or runtime result is inferred from these gates.",
    };
    writeFileSync(join(output, "result.json"), JSON.stringify(result, null, 2) + "\n");
    records.push(result);
}
if (manifest.fixtures.every(row => existsSync(join(controls, "results", row.name, "result.json")))) {
    const allRecords = manifest.fixtures.map(row => {
        const record = JSON.parse(readFileSync(join(controls, "results", row.name, "result.json"), "utf8"));
        assert.deepEqual(record.sourceHashes, row.sourceHashes, "Retained gate evidence must match current fixture sources");
        for (const source of row.sourceHashes) assert.equal(hash(join(root, row.directory, source.file)), source.sha256);
        return record;
    });
    const summary = {
        fixtures: allRecords.length,
        checkPass: allRecords.filter(row => row.gates[0].exitCode === 0).length,
        buildPass: allRecords.filter(row => row.gates[1].exitCode === 0).length,
        lintPass: allRecords.filter(row => row.gates[2].exitCode === 0).length,
    };
    writeFileSync(join(controls, "gates.json"), JSON.stringify({
        schemaVersion: 1, recordedAt: new Date().toISOString(), nodeVersion: process.version,
        manifestSha256: hash(join(controls, "manifest.json")),
        runnerSha256: hash(fileURLToPath(import.meta.url)),
        producerSha256: hash(join(root, "prepare-controls.mjs")),
        collection: "Aggregates latest per-fixture official gate records, verifies each source hash against the current manifest and filesystem, and does not rerun unchanged fixtures.",
        summary, fixtures: allRecords,
    }, null, 2) + "\n");
    console.log(JSON.stringify(summary));
}
