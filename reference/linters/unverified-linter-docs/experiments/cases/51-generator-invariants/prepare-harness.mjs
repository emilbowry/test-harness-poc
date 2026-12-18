import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const old = resolve(root, "../48-generator-transition");
const hash = value => createHash("sha256").update(value).digest("hex");
copyFileSync(resolve(old, "native-oracle.mjs"), resolve(root, "native-oracle.mjs"));
const original = readFileSync(resolve(old, "verify-generator.mjs"), "utf8");
const start = original.indexOf("const modelScenario =");
const end = original.indexOf("\nconst next =", start);
const previousModel = original.slice(start, end)
    .replace("const modelScenario =", "const previousModelScenario =")
    .replaceAll("create()", "oldCreate()")
    .replaceAll("enqueue(", "oldEnqueue(")
    .replaceAll("drain(", "oldDrain(");
let verifier = original
    .replace('import { create, enqueue, drain } from "./dist/generator/generator.js";',
        'import { initial, enqueue, drain, trace } from "./dist/generator/generator.js";\nimport { create as oldCreate, enqueue as oldEnqueue, drain as oldDrain } from "../48-generator-transition/dist/generator/generator.js";\nconst create = () => initial;')
    .replace("../../results/48-generator-transition", "../../results/51-generator-invariants")
    .replaceAll("items(state[3])", "items(trace(state))")
    .replace("\nconst next =", `${previousModel}\nconst next =`)
    .replace('    evidence.push({ scenario: candidate, equal: JSON.stringify(model) === JSON.stringify(native), model, native });',
        '    const previous = previousModelScenario(candidate);\n    evidence.push({ scenario: candidate, equal: JSON.stringify(model) === JSON.stringify(native), oldEqual: JSON.stringify(model) === JSON.stringify(previous), model, native, previous });')
    .replace('evidence.filter(item => !item.equal)', 'evidence.filter(item => !item.equal || !item.oldEqual)')
    .replace('    observations:', '    oldModelEqualCases: evidence.filter(item => item.oldEqual).length,\n    observations:')
    .replace('"dist/generator/generator.js", "native-oracle.mjs", "verify-generator.mjs"',
        '"dist/generator/generator.js", "native-oracle.mjs", "verify-generator.mjs", "../48-generator-transition/dist/generator/generator.js"');
const scenarioStart = original.indexOf("const next =");
const scenarioEnd = original.indexOf("const evidence =", scenarioStart);
const oldScenarioSource = original.slice(scenarioStart, scenarioEnd);
const newScenarioStart = verifier.indexOf("const next =");
const newScenarioEnd = verifier.indexOf("const evidence =", newScenarioStart);
if (verifier.slice(newScenarioStart, newScenarioEnd) !== oldScenarioSource) throw new Error("Scenario corpus changed");
writeFileSync(resolve(root, "verify-generator.mjs"), verifier);
writeFileSync(resolve(root, "harness-provenance.json"), JSON.stringify({
    originalVerifier: "../48-generator-transition/verify-generator.mjs",
    originalVerifierSha256: hash(original),
    originalScenarioSourceSha256: hash(oldScenarioSource),
    newScenarioSourceSha256: hash(verifier.slice(newScenarioStart, newScenarioEnd)),
    nativeOracleSha256: hash(readFileSync(resolve(root, "native-oracle.mjs"))),
    adaptations: ["Import new representation", "Use initial constant through harness create adapter", "Read trace through typed trace projection", "Also execute frozen case48 model for old/new correspondence", "Change output directory and provenance metadata"],
}, null, 2) + "\n");

const types = readFileSync(resolve(root, "src/generator/generator.types.ts"), "utf8");
const oldTypes = readFileSync(resolve(old, "src/generator/generator.types.ts"), "utf8");
const variants = [
    ["01-positive-phases", true, `import type { TState, TImmediateState } from "../generator/generator.types.ts";
const start: TState = ["idle", ["start"], ["nil"]];
const first: TState = ["idle", ["first"], ["nil"]];
const second: TState = ["idle", ["second"], ["nil"]];
const finalizer: TState = ["idle", ["finally", ["throw", "boom-a"]], ["nil"]];
const done: TState = ["idle", ["done"], ["nil"]];
const yieldedFirst: TState = ["active", ["yield-first", "q0"], ["nil"], ["nil"]];
const yieldedSecond: TState = ["active", ["yield-second", "q0"], ["nil"], ["nil"]];
const yieldedFinally: TState = ["active", ["yield-finally", "q0", ["return", "stop-a"]], ["nil"], ["nil"]];
const terminal: TState = ["active", ["terminal", ["q0", "fulfilled", "body-return", true]], ["nil"], ["nil"]];
const awaiting: TState = ["active", ["await-finally", "q0", "stop-a"], ["nil"], ["nil"]];
const immediate: TImmediateState = ["active", ["yield-first", "q0"], ["nil"], ["nil"]];
export { start, first, second, finalizer, done, yieldedFirst, yieldedSecond, yieldedFinally, terminal, awaiting, immediate };
`],
    ["02-old-impossible-controls", true, `import type { TState, TOutcome } from "../generator/generator.types.ts";
const idleQueue: TState = [["first"], ["idle"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
const doneAwait: TState = [["done"], ["await-finally", ["q0", "return", "stop-a"], ["return", "stop-a"]], ["nil"], ["nil"]];
const firstTerminal: TState = [["first"], ["pending", ["q0", "fulfilled", "body-return", true]], ["nil"], ["nil"]];
const falseTerminal: TOutcome = ["q0", "fulfilled", "body-return", false];
export { idleQueue, doneAwait, firstTerminal, falseTerminal };
`],
    ["03-idle-queue", false, 'const invalid: TState = ["idle", ["first"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];'],
    ["04-done-await", false, 'const invalid: TState = ["idle", ["done"], ["await-finally", "q0", "stop-a"], ["nil"]];'],
    ["05-first-terminal", false, 'const invalid: TState = ["active", ["yield-first", ["q0", "fulfilled", "body-return", true]], ["nil"], ["nil"]];'],
    ["06-terminal-yield", false, 'const invalid: TState = ["active", ["terminal", ["q0", "fulfilled", "cleanup", false]], ["nil"], ["nil"]];'],
    ["07-finally-missing-completion", false, 'const invalid: TState = ["idle", ["finally"], ["nil"]];'],
    ["08-finally-wrong-kind", false, 'const invalid: TState = ["active", ["yield-finally", "q0", ["next", "next-a"]], ["nil"], ["nil"]];'],
    ["09-await-throw", false, 'const invalid: TState = ["active", ["await-finally", "q0", ["throw", "boom-a"]], ["nil"], ["nil"]];'],
    ["10-yield-outcome-return-value", false, 'const invalid: TYieldOutcome = ["q0", "fulfilled", "body-return", false];'],
    ["11-immediate-nonempty-queue", false, 'const invalid: TImmediateState = ["active", ["yield-first", "q0"], ["cons", ["q1", "next", "undefined"], ["nil"]], ["nil"]];'],
    ["12-settled-phase-outcome-mismatch", false, 'const invalid: TSettled = [["idle", ["first"], ["nil"]], ["q0", "fulfilled", "second", false]];'],
];
for (const [name, expectedPass, source] of variants) {
    const dir = resolve(root, "../../results/51-generator-invariants/compiler-fixtures", name);
    for (const subdir of ["src/generator", "src/probe"]) mkdirSync(resolve(dir, subdir), { recursive: true });
    writeFileSync(resolve(dir, "CONFIG.pkl"), `amends "modulepath:/CONFIG.types.pkl"\nname = "probe-generator-${name}"\nversion = "1.0.0"\n\u0060project-type\u0060 = "node"\n`);
    writeFileSync(resolve(dir, "package.json"), '{"private":true,"type":"module"}\n');
    writeFileSync(resolve(dir, "src/generator/generator.types.ts"), name === "02-old-impossible-controls" ? oldTypes : types);
    writeFileSync(resolve(dir, "src/probe/probe.ts"), expectedPass ? source : `import type { TState, TYieldOutcome, TImmediateState, TSettled } from "../generator/generator.types.ts";\n${source}\nexport { invalid };\n`);
}
writeFileSync(resolve(root, "variant-expectations.json"), JSON.stringify(variants.map(([name, expectedPass]) => ({ name, expectedPass })), null, 2) + "\n");
console.log(JSON.stringify({ variants: variants.length, scenarioSourcePreserved: true }));
