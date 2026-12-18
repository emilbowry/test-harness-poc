import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const controls = dirname(here);
const manifest = JSON.parse(readFileSync(join(controls, "manifest.json"), "utf8"));
const selected = manifest.fixtures.filter(row => /^(11|12|13|14|15|16)-/.test(row.name));
assert.equal(selected.length, 6);
for (const fixture of selected) {
    const result = spawnSync(process.execPath, [join(controls, "run-gates.mjs"), fixture.name], { cwd: controls, stdio: "inherit" });
    assert.equal(result.status, 0, "Official gate recorder failed");
}
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const evidence = selected.map(fixture => {
    const directory = join(dirname(controls), fixture.directory);
    return {
        name: fixture.name,
        emitted: walk(join(directory, "dist")).map(file => ({
            file: relative(directory, file), sha256: hash(file),
            source: file.endsWith(".js") || file.endsWith(".jsx") ? readFileSync(file, "utf8") : undefined,
        })),
    };
});
writeFileSync(join(here, "additional-build-graph.json"), JSON.stringify({
    schemaVersion: 1,
    producer: relative(dirname(controls), fileURLToPath(import.meta.url)),
    producerSha256: hash(fileURLToPath(import.meta.url)),
    fixtureProducerSha256: hash(join(here, "prepare-additional.mjs")),
    manifestSha256: hash(join(controls, "manifest.json")),
    meaning: "Exact emitted source and file hashes after ordinary check/build/lint. This records module-edge spelling and inventory, without executing modules or inferring interpreter admission.",
    fixtures: evidence,
}, null, 2) + "\n");
