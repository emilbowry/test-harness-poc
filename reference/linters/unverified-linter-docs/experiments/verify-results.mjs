import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const expected = JSON.parse(readFileSync(resolve(root, "expected-results.json"), "utf8"));
const failures = [];
for (const item of expected) {
    const dir = resolve(root, "results", item.case);
    const status = JSON.parse(readFileSync(resolve(dir, "status.json"), "utf8"));
    for (const command of ["check", "lint"]) {
        const actual = status.commands.find(row => row.command === command);
        if (actual.status !== item[`${command}Exit`] || actual.signal !== null || actual.error !== null) {
            failures.push(`${item.case}: unexpected ${command} outcome`);
        }
    }
    const stderr = readFileSync(resolve(dir, "lint.stderr.txt"), "utf8");
    const isCrash = stderr.includes("TypeError: Cannot read properties of undefined");
    if (isCrash !== (item.lintOutcome === "crashed")) failures.push(`${item.case}: crash classification changed`);
    if (item.lintOutcome === "accepted" && readFileSync(resolve(dir, "lint.stdout.txt"), "utf8") !== "lint: no findings\n") {
        failures.push(`${item.case}: accepted output changed`);
    }
}
const identity = JSON.parse(readFileSync(resolve(root, "results/runtime-identity.json"), "utf8"));
if (!identity.installedSourcesAllMatch) failures.push("Packaged sources differ from the snapshot");
if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
} else {
    console.log(`Verified ${expected.length} recorded check/lint outcomes and all ${identity.snapshotSourceFileCount} packaged source hashes.`);
}
