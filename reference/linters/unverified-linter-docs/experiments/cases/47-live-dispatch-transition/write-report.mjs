import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const resultDir = resolve(experiments, "results/47-live-dispatch-transition");
const readJson = path => JSON.parse(readFileSync(path, "utf8"));
const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const results = readJson(resolve(resultDir, "correspondence.json"));
const status = readJson(resolve(resultDir, "status.json"));
const corpus = readJson(resolve(experiments, "purity-corpus.json"));
const sourceRecord = corpus.records.find(record => record.id === "live-set-reentrancy");
const sourcePath = sourceRecord.anchors[0].path;
const retained = ["status.json", "correspondence.json", "all-traces.json",
    "check.stdout.txt", "check.stderr.txt", "lint.stdout.txt", "lint.stderr.txt",
    "build.stdout.txt", "build.stderr.txt", "runtime.stdout.txt", "runtime.stderr.txt"];
const report = {
    schemaVersion: 1,
    title: "Actual TypeScript live Set dispatch transition correspondence",
    recordedAt: new Date().toISOString(),
    status: "Bounded executable correspondence passed; current production lint rejected; research source-checker admission not tested",
    fixture: "cases/47-live-dispatch-transition",
    officialCommands: status.commands,
    runtimeIdentity: status.runtimeIdentity,
    observedResults: {
        checkExit: 0, buildExit: 0, lintExit: 1, lintFindings: 120, runtimeExit: 0,
        cases: results.cases, namedCases: results.namedCases,
        generatedCases: results.generatedCases, equalCases: results.equalCases,
        failures: results.failures, maxTransitions: results.maxTransitions,
        inputAndIntermediateStatesDeepFrozen: true,
    },
    model: {
        authoringLanguage: "Actual TypeScript compiled by the scoped official build command; the emitted JavaScript exports are imported by verify-dispatch.mjs",
        code: "src/dispatch/dispatch.ts",
        types: "src/dispatch/dispatch.types.ts",
        emittedCode: "dist/dispatch/dispatch.js",
        emittedSha256: digest(resolve(root, "dist/dispatch/dispatch.js")),
        state: "Immutable inductive lists of listener slots, explicit frames, used rule IDs and trace events. Each dispatch has its own natural-number cursor. Deletion marks a tombstone; adding an absent listener appends a fresh slot.",
        continuation: "A callback frame stores a closed rule ID, listener/event IDs and its remaining instruction list. A dispatch instruction pushes a nested dispatch frame above the already-advanced callback continuation. Nested completion resumes that continuation before the outer dispatch proceeds.",
        callbacks: "No executable callbacks are stored in the model. Closed IDs select finite add/delete/dispatch instruction lists. A rule ID is marked used before executing its instructions, bounding the scenarios.",
        aliasDiscipline: "No mutation operation occurs in the model implementation. The harness deep-freezes scenario inputs and each intermediate state; all tested executions complete without an attempted write to those frozen structures. This is bounded evidence, not a general source-level purity proof.",
    },
    nativeOracle: {
        path: "cases/47-live-dispatch-transition/native-oracle.mjs",
        implementation: "A separate JavaScript implementation uses a real Set of stable callback function objects, native for-of enumeration, native Set.add/Set.delete, and direct synchronous recursive dispatch. It does not import the model.",
        sharedInputs: "Both implementations execute the same declarative scenario scripts with the same once-per-rule convention; they do not implement arbitrary SWR listener bodies.",
        observation: "Exact ordered enter/leave/visit/add/delete trace, final active listener insertion order and used rule IDs. Internal transition counts are not compared to native implementation steps.",
    },
    coverage: {
        namedScenarios: results.namedEvidence.map(row => row.scenario.name),
        generated: "Three initial listener sequences times two scripted listener IDs times 73 instruction sequences (length zero to two over eight add/delete/dispatch choices) times three nested-dispatch script variants = 1,314 scenarios.",
        additionalBounds: "Closed listener IDs A/B/C, event IDs outer/inner/deep and rule IDs r0/r1/r2/r3. Scripts are finite and selected rules execute once. The harness has a 10,000-step guard; maximum observed model transitions is 21.",
    },
    sourceMotivation: {
        corpusFile: "purity-corpus.json",
        corpusRecord: sourceRecord.id,
        sourcePath,
        observedSourceSha256: digest(sourcePath),
        corpusSourceSha256: sourceRecord.anchors[0].fileSha256,
        matchesCorpusSourceHash: digest(sourcePath) === sourceRecord.anchors[0].fileSha256,
        anchorLines: [[29, 42], [72, 80]],
        observedMechanism: "transport.ts declares a module Set, synchronously enumerates it in publishProgress, adds a listener in progress and deletes it in the returned cleanup closure. The publisher commits run.latest and run.settled before enumerating listeners.",
        relation: "The experiment isolates native live Set enumeration and synchronous re-entry semantics. It does not execute the SWR module or prove that every scenario is reachable through current SWR consumers. Re-entry scenarios exercise the underlying dispatch mechanism's capability.",
    },
    limits: [
        "This is finite runtime differential evidence, not a universal equivalence or termination proof.",
        "The model does not implement SWR run-ID filtering, settled-state filtering, payload contents, request results, SSE/HTTP arbitration, EventSource creation or cleanup.",
        "Arbitrary listener bodies, listener exceptions, async callbacks, microtask ordering, generators and external effects are not modeled.",
        "Stable listener function identity is represented by three closed listener IDs; arbitrary reference identity and alias graphs are not covered.",
        "The once-per-rule convention bounds callback behavior; it is not a property imposed by native Set or current SWR source.",
        "The TypeScript types do not by themselves validate arbitrary JavaScript inputs or enforce the pure implementation grammar.",
        "Current production lint rejects this research representation, including readonly vocabulary, recursive tagged types, named parameters, missing named arrow aliases and complexity findings. The fixture is not current-linter compliant.",
        "The research pure-ts-checker has not admitted this representation; this experiment does not extend its supported source subset.",
    ],
    implications: [
        "A snapshot of listener values would lose the observed delete/re-add ordering and visits to listeners added during dispatch.",
        "Each dispatch needs an independent cursor over current shared listener state; nested mutation affects suspended outer traversal.",
        "Synchronous re-entry requires an explicit continuation/frame stack and a state transition committed before nested execution.",
        "Explicit code IDs and instruction lists can express this bounded mechanism without embedding arbitrary host callbacks in a Program value.",
    ],
    sourceFiles: results.sourceFiles,
    retainedEvidence: retained.map(name => ({
        path: `results/47-live-dispatch-transition/${name}`,
        sha256: digest(resolve(resultDir, name)),
    })),
};
writeFileSync(resolve(experiments, "reentrant-dispatch-report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({report: "reentrant-dispatch-report.json", matchesCorpusSourceHash: report.sourceMotivation.matchesCorpusSourceHash, cases: results.cases}));
