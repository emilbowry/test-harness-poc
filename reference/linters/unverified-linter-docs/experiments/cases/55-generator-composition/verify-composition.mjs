import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { nativeScenario } from "./native-oracle.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/55-generator-composition");
mkdirSync(out, { recursive: true });
const digest = value => createHash("sha256").update(value).digest("hex");
const hashFile = path => digest(readFileSync(path));
const checkerPath = resolve(experiments, "pure-adt-checker.mjs");
const checkerBefore = hashFile(checkerPath);
const { inspectAdtProject, verifyBuiltImports } = await import(pathToFileURL(checkerPath));
const checked = inspectAdtProject(root);
writeFileSync(resolve(out, "source-admission.json"), JSON.stringify(checked.result, null, 2) + "\n");
assert.ok(checked.result.accepted, JSON.stringify(checked.result.issues));
const builtImports = verifyBuiltImports(root, checked.result);
const child = await import(pathToFileURL(resolve(root, "dist/child/generator.js")));
const composition = await import(pathToFileURL(resolve(root, "dist/composition/composition.js")));
const frozen = value => {
    if (value !== null && typeof value === "object") {
        Object.values(value).forEach(frozen); Object.freeze(value);
    }
    return value;
};
const items = list => list[0] === "nil" ? [] : [list[1], ...items(list[2])];
const calls = [];
let scenarioName = "";
const invoke = (module, name, args) => {
    const interpreted = checked.runJson(`src/${module}/${module === "child" ? "generator" : "composition"}.ts`, name, JSON.stringify(args));
    const emitted = (module === "child" ? child : composition)[name](...interpreted.input);
    const equal = JSON.stringify(interpreted.output) === JSON.stringify(emitted);
    calls.push({ scenario: scenarioName, module, name, input: interpreted.input,
        interpreted: interpreted.output, emitted, equal, steps: interpreted.steps,
        branchTrace: interpreted.branchTrace });
    assert.ok(equal, `${scenarioName}:${module}:${name}`);
    return frozen(emitted);
};
const directChild = (state, request) => {
    const active = invoke("child", "enqueueIdle", [state, request]);
    return invoke("child", "settle", [active[1], active[3]]);
};
const modelScenario = scenario => {
    let childState = frozen(["idle", ["start"], ["nil"]]);
    const prelude = [];
    for (const request of scenario.prelude) {
        const settled = directChild(childState, request); childState = settled[0];
        prelude.push({ outcome: settled[1], childTrace: items(childState[2]) });
    }
    let state = invoke("composition", "create", [scenario.operator, scenario.policy, scenario.adapter, childState]);
    const created = { childTrace: items(childState[2]), events: [] };
    const boundaries = [];
    for (const request of scenario.requests) {
        const plan = invoke("composition", "request", [state, request]);
        const settled = plan[0] === "settled" ? plan : invoke("composition", "resume", [plan[5], invoke("composition", "invokeChild", [plan])]);
        state = settled[1];
        const projected = invoke("composition", "view", [state]); childState = projected[0];
        boundaries.push({ outcome: settled[2], childTrace: items(childState[2]), events: items(projected[1]) });
    }
    const postChild = [];
    for (const request of scenario.postChild) {
        const settled = directChild(childState, request); childState = settled[0];
        postChild.push({ outcome: settled[1], childTrace: items(childState[2]) });
    }
    return { prelude, created, boundaries, postChild };
};
const next = (id, value = "undefined") => [id, "next", value];
const ret = (id, value = "stop-a") => [id, "return", value];
const thr = (id, value = "boom-a") => [id, "throw", value];
const scenarios = [];
const add = (name, operator, policy, adapter, requests, prelude = [], postChild = []) => scenarios.push({ name, operator, policy, adapter, prelude, requests, postChild });
for (const operator of ["delegate", "consume"]) {
    add(`${operator}-normal-exhaustion-and-continuation`, operator, "continue", "child51", [next("q0", "next-a"), next("q1", "next-b"), next("q2"), next("q3"), next("q4"), next("q5")]);
    add(`${operator}-return-before-start`, operator, "continue", "child51", [ret("q0"), next("q1"), thr("q2")], [], [next("q5")]);
    add(`${operator}-throw-before-start`, operator, "continue", "child51", [thr("q0"), next("q1")], [], [next("q5")]);
    add(`${operator}-return-yielding-cleanup-and-post-demand`, operator, "continue", "child51", [next("q0"), ret("q1"), next("q2"), next("q3")], [], [next("q5"), next("q6")]);
    add(`${operator}-throw-yielding-cleanup-and-post-demand`, operator, "continue", "child51", [next("q0"), thr("q1"), next("q2")], [], [next("q5"), next("q6")]);
    add(`${operator}-child-next-failure`, operator, "continue", "child51", [next("q0"), next("q1")], [next("q0"), thr("q1")]);
    add(`${operator}-child-already-exhausted`, operator, "continue", "child51", [next("q0"), next("q1")], [next("q0"), next("q1"), next("q2"), next("q3")]);
    add(`${operator}-close-rejection-versus-return`, operator, "continue", "reject-return", [next("q0"), ret("q1"), next("q2")], [], [next("q5")]);
    add(`${operator}-close-rejection-versus-throw`, operator, "continue", "reject-return", [next("q0"), thr("q1"), next("q2")], [], [next("q5")]);
}
for (const policy of ["break", "body-return", "body-throw"]) for (const adapter of ["child51", "reject-return"]) {
    add(`consumer-${policy}-${adapter}`, "consume", policy, adapter, [next("q0"), next("q1", "next-b"), next("q2")], [], [next("q5"), next("q6")]);
}
add("consumer-close-does-not-drain-finally", "consume", "continue", "child51", [next("q0"), ret("q1")], [], [next("q5"), next("q6")]);
add("delegate-return-then-next-reaches-after", "delegate", "continue", "child51", [next("q0"), ret("q1"), next("q2")]);
add("delegate-return-done-skips-after", "delegate", "continue", "child51", [next("q0"), ret("q1"), ret("q2", "stop-b"), next("q3")]);
add("consumer-close-from-finalizer-overrides-child-throw", "consume", "continue", "child51", [next("q0"), ret("q1"), next("q2")], [next("q0"), thr("q1")]);
const namedCount = scenarios.length;
const constructors = [next, ret, thr];
const modes = [["delegate", "continue"], ["consume", "continue"], ["consume", "break"], ["consume", "body-return"], ["consume", "body-throw"]];
for (const [operator, policy] of modes) for (const adapter of ["child51", "reject-return"]) {
    for (const first of constructors) for (const second of constructors) for (const third of constructors) {
        add(`bounded-${scenarios.length}`, operator, policy, adapter, [first("q0"), second("q1"), third("q2")]);
    }
}
const evidence = [];
for (const scenario of scenarios) {
    scenarioName = scenario.name;
    const native = await nativeScenario(scenario);
    const model = modelScenario(scenario);
    const equal = JSON.stringify(native) === JSON.stringify(model);
    evidence.push({ scenario, equal, model, native });
    if (!equal) {
        writeFileSync(resolve(out, "mismatch.json"), JSON.stringify(evidence.at(-1), null, 2) + "\n");
        throw new Error(`Mismatch ${scenario.name}`);
    }
}
const selected = name => evidence.find(e => e.scenario.name === name);
assert.equal(selected("consumer-close-does-not-drain-finally").model.boundaries[1].childTrace.at(-1)[0], "finally-enter");
assert.equal(selected("consumer-close-does-not-drain-finally").model.postChild[0].childTrace.at(-1)[0], "finally-exit");
assert.deepEqual(selected("delegate-return-then-next-reaches-after").model.boundaries[2].outcome, ["q2", "fulfilled", "after", false]);
assert.deepEqual(selected("consumer-close-rejection-versus-throw")?.model.boundaries[1]?.outcome ?? selected("consume-close-rejection-versus-throw").model.boundaries[1].outcome, ["q1", "rejected", "boom-a"]);
const checkerAfter = hashFile(checkerPath);
assert.equal(checkerBefore, checkerAfter);
const summary = {
    recordedAt: new Date().toISOString(), scenarios: scenarios.length, namedScenarios: namedCount,
    equalScenarios: evidence.filter(e => e.equal).length, stageCalls: calls.length,
    equalStageCalls: calls.filter(c => c.equal).length, maxInterpreterSteps: Math.max(...calls.map(c => c.steps)),
    observations: "Only after each outer request fully settles, plus creation and explicitly requested direct child prelude/post-close demand. No interleaved or queued outer requests, microtask ordering, thenables or broad host scheduling equivalence.",
    protocolFixture: "reject-return is an explicit iterator-protocol adapter, not behavior or a modification of the frozen case51 child. It rejects before forwarding return to that child.",
    inputDiscipline: "Every interpreted source stage decodes and validates closed JSON input; emitted stage receives exactly the reconstructed frozen input returned by runJson. All owned wrapper and child modules are admitted together.",
    childStep: "Copied enqueueIdle returns TImmediateState; copied settle returns exact TSettled. No list-cardinality guard, cast or fabricated fallback.",
    checker: { path: checkerPath, sha256Before: checkerBefore, sha256After: checkerAfter },
    admission: checked.result, builtImports,
    specification: [
        {url:"https://tc39.es/ecma262/multipage/abstract-operations.html#sec-asynciteratorclose",claim:"Close calls return with zero arguments, awaits once, prioritizes an existing throw, and does not inspect done or drain."},
        {url:"https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-generator-function-definitions-runtime-semantics-evaluation",claim:"Delegation forwards received completion values; done:false from return yields and subsequent next can continue the wrapper normally."},
        {url:"https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-runtime-semantics-forinofbodyevaluation-lhs-stmt-iterator-lhskind-labelset",claim:"An abrupt consumer body closes; failure while obtaining the next result exits before that close path."},
    ],
    limitations: ["Finite closed value/error domains and one frozen child program.","No missing iterator methods, malformed result objects, accessor/proxy failures or sync-iterator fallback.","No resource I/O, awaited resource cleanup or composition of arbitrary child bodies.","No global SWR equivalence, termination or linter acceptance claim."],
};
writeFileSync(resolve(out, "all-traces.json"), JSON.stringify(evidence, null, 2) + "\n");
writeFileSync(resolve(out, "admission-calls.json"), JSON.stringify(calls) + "\n");
writeFileSync(resolve(out, "composition-results.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify({scenarios:summary.scenarios,equal:summary.equalScenarios,stageCalls:summary.stageCalls,equalStageCalls:summary.equalStageCalls,accepted:checked.result.accepted}));
