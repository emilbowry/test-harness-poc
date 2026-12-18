import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectStateSourceProject } from "./pure-state-source.mjs";
import { stringifyWire } from "./pure-number-wire.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const fixture = resolve(root, "controls/01-shared-cell");
const checked = inspectStateSourceProject(fixture);
const base = checked.createWorld(stringifyWire({ cells: [], roots: [] }));
const factory = checked.call(base.world, "src/probe/probe.ts#factory", stringifyWire([0, { capability: "report" }]));
const values = checked.observe(factory.world, factory.value).items;
if (process.argv[2] === "lineage-child") {
    const outer = checked.call(factory.world, values[1], stringifyWire([1]));
    const inner = checked.call(outer.world, values[2], stringifyWire([2]));
    const raised = checked.resume(inner, inner.world, stringifyWire({ kind: "throw", value: "error" }));
    console.log(JSON.stringify({ noWriteRaisedWorldReused: raised.world === inner.world }));
    checked.resume(outer, raised.world, stringifyWire({ kind: "normal", value: { undefined: true } }));
    process.exitCode = 99;
} else {
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "lineage-child"], { encoding: "utf8", timeout: 3000 });
    assert.equal(child.error?.code, "ETIMEDOUT");
    assert.equal(JSON.parse(child.stdout.trim()).noWriteRaisedWorldReused, true);
    const sibling = checked.call(base.world, "src/probe/probe.ts#factory", stringifyWire([20, { capability: "report" }]));
    const crossed = checked.call(sibling.world, values[1], stringifyWire([1]));
    assert.equal(crossed.kind, "request");
    const siblingCell = checked.observe(sibling.world, sibling.value).items[0];
    assert.deepEqual(checked.observe(crossed.world, siblingCell).items, [21]);
    const imports = ["11-empty-runtime-import", "12-inline-type-only-import"].map(name => {
        const result = inspectStateSourceProject(resolve(root, "controls", name)).result;
        assert.equal(result.accepted, true);
        return { name, acceptedBeforeRepair: result.accepted, sourceHashes: result.sourceHashes };
    });
    const files = ["pure-state-source.mjs", "pure-ts-checker.mjs", "pure-number-wire.mjs", "reproduce.mjs"].map(name => ({ file: name, sha256: createHash("sha256").update(readFileSync(resolve(here, name))).digest("hex") }));
    const result = { kind: "historical-defect-reproduction", nodeVersion: process.version, files, sourceFixture: relative(root, fixture), sourceHashes: checked.result.sourceHashes,
        lineage: { reusedWorld: true, timeoutCode: child.error.code, stdout: child.stdout, stderr: child.stderr, signal: child.signal, status: child.status },
        sibling: { crossBranchTargetAccepted: true, wrongSiblingCellValue: 21 }, imports,
        note: "Exact preserved pre-repair engine; current source fixes are tested separately. Timeout demonstrates the old ancestor traversal hang, not an execution limit claim about migrated source." };
    writeFileSync(resolve(here, "reproduction.json"), JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify({ lineageTimeout: child.error.code, siblingAccepted: true, importsAccepted: imports.length }));
}
