import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/51-generator-invariants");
const checkerPath = resolve(root, "../../pure-adt-checker.mjs");
const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const checkerHashBefore = digest(checkerPath);
const { inspectAdtProject, verifyBuiltImports } = await import(pathToFileURL(checkerPath));
const checked = inspectAdtProject(root);
if (!checked.result.accepted) {
    writeFileSync(resolve(out, "source-admission.json"), JSON.stringify(checked.result, null, 2) + "\n");
    console.log(JSON.stringify(checked.result));
    throw new Error("Actual generator source was not admitted");
}
const builtImports = verifyBuiltImports(root, checked.result);
const { initial, enqueue, drain, trace } = await import(
    pathToFileURL(resolve(root, "dist/generator/generator.js")),
);
const compiled = { enqueue, drain, trace };
const calls = [];
let currentScenario = "";
const freeze = value => {
    if (value !== null && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
    }
    return value;
};
const invoke = (name, args) => {
    const interpreted = checked.runJson("src/generator/generator.ts", name, JSON.stringify(args));
    const emittedOutput = compiled[name](...interpreted.input);
    const equal = JSON.stringify(emittedOutput) === JSON.stringify(interpreted.output);
    calls.push({ scenario: currentScenario, name, input: interpreted.input,
        interpreted: interpreted.output, emitted: emittedOutput, equal,
        steps: interpreted.steps, branchTrace: interpreted.branchTrace });
    if (!equal) throw new Error(`Source/emitted divergence at ${currentScenario}:${name}`);
    return freeze(emittedOutput);
};
const items = list => list[0] === "nil" ? [] : [list[1], ...items(list[2])];
const scenarios = JSON.parse(readFileSync(resolve(out, "all-traces.json"), "utf8"));
const evidence = [];
for (const saved of scenarios) {
    currentScenario = saved.scenario.name;
    let state = freeze(initial);
    const created = items(invoke("trace", [state]));
    const batches = [];
    for (const requests of saved.scenario.batches) {
        for (const request of requests) state = invoke("enqueue", [state, request]);
        const afterCalls = items(invoke("trace", [state]));
        const result = invoke("drain", [state, ["nil"]]);
        state = result[0];
        batches.push({ afterCalls, afterDrain: items(invoke("trace", [state])), outcomes: items(result[1]) });
    }
    const observed = { created, batches };
    evidence.push({ scenario: currentScenario,
        nativeEqual: JSON.stringify(observed) === JSON.stringify(saved.native),
        oldModelEqual: JSON.stringify(observed) === JSON.stringify(saved.previous),
        checkedModelEqual: JSON.stringify(observed) === JSON.stringify(saved.model) });
}
const checkerHashAfter = digest(checkerPath);
const summary = {
    recordedAt: new Date().toISOString(),
    checker: { path: checkerPath, sha256Before: checkerHashBefore,
        sha256After: checkerHashAfter, unchangedDuringRun: checkerHashBefore === checkerHashAfter },
    admission: checked.result,
    builtImports,
    actualInputDiscipline: "Every emitted stage is called only with the exact fresh reconstructed and frozen input returned by runJson after JSON parsing and source-schema validation.",
    calls: calls.length,
    equalCalls: calls.filter(call => call.equal).length,
    scenarios: evidence.length,
    nativeEqualScenarios: evidence.filter(row => row.nativeEqual).length,
    oldModelEqualScenarios: evidence.filter(row => row.oldModelEqual).length,
    checkedModelEqualScenarios: evidence.filter(row => row.checkedModelEqual).length,
    maxInterpreterSteps: Math.max(...calls.map(call => call.steps)),
    scenarioEvidence: evidence,
    sourceAndEmittedFiles: ["src/generator/generator.types.ts", "src/generator/generator.ts",
        "dist/generator/generator.js", "verify-admission.mjs"].map(path => ({ path, sha256: digest(resolve(root, path)) })),
};
writeFileSync(resolve(out, "admission-calls.json"), JSON.stringify(calls) + "\n");
writeFileSync(resolve(out, "source-admission.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify({ accepted: checked.result.accepted, calls: summary.calls,
    equalCalls: summary.equalCalls, scenarios: summary.scenarios,
    nativeEqual: summary.nativeEqualScenarios, oldEqual: summary.oldModelEqualScenarios,
    checkerUnchanged: summary.checker.unchangedDuringRun }));
if (summary.equalCalls !== summary.calls || summary.nativeEqualScenarios !== summary.scenarios ||
    summary.oldModelEqualScenarios !== summary.scenarios || !summary.checker.unchangedDuringRun) process.exitCode = 1;
