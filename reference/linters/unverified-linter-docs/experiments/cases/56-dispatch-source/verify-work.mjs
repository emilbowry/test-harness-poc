import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { inspectAdtProject } from "../../pure-adt-checker.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const eagerRoot = join(root, "attempts/eager-fold");
for (const file of ["CONFIG.pkl", "package.json"]) writeFileSync(join(eagerRoot, file), readFileSync(join(root, file)));
const gate = spawnSync("check", [], { cwd: eagerRoot, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
assert.equal(gate.status, 0, `${gate.stdout}${gate.stderr}`);
const selected = inspectAdtProject(root);
const eager = inspectAdtProject(eagerRoot);
assert.equal(selected.result.accepted, true);
assert.equal(eager.result.accepted, true);
const list = values => values.reduceRight((tail, value) => ["cons", value, tail], ["nil"]);
const run = (checked, input) => {
    try {
        const result = checked.runJson("src/dispatch/dispatch.ts", "step", JSON.stringify(input));
        return { status: "returned", input: result.input, output: result.output,
            steps: result.steps, branchTrace: result.branchTrace };
    } catch (error) {
        if (error.code !== "RESOURCE_LIMIT") throw error;
        return { status: "resource-limit", code: error.code, message: error.message };
    }
};
const prefixInput = [
    [["nil"], ["nil"], "outer"],
    [list(Array.from({ length: 150 }, () => ["A", false])),
        ["cons", ["dispatch", "outer", ["zero"]], ["nil"]], ["nil"], ["nil"]],
];
const prefixSelected = run(selected, prefixInput);
const prefixEager = run(eager, prefixInput);
assert.equal(prefixSelected.status, "returned");
assert.equal(prefixEager.status, "returned");
assert.deepEqual(prefixSelected.output, prefixEager.output);
assert.ok(prefixEager.steps > prefixSelected.steps * 10);
const ruleInput = [
    [["nil"], list(Array.from({ length: 150 }, () => ["r0", "A", "outer", ["nil"]])), "outer"],
    [["cons", ["A", true], ["nil"]],
        ["cons", ["dispatch", "outer", ["zero"]], ["nil"]],
        list(Array.from({ length: 150 }, () => "r1")), ["nil"]],
];
const ruleSelected = run(selected, ruleInput);
const ruleEager = run(eager, ruleInput);
assert.equal(ruleSelected.status, "returned");
assert.equal(ruleEager.status, "resource-limit");
const result = { schemaVersion: 1, command: "nix develop path:. --command node cases/56-dispatch-source/verify-work.mjs",
    runnerSha256: hash(fileURLToPath(import.meta.url)), selectedAdmission: selected.result, nonselectedAdmission: eager.result,
    nonselectedCheck: { command: "check", exitCode: gate.status, signal: gate.signal, stdout: gate.stdout, stderr: gate.stderr },
    cases: [
        { name: "cursor-zero-large-slot-tail", ingress: JSON.stringify(prefixInput), selected: prefixSelected, nonselected: prefixEager },
        { name: "first-rule-hit-large-rule-and-used-tails", ingress: JSON.stringify(ruleInput), selected: ruleSelected, nonselected: ruleEager },
    ],
    scope: "Source-linked bounded interpreter work control. The selected implementation preserves case47 short-circuit recursion. The discarded eager fold uses extra work and can hit RESOURCE_LIMIT on valid finite data. Steps are interpreter operations, not wall time or native runtime costs." };
writeFileSync(join(root, "work-comparison.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ prefixSelectedSteps: prefixSelected.steps, prefixEagerSteps: prefixEager.steps, ruleSelectedSteps: ruleSelected.steps, ruleEagerStatus: ruleEager.status }));
