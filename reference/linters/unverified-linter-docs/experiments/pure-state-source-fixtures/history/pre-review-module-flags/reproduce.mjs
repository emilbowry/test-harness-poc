import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectStateSourceProject } from "./pure-state-source.mjs";
import { inspectStateSourceProject as inspectFixed } from "../../../pure-state-source.mjs";
import { stringifyWire } from "./pure-number-wire.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(here, "../../..");
const cases = [];
for (const name of ["negative-ambient", "negative-await-using"]) {
    const root = resolve(experiments, "pure-ts-fixtures", name);
    const old = inspectStateSourceProject(root);
    const fixed = inspectFixed(root);
    assert.equal(old.result.accepted, true);
    assert.equal(fixed.result.accepted, false);
    const record = { name, oldAccepted: true, fixedAccepted: false, fixedIssues: fixed.result.issues, sourceHashes: old.result.sourceHashes };
    if (name === "negative-ambient") {
        const created = old.createWorld(stringifyWire({ cells: [], roots: [] }));
        const output = old.call(created.world, "src/probe/probe.ts#build", stringifyWire([]));
        assert.equal(output.kind, "done"); assert.equal(output.value, 7);
        const native = await import(pathToFileURL(resolve(root, "dist/probe/probe.js")).href);
        let nativeError;
        try { native.build(); } catch (error) { nativeError = error; }
        assert.ok(nativeError instanceof ReferenceError);
        Object.assign(record, { modelValue: 7, nativeError: nativeError.name, nativeMessage: nativeError.message });
    }
    cases.push(record);
}
const files = ["pure-state-source.mjs", "pure-ts-checker.mjs", "pure-number-wire.mjs", "reproduce.mjs"].map(file => ({ file, sha256: createHash("sha256").update(readFileSync(resolve(here, file))).digest("hex") }));
writeFileSync(resolve(here, "reproduction.json"), JSON.stringify({ files, cases, note: "Existing previously built research fixtures are read only. The historic ambient model/native mismatch is demonstrated; await-using is rejected structurally without executing disposal." }, null, 2) + "\n");
console.log(JSON.stringify({ oldAccepted: 2, fixedRejected: 2, ambientMismatch: true }));
