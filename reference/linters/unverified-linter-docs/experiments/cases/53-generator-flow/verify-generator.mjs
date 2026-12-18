import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { initial, enqueue, drain, trace } from "./dist/generator/generator.js";
import { create as oldCreate, enqueue as oldEnqueue, drain as oldDrain } from "../48-generator-transition/dist/generator/generator.js";
const create = () => initial;
import { nativeScenario } from "./native-oracle.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/53-generator-flow");
mkdirSync(out, { recursive: true });
const items = list => list[0] === "nil" ? [] : [list[1], ...items(list[2])];
const freeze = value => {
    if (value !== null && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
    }
    return value;
};
const modelScenario = scenario => {
    let state = freeze(create());
    const created = items(trace(state));
    const batches = [];
    for (const requests of scenario.batches) {
        for (const request of requests) state = freeze(enqueue(state, freeze(request)));
        const afterCalls = items(trace(state));
        const result = freeze(drain(state, ["nil"]));
        state = result[0];
        batches.push({ afterCalls, afterDrain: items(trace(state)), outcomes: items(result[1]) });
    }
    return { created, batches };
};
const previousModelScenario = scenario => {
    let state = freeze(oldCreate());
    const created = items(state[3]);
    const batches = [];
    for (const requests of scenario.batches) {
        for (const request of requests) state = freeze(oldEnqueue(state, freeze(request)));
        const afterCalls = items(state[3]);
        const result = freeze(oldDrain(state, ["nil"]));
        state = result[0];
        batches.push({ afterCalls, afterDrain: items(state[3]), outcomes: items(result[1]) });
    }
    return { created, batches };
};

const next = (id, value = "undefined") => [id, "next", value];
const finish = (id, value = "stop-a") => [id, "return", value];
const fail = (id, value = "boom-a") => [id, "throw", value];
const scenario = (name, ...batches) => ({ name, batches });
const named = [
    scenario("inert-creation"),
    scenario("first-demand-only", [next("q0", "next-a")]),
    scenario("normal-demand-with-yielding-finally", [next("q0")], [next("q1", "next-a")], [next("q2", "next-b")], [next("q3")], [next("q4")]),
    scenario("return-before-start-skips-body-and-finally", [finish("q0")], [next("q1")]),
    scenario("throw-before-start-skips-body-and-finally", [fail("q0")], [next("q1")]),
    scenario("early-return-suspends-finally", [next("q0")], [finish("q1")]),
    scenario("early-return-resumes-finally", [next("q0")], [finish("q1")], [next("q2")]),
    scenario("early-throw-suspends-finally", [next("q0")], [fail("q1")]),
    scenario("early-throw-rejects-after-finally-resumption", [next("q0")], [fail("q1")], [next("q2")]),
    scenario("return-after-second-yield", [next("q0")], [next("q1", "next-a")], [finish("q2")], [next("q3")]),
    scenario("return-overrides-pending-throw-in-finally", [next("q0")], [fail("q1")], [finish("q2", "stop-b")], [next("q3")]),
    scenario("throw-overrides-pending-return-in-finally", [next("q0")], [finish("q1")], [fail("q2", "boom-b")], [next("q3")]),
    scenario("throw-overrides-normal-completion-in-finally", [next("q0")], [next("q1")], [next("q2")], [fail("q3")]),
    scenario("queued-next-demands", [next("q0"), next("q1", "next-a"), next("q2", "next-b"), next("q3"), next("q4")]),
    scenario("queued-early-return", [next("q0"), finish("q1"), next("q2"), next("q3")]),
    scenario("queued-throw-then-next", [next("q0"), fail("q1"), next("q2"), next("q3")]),
    scenario("queued-throw-then-return-overrides", [next("q0"), fail("q1"), finish("q2", "stop-b"), next("q3")]),
    scenario("completed-generator-request-kinds", [finish("q0")], [next("q1"), finish("q2", "stop-b"), fail("q3"), next("q4")]),
];
const generated = [];
const constructors = [next, finish, fail];
for (const first of constructors) {
    for (const second of constructors) {
        for (const third of constructors) {
            const requests = [first("q0"), second("q1"), third("q2")];
            generated.push(scenario(`generated-queued-${generated.length}`, requests));
            generated.push(scenario(`generated-sequential-${generated.length}`, ...requests.map(request => [request])));
        }
    }
}
const saved51 = JSON.parse(readFileSync(resolve(root, "../../results/51-generator-invariants/all-traces.json"), "utf8"));
const evidence = [];
for (const candidate of [...named, ...generated]) {
    const model = modelScenario(candidate);
    const native = await nativeScenario(candidate);
    const previous = previousModelScenario(candidate);
    const previous51 = saved51.find(row => row.scenario.name === candidate.name).model;
    evidence.push({ previous51, old51Equal: JSON.stringify(model) === JSON.stringify(previous51), scenario: candidate, equal: JSON.stringify(model) === JSON.stringify(native), oldEqual: JSON.stringify(model) === JSON.stringify(previous), model, native, previous });
}
const failures = evidence.filter(item => !item.equal || !item.oldEqual || !item.old51Equal);
const names = ["src/generator/generator.types.ts", "src/generator/generator.ts",
    "dist/generator/generator.js", "native-oracle.mjs", "verify-generator.mjs", "../48-generator-transition/dist/generator/generator.js"];
const summary = {
    recordedAt: new Date().toISOString(),
    node: process.execPath,
    sourceFiles: names.map(path => ({ path, sha256: createHash("sha256").update(readFileSync(resolve(root, path))).digest("hex") })),
    cases: evidence.length, namedCases: named.length, generatedCases: generated.length,
    equalCases: evidence.filter(item => item.equal).length, failures: failures.length,
    old51EqualCases: evidence.filter(item => item.old51Equal).length,
    oldModelEqualCases: evidence.filter(item => item.oldEqual).length,
    observations: "Inert-creation body trace; cumulative body trace immediately after each synchronous request batch; cumulative body trace after all batch requests settle; fulfillment/rejection and value/done for each request in request-ID order.",
    modelInputsAndExternallyReturnedStatesDeepFrozen: true,
    namedEvidence: evidence.slice(0, named.length), failingEvidence: failures,
};
writeFileSync(resolve(out, "correspondence.json"), JSON.stringify(summary, null, 2) + "\n");
writeFileSync(resolve(out, "all-traces.json"), JSON.stringify(evidence) + "\n");
console.log(JSON.stringify({ cases: summary.cases, equalCases: summary.equalCases, failures: summary.failures }));
if (failures.length) process.exitCode = 1;
