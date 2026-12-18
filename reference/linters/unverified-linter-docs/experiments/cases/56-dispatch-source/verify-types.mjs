import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = dirname(fileURLToPath(import.meta.url));
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const names = ["src/dispatch/dispatch.ts", "src/dispatch/dispatch.types.ts"];
const sourceFiles = names.map(path => ({ path, sha256: hash(join(root, path)) }));
const nil = '["nil"]';
const dispatch = '["cons", ["dispatch", "outer", ["zero"]], ["nil"]]';
const doneState = `[${nil}, ${nil}, ${nil}, ${nil}]`;
const dispatchState = `[${nil}, ${dispatch}, ${nil}, ${nil}]`;
const pending = '["callback", "outer", "A", "r0", ["cons", ["add", "B"], ["nil"]]]';
const fixtures = [
    ["done-empty", "TDoneTransition", `["done", ${doneState}]`, true],
    ["step-can-finish", "TStepTransition", `["step", ${doneState}]`, true],
    ["pending-callback", "TPendingCallbackFrame", pending, true],
    ["active-dispatch", "TActiveState", dispatchState, true],
    ["done-with-active-stack", "TDoneTransition", `["done", ${dispatchState}]`, false],
    ["active-with-empty-stack", "TActiveState", doneState, false],
    ["dispatch-with-callback-payload", "TDispatchFrame", pending, false],
    ["callback-state-with-dispatch-frame", "TCallbackState", dispatchState, false],
    ["pending-with-empty-actions", "TPendingCallbackFrame", '["callback", "outer", "A", "r0", ["nil"]]', false],
    ["empty-with-pending-actions", "TEmptyCallbackFrame", pending, false],
    ["callback-with-unknown-action", "TCallbackFrame", '["callback", "outer", "A", "r0", ["cons", ["clear", "B"], ["nil"]]]', false],
];
const cases = [];
for (const [name, type, value, expectedAccepted] of fixtures) {
    const directory = join(root, "type-controls", name);
    for (const path of [...names, "CONFIG.pkl", "package.json"]) {
        const target = join(directory, path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, readFileSync(join(root, path)));
    }
    const file = "src/control/control.ts";
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), `import type { ${type} } from "../dispatch/dispatch.types.ts";\nconst value: ${type} = ${value};\nexport { value };\n`);
    const run = spawnSync("check", [], { cwd: directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    assert.equal(run.status === 0, expectedAccepted, `${name}: ${run.stdout}${run.stderr}`);
    cases.push({ name, type, expectedAccepted, accepted: run.status === 0,
        project: `type-controls/${name}`, sourceFiles: [...names, file].map(path => ({ path, sha256: hash(join(directory, path)) })),
        gate: { command: "check", exitCode: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr } });
}
for (const item of sourceFiles) assert.equal(hash(join(root, item.path)), item.sha256);
const result = { schemaVersion: 1, command: "nix develop path:. --command node cases/56-dispatch-source/verify-types.mjs",
    runnerSha256: hash(fileURLToPath(import.meta.url)), sourceFiles, cases, passed: cases.length, failed: 0,
    scope: "Compiler acceptance/rejection controls for actual source aliases. This checks frame/state shape membership, not reachability of every admitted state or a quantified behavioral relation." };
writeFileSync(join(root, "type-control-results.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ passed: cases.length, accepted: cases.filter(item => item.accepted).length, rejected: cases.filter(item => !item.accepted).length }));
