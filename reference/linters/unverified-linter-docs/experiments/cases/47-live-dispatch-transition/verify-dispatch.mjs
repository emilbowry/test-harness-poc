import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { begin, step } from "./dist/dispatch/dispatch.js";
import { nativeDispatch } from "./native-oracle.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/47-live-dispatch-transition");
mkdirSync(out, { recursive: true });
const list = values => values.length === 0
    ? ["nil"] : ["cons", values[0], list(values.slice(1))];
const items = value => value[0] === "nil"
    ? [] : [value[1], ...items(value[2])];
const freeze = value => {
    if (value !== null && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
    }
    return value;
};
const inputOf = scenario => list(scenario.rules.map(rule =>
    [rule.id, rule.listener, rule.event, list(rule.actions)]));
const runModel = scenario => {
    const encoded = freeze([list(scenario.initial), inputOf(scenario), scenario.event]);
    let state = freeze(begin(encoded));
    let transitions = 0;
    for (; transitions < 10000; transitions += 1) {
        const next = step(encoded, state);
        if (next[0] === "done") return {
            trace: items(state[3]),
            listeners: items(state[0]).filter(slot => slot[1]).map(slot => slot[0]),
            used: items(state[2]).sort(),
            transitions,
        };
        state = freeze(next[1]);
    }
    throw new Error("Model transition budget exhausted");
};
const rule = (id, listener, event, actions) => ({ id, listener, event, actions });
const scenario = (name, initial, rules, event = "outer") => ({ name, initial, rules, event });
const named = [
    scenario("baseline", ["A", "B"], []),
    scenario("duplicate-initial-registration", ["A", "A", "B"], []),
    scenario("delete-unvisited-listener", ["A", "B"], [rule("r0", "A", "outer", [["delete", "B"]])]),
    scenario("add-new-listener", ["A", "B"], [rule("r0", "A", "outer", [["add", "C"]])]),
    scenario("delete-readd-unvisited-moves-to-end", ["A", "B", "C"], [rule("r0", "A", "outer", [["delete", "B"], ["add", "B"]])]),
    scenario("delete-readd-self-revisits", ["A", "B"], [rule("r0", "A", "outer", [["delete", "A"], ["add", "A"]])]),
    scenario("add-existing-is-idempotent", ["A", "B"], [rule("r0", "A", "outer", [["add", "B"]])]),
    scenario("delete-readd-visited-listener", ["A", "B"], [rule("r0", "B", "outer", [["delete", "A"], ["add", "A"]])]),
    scenario("synchronous-reentrant-dispatch", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]])]),
    scenario("same-event-synchronous-reentry", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "outer"]])]),
    scenario("inner-add-visible-to-both-cursors", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["add", "C"]])]),
    scenario("inner-delete-visible-to-outer-cursor", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["delete", "B"]])]),
    scenario("nested-reentry-depth-three", ["A", "B"], [rule("r0", "A", "outer", [["dispatch", "inner"]]), rule("r1", "A", "inner", [["dispatch", "deep"]])]),
    scenario("outer-resumes-after-inner-readd", ["A", "B", "C"], [rule("r0", "A", "outer", [["delete", "B"], ["dispatch", "inner"], ["add", "B"]])]),
    scenario("two-once-rules-for-readded-self", ["A", "B"], [rule("r0", "A", "outer", [["delete", "A"], ["add", "A"]]), rule("r1", "A", "outer", [["add", "C"]])]),
];
const atoms = [
    ["add", "A"], ["add", "B"], ["add", "C"],
    ["delete", "A"], ["delete", "B"], ["delete", "C"],
    ["dispatch", "inner"], ["dispatch", "outer"],
];
const sequences = [[], ...atoms.map(action => [action]),
    ...atoms.flatMap(first => atoms.map(second => [first, second]))];
const generated = [];
for (const initial of [["A"], ["A", "B"], ["A", "B", "C"]]) {
    for (const listener of ["A", "B"]) {
        for (const actions of sequences) {
            for (const mode of ["none", "inner-add", "inner-readd"]) {
                const rules = [rule("r0", listener, "outer", actions)];
                if (mode === "inner-add") rules.push(rule("r1", "A", "inner", [["add", "C"]]));
                if (mode === "inner-readd") rules.push(rule("r1", "B", "inner", [["delete", "A"], ["add", "A"]]));
                generated.push(scenario(`generated-${generated.length}`, initial, rules));
            }
        }
    }
}
const cases = [...named, ...generated];
const evidence = [];
for (const candidate of cases) {
    const model = runModel(candidate);
    const oracle = nativeDispatch(candidate);
    const observations = { trace: model.trace, listeners: model.listeners, used: model.used };
    const equal = JSON.stringify(observations) === JSON.stringify(oracle);
    evidence.push({ scenario: candidate, equal, transitions: model.transitions,
        model: observations, oracle });
}
const failures = evidence.filter(item => !item.equal);
const sourceNames = ["src/dispatch/dispatch.types.ts", "src/dispatch/dispatch.ts", "native-oracle.mjs", "verify-dispatch.mjs"];
const summary = {
    recordedAt: new Date().toISOString(),
    node: process.execPath,
    sourceFiles: sourceNames.map(path => ({path, sha256:createHash("sha256").update(readFileSync(resolve(root,path))).digest("hex")})),
    cases: cases.length,
    namedCases: named.length,
    generatedCases: generated.length,
    equalCases: evidence.filter(item => item.equal).length,
    failures: failures.length,
    maxTransitions: Math.max(...evidence.map(item => item.transitions)),
    everyIntermediateStateDeepFrozen: true,
    namedEvidence: evidence.slice(0,named.length),
    failingEvidence: failures,
};
writeFileSync(resolve(out,"correspondence.json"),JSON.stringify(summary,null,2)+"\n");
writeFileSync(resolve(out,"all-traces.json"),JSON.stringify(evidence)+"\n");
console.log(JSON.stringify({cases:summary.cases,equalCases:summary.equalCases,failures:summary.failures,maxTransitions:summary.maxTransitions}));
if(failures.length) process.exitCode=1;
