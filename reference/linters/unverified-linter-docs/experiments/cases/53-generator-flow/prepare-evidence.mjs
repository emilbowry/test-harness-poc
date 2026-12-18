import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const old = resolve(root, "../51-generator-invariants");
const out = resolve(root, "../../results/53-generator-flow");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
copyFileSync(resolve(old, "native-oracle.mjs"), resolve(root, "native-oracle.mjs"));
let verifier = readFileSync(resolve(old, "verify-generator.mjs"), "utf8")
    .replaceAll("../../results/51-generator-invariants", "../../results/53-generator-flow");
verifier = verifier.replace('const evidence = [];', `const saved51 = JSON.parse(readFileSync(resolve(root, "../../results/51-generator-invariants/all-traces.json"), "utf8"));
const evidence = [];`)
    .replace('    evidence.push({ scenario: candidate,', `    const previous51 = saved51.find(row => row.scenario.name === candidate.name).model;
    evidence.push({ previous51, old51Equal: JSON.stringify(model) === JSON.stringify(previous51), scenario: candidate,`)
    .replace('!item.equal || !item.oldEqual', '!item.equal || !item.oldEqual || !item.old51Equal')
    .replace('    oldModelEqualCases:', '    old51EqualCases: evidence.filter(item => item.old51Equal).length,\n    oldModelEqualCases:');
writeFileSync(resolve(root, "verify-generator.mjs"), verifier);
const oldVerifier = readFileSync(resolve(old, "verify-generator.mjs"), "utf8");
const scenarioPart = text => text.slice(text.indexOf("const next ="), text.indexOf("const evidence ="));
// The saved51 declaration is harness-only; the scenario block ends at its preceding declaration.
const actualScenario = verifier.slice(verifier.indexOf("const next ="), verifier.indexOf("const saved51 ="));
if (actualScenario !== scenarioPart(oldVerifier)) throw new Error("Scenario source changed");
writeFileSync(resolve(root, "harness-provenance.json"), JSON.stringify({
    source: "../51-generator-invariants/verify-generator.mjs",
    sourceSha256: hash(oldVerifier), scenarioSourceSha256: hash(actualScenario),
    oracleSha256: hash(readFileSync(resolve(root, "native-oracle.mjs"))),
    old51TracesSha256: hash(readFileSync(resolve(root, "../../results/51-generator-invariants/all-traces.json"))),
    adaptations: ["New fixture output directory", "Also compare frozen case51 observations", "No scenario or native oracle changes"],
}, null, 2) + "\n");
const types = readFileSync(resolve(root, "src/generator/generator.types.ts"), "utf8");
const originalVariants = JSON.parse(readFileSync(resolve(old, "variant-expectations.json"), "utf8"));
const variants = [];
for (const oldVariant of originalVariants) {
    const name = oldVariant.name;
    const dir = resolve(out, "compiler-fixtures", name);
    mkdirSync(resolve(dir, "src/generator"), { recursive: true });
    mkdirSync(resolve(dir, "src/probe"), { recursive: true });
    const from = resolve(root, "../../results/51-generator-invariants/compiler-fixtures", name);
    copyFileSync(resolve(from, "CONFIG.pkl"), resolve(dir, "CONFIG.pkl"));
    copyFileSync(resolve(from, "package.json"), resolve(dir, "package.json"));
    let probe = readFileSync(resolve(from, "src/probe/probe.ts"), "utf8");
    if (name !== "02-old-impossible-controls") {
        probe = probe.replace('import type { ', 'import type { TRequestId, TTraceList, ');
        probe = probe.replace(/: TState\b/g, ': TState<TRequestId, TTraceList>')
            .replace(/: (TYieldOutcome|TImmediateState|TSettled)\b/g, ': $1<TRequestId>');
        if (name === "01-positive-phases") probe = probe.replace('["terminal", ["q0", "fulfilled", "body-return", true]]', '["terminal-success", "q0", "body-return"]');
        if (name === "06-terminal-yield") probe = probe.replace('["terminal", ["q0", "fulfilled", "cleanup", false]]', '["terminal-success", "q0", "cleanup", false]');
        writeFileSync(resolve(dir, "src/generator/generator.types.ts"), types);
    } else copyFileSync(resolve(from, "src/generator/generator.types.ts"), resolve(dir, "src/generator/generator.types.ts"));
    writeFileSync(resolve(dir, "src/probe/probe.ts"), probe);
    variants.push(oldVariant);
}
const additions = [
    ["13-terminal-success-error", false, `const invalid: TActiveState<"q0", TTraceList> = ["active", ["terminal-success", "q0", "boom-a"], ["nil"], ["nil"]];`],
    ["14-terminal-failure-value", false, `const invalid: TActiveState<"q0", TTraceList> = ["active", ["terminal-failure", "q0", "stop-a"], ["nil"], ["nil"]];`],
    ["15-out-of-domain-state", false, `const invalid: TActiveState<"q0", TTraceList> = ["active", ["yield-first", "q1"], ["nil"], ["nil"]];`],
    ["16-out-of-domain-generic-implementation", false, `const invalid: TEnqueue = (...args) => ["active", ["yield-first", "q6"], ["nil"], ["nil"]];`],
    ["17-singleton-and-union-controls", true, `const single: TActiveState<"q0", TTraceList> = ["active", ["yield-first", "q0"], ["nil"], ["nil"]];
const union: TActiveState<"q0" | "q1", TTraceList> = ["active", ["yield-first", "q1"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
export { single, union };`],
    ["18-begin-wrong-phase", false, `const invalid: TBeginNext = (...args) => ["active", ["yield-second", args[0][0]], ["nil"], ["nil"]];`],
    ["19-resume-first-wrong-phase", false, `const invalid: TResumeFirst = (...args) => ["active", ["yield-first", args[0][0]], ["nil"], ["nil"]];`],
    ["20-resume-second-wrong-phase", false, `const invalid: TResumeSecond = (...args) => ["active", ["yield-first", args[0][0]], ["nil"], ["nil"]];`],
];
for (const [name, expectedPass, body] of additions) {
    const dir = resolve(out, "compiler-fixtures", name);
    for (const sub of ["src/generator", "src/probe"]) mkdirSync(resolve(dir, sub), { recursive:true });
    writeFileSync(resolve(dir, "CONFIG.pkl"), `amends "modulepath:/CONFIG.types.pkl"\nname = "probe-flow-${name}"\nversion = "1.0.0"\n\u0060project-type\u0060 = "node"\n`);
    copyFileSync(resolve(root, "package.json"), resolve(dir, "package.json"));
    writeFileSync(resolve(dir, "src/generator/generator.types.ts"), types);
    writeFileSync(resolve(dir, "src/probe/probe.ts"), `import type { TActiveState, TTraceList, TEnqueue, TBeginNext, TResumeFirst, TResumeSecond } from "../generator/generator.types.ts";\n${body}\n${expectedPass ? "" : "export { invalid };"}\n`);
    variants.push({ name, expectedPass });
}
const mutation = resolve(out, "compiler-fixtures/21-in-domain-reordering");
mkdirSync(resolve(mutation, "src/generator"), { recursive:true });
copyFileSync(resolve(root, "CONFIG.pkl"), resolve(mutation, "CONFIG.pkl"));
copyFileSync(resolve(root, "package.json"), resolve(mutation, "package.json"));
writeFileSync(resolve(mutation, "src/generator/generator.types.ts"), types);
const source = readFileSync(resolve(root, "src/generator/generator.ts"), "utf8");
const changed = source.replace('        append(args[0][2], args[1]);', '        ["cons", args[1], args[0][2]];');
if (changed === source) throw new Error("Mutation did not change target");
writeFileSync(resolve(mutation, "src/generator/generator.ts"), changed);
variants.push({ name: "21-in-domain-reordering", expectedPass:true, fullGates:true,
    hypothesis: "Prepending a new queued request swaps q1/q2 outcomes for three queued requests while preserving membership in the same admitted ID domain." });
writeFileSync(resolve(root, "variant-expectations.json"), JSON.stringify(variants, null, 2) + "\n");
console.log(JSON.stringify({ variants:variants.length, scenarioPreserved:true }));
