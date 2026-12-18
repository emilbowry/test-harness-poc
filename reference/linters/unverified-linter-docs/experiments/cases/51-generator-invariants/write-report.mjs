import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const relativeFixture = "cases/51-generator-invariants";
const relativeResults = "results/51-generator-invariants";
const out = resolve(experiments, relativeResults);
const read = path => JSON.parse(readFileSync(path, "utf8"));
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const status = read(resolve(out, "status.json"));
const correspondence = read(resolve(out, "correspondence.json"));
const admission = read(resolve(out, "source-admission.json"));
const admissionStatus = read(resolve(out, "admission-status.json"));
const variants = read(resolve(out, "variant-results.json"));
const harness = read(resolve(root, "harness-provenance.json"));
const calls = read(resolve(out, "admission-calls.json"));
for (const recorded of status.sourceFiles) {
    if (hash(resolve(root, recorded.path)) !== recorded.sha256) throw new Error("Source changed after official checks");
}
for (const recorded of admission.sourceAndEmittedFiles) {
    if (hash(resolve(root, recorded.path)) !== recorded.sha256) throw new Error("Source or emitted bytes changed after admitted parity");
}
if (hash(admission.checker.path) !== admission.checker.sha256After) throw new Error("Checker changed after parity");
const lintText = readFileSync(resolve(out, "lint.stdout.txt"), "utf8");
const categories = {};
for (const line of lintText.split("\n")) {
    const match = line.match(/^src\/[^:]+:\d+ (.+)$/);
    if (match) categories[match[1]] = (categories[match[1]] ?? 0) + 1;
}
const callCounts = {};
for (const call of calls) callCounts[call.name] = (callCounts[call.name] ?? 0) + 1;
const files = ["src/generator/generator.types.ts", "src/generator/generator.ts",
    "dist/generator/generator.js", "dist/generator/generator.types.js",
    "transition-table.json", "native-oracle.mjs", "verify-generator.mjs",
    "verify-admission.mjs", "harness-provenance.json", "variant-expectations.json",
    "prepare-harness.mjs", "run-evidence.mjs", "run-admission.mjs", "write-report.mjs"];
const evidence = ["status.json", "correspondence.json", "all-traces.json",
    "variant-results.json", "source-admission.json", "admission-calls.json",
    "admission-status.json", "check.stdout.txt", "check.stderr.txt",
    "build.stdout.txt", "build.stderr.txt", "lint.stdout.txt", "lint.stderr.txt",
    "runtime.stdout.txt", "runtime.stderr.txt", "admission.stdout.txt", "admission.stderr.txt"];
const report = {
    schemaVersion: 1,
    title: "Generator phase invariants checked against actual TypeScript execution",
    recordedAt: new Date().toISOString(),
    fixture: relativeFixture,
    status: "Official typing/build, bounded native correspondence, compiler exclusions and research source admission pass; production lint rejects",
    results: {
        officialCheckExit: status.commands.find(row => row.command === "check").status,
        officialBuildExit: status.commands.find(row => row.command === "build").status,
        officialLintExit: status.commands.find(row => row.command === "lint").status,
        productionLintFindings: Number(lintText.match(/(\d+) finding\(s\)/)?.[1]),
        nativeCases: correspondence.cases, nativeMatches: correspondence.equalCases,
        oldModelMatches: correspondence.oldModelEqualCases,
        compilerFixtures: variants.variants.length,
        compilerPositiveControls: variants.variants.filter(row => row.expectedPass).length,
        compilerRejectionControls: variants.variants.filter(row => !row.expectedPass).length,
        compilerExpectationsMatched: variants.allMatched,
        researchSourceAccepted: admission.admission.accepted,
        ownedFunctionsChecked: admission.admission.functions.length,
        publicStageCalls: admission.calls,
        interpretedEmittedMatches: admission.equalCalls,
        admittedNativeMatches: admission.nativeEqualScenarios,
        admittedOldModelMatches: admission.oldModelEqualScenarios,
        admissionProcessExit: admissionStatus.status,
    },
    representation: {
        state: "TState is a sum of idle(phase,trace) and active(phase,queue,trace). Each phase is itself a closed tuple sum with only its legal payloads. There is no independent frame-times-pending product.",
        completion: "Only finally phases carry TCompletion. await-finally carries a return value, never an arbitrary return/throw completion. Terminal outcomes require fulfilled(...,true) or rejected(error); yield outcomes have phase-specific values and false.",
        queue: "Idle state has no queue field. Every idle-request producer returns TImmediateState with TNil queue. enqueueActive owns FIFO append. settle has no queue argument or result. drainActive owns its original queue; drainCons consumes its input cons tail.",
        settled: "TSettled is a sum pairing idle-first with first/false, idle-second with second/false, idle-finally with cleanup/false, or idle-done with a terminal outcome. The compiler rejects a first/second mismatch.",
        immutability: "Source uses ordinary mutable tuple syntax. Immutability here is supplied by the admitted no-mutation source grammar and fresh frozen JSON ingress, not by a readonly TypeScript declaration.",
        transitionTable: `${relativeFixture}/transition-table.json`,
    },
    sourceAdmission: {
        checker: admission.checker,
        compilerVersion: admission.admission.compilerVersion,
        compilerPath: admission.admission.compilerPath,
        sourceHashes: admission.admission.sourceHashes,
        recursiveCertificates: admission.admission.functions.filter(fn => fn.recursiveEdges.length).map(fn => ({
            name: fn.name, decreasingSlot: fn.decreasingSlot, recursiveEdges: fn.recursiveEdges,
        })),
        resourcePolicy: admission.admission.resourcePolicy,
        builtImports: admission.builtImports,
        executionOrder: "inspectAdtProject accepts source, then verifyBuiltImports checks build correspondence, then the harness dynamically imports emitted JavaScript. No emitted module is imported before those gates.",
        inputDiscipline: admission.actualInputDiscipline,
        callCounts,
        maximumInterpreterStepsObserved: admission.maxInterpreterSteps,
        evidence: `${relativeResults}/source-admission.json`,
        allCallInputsOutputsAndBranches: `${relativeResults}/admission-calls.json`,
    },
    behavioralComparison: {
        original: "Frozen case48 remains unchanged. The original native oracle was copied byte-for-byte, and the entire 72-scenario construction block is unchanged.",
        harnessProvenance: harness,
        observation: correspondence.observations,
        adapter: "New state trace is read through the typed trace stage; initial constant is exposed to the harness through a create adapter. Original case48 runs separately for old/new parity.",
        scope: "The same single primitive-valued generator, finite request batches and immediate-call/fully-drained observations as case48. No semantic expansion was introduced.",
    },
    compilerEvidence: {
        procedure: "Each fixture is a separate scoped CONFIG.pkl project checked by the ordinary official check command. No expected-error directives, suppressions or casts are used.",
        controls: "The positive current control constructs each state phase. A separate frozen-case48 type control accepts four old impossible combinations, including idle with queued requests, done plus awaiting-finally, first plus terminal completion and a body-return value with done=false.",
        fixtures: variants.variants.map(row => ({
            name: row.name, expectedPass: row.expectedPass, exit: row.status,
            matched: row.matched, command: row.command, cwd: row.cwd,
            files: ["CONFIG.pkl", "src/generator/generator.types.ts", "src/probe/probe.ts"].map(path => ({
                path: `${relativeResults}/compiler-fixtures/${row.name}/${path}`,
                sha256: hash(resolve(out, "compiler-fixtures", row.name, path)),
            })),
            stdout: `${relativeResults}/variant-${row.name}.stdout.txt`,
            stderr: `${relativeResults}/variant-${row.name}.stderr.txt`,
        })),
    },
    productionGrammar: {
        categories,
        observedStructuralConformance: "Named arrows, one bare rest parameter, explicit named binding types, const locals and one return/ternary per stage. The final lint output contains no complexity, parameter-shape, mutation or recursive-descent finding.",
        remainingDisagreements: [
            "Twenty-three concrete stage aliases trigger the unquantified-flow rule. No dummy generic domains, echoed carriers or casts were added to silence it.",
            "Four settlement constructions trigger constant-at-wide-scalar-position findings, including after TSettled was narrowed to a phase/outcome sum that TypeScript checks. Their exact locations are retained in lint.stdout.txt.",
        ],
        fixtureIsolation: "Compiler rejection fixtures are retained under results, outside the implementation root scanned by production lint. The preliminary mixed scan is retained as pre-isolation-lint.stdout.txt and is not the final lint result.",
    },
    limits: [
        "The types exclude the specified phase/pending/queue/result contradictions, not every globally unreachable state. Trace history and request-ID uniqueness remain unconstrained.",
        "The research checker is an additional bounded purity/data/structural-recursion gate, not production dialect admission and not a mechanically proved compiler theorem.",
        "The 742 stage comparisons and 72 native scenarios are finite execution evidence, not universal equivalence.",
        "The data ingress and interpreter have explicit resource bounds. RESOURCE_LIMIT is distinct from DATA_DOMAIN; the executable API is not closed under every mathematically valid state transition.",
        "No yield-star delegation, arbitrary awaits/thenables, general microtask scheduler, SWR filesystem cleanup or foreign-library proof is included.",
    ],
    runtimeIdentity: status.runtimeIdentity,
    retainedImplementationFiles: files.map(path => ({ path: `${relativeFixture}/${path}`, sha256: hash(resolve(root, path)) })),
    retainedEvidence: evidence.map(path => ({ path: `${relativeResults}/${path}`, sha256: hash(resolve(out, path)) })),
};
writeFileSync(resolve(experiments, "generator-invariants-report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: "generator-invariants-report.json", results: report.results }));
