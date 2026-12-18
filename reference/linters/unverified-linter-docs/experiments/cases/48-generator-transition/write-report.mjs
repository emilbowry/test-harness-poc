import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/48-generator-transition");
const read = path => JSON.parse(readFileSync(path, "utf8"));
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const status = read(resolve(out, "status.json"));
const started = new Date().toISOString();
const finalRun = spawnSync(process.execPath, ["verify-generator.mjs"], { cwd: root, encoding: "utf8" });
for (const stream of ["stdout", "stderr"]) writeFileSync(resolve(out, `final-runtime.${stream}.txt`), finalRun[stream] ?? "");
status.commands.push({ command: process.execPath, args: ["verify-generator.mjs"], cwd: root, started, status: finalRun.status, signal: finalRun.signal, error: finalRun.error?.message ?? null, reason: "Final metadata clarifies that deep freezing covers inputs and externally returned states, not every internal recursive drain state" });
writeFileSync(resolve(out, "status.json"), JSON.stringify(status, null, 2) + "\n");
if (finalRun.status !== 0) throw new Error("Final correspondence failed");
const correspondence = read(resolve(out, "correspondence.json"));
const corpus = read(resolve(experiments, "purity-corpus.json"));
const record = corpus.records.find(value => value.id === "generator-control-exceptions");
const attempts = ["attempt-01-initial", "attempt-02-marker-only", "attempt-03-timing-only"];
const omitExtraMarker = observation => {
    const copy = structuredClone(observation);
    for (const batch of copy.batches) for (const key of ["afterCalls", "afterDrain"]) {
        batch[key] = batch[key].filter(event => !(event[0] === "yield" && event[1] === "cleanup"));
    }
    return copy;
};
const ablations = attempts.map(name => {
    const evidence = read(resolve(out, name, "all-traces.json"));
    const summary = read(resolve(out, name, "correspondence.json"));
    const diff = spawnSync("/usr/bin/diff", ["-ru", resolve(out, name, "src"), resolve(root, "src")], { encoding: "utf8" });
    const diffName = `${name}-to-final.diff`;
    writeFileSync(resolve(out, diffName), diff.stdout ?? "");
    return {
        path: `results/48-generator-transition/${name}`,
        matched: summary.equalCases, failures: summary.failures,
        remainingFailuresAfterIgnoringOnlyTheUnsharedMarker: evidence.filter(row => JSON.stringify(omitExtraMarker(row.model)) !== JSON.stringify(row.native)).length,
        sourceFiles: summary.sourceFiles,
        diffToFinal: `results/48-generator-transition/${diffName}`,
    };
});
const evidenceNames = ["status.json", "correspondence.json", "all-traces.json",
    "check.stdout.txt", "check.stderr.txt", "lint.stdout.txt", "lint.stderr.txt",
    "build.stdout.txt", "build.stderr.txt", "runtime.stdout.txt", "runtime.stderr.txt",
    "final-runtime.stdout.txt", "final-runtime.stderr.txt"];
const lintText = readFileSync(resolve(out, "lint.stdout.txt"), "utf8") + readFileSync(resolve(out, "lint.stderr.txt"), "utf8");
const report = {
    schemaVersion: 1,
    title: "Actual TypeScript async-generator transition correspondence",
    recordedAt: new Date().toISOString(),
    fixture: "cases/48-generator-transition",
    status: "Bounded executable correspondence passed; production lint rejected; research source-checker admission not tested",
    results: {
        checkExit: status.commands.find(row => row.command === "check").status,
        buildExit: status.commands.find(row => row.command === "build").status,
        lintExit: status.commands.find(row => row.command === "lint").status,
        lintFindings: Number(lintText.match(/(\d+) finding\(s\)/)?.[1]),
        runtimeExit: finalRun.status,
        cases: correspondence.cases, namedCases: correspondence.namedCases,
        generatedCases: correspondence.generatedCases,
        equalCases: correspondence.equalCases, failures: correspondence.failures,
    },
    runtimeIdentity: status.runtimeIdentity,
    model: {
        implementation: "Actual TypeScript in src/generator/generator.ts, compiled by official build and imported from dist/generator/generator.js",
        representation: "Immutable tagged frames encode one fixed generator program: start, first yield, second yield, finalizer with pending return/throw, and done. State also carries a FIFO request list, pending outcome or explicit await-finally stage, and persistent body trace. No native generator, Promise or executable callback is stored in model state.",
        boundaries: "enqueue models the synchronous part of a request call. drain models completing all requests in a finite batch with primitive values. The explicit await-finally stage prevents return from entering the finalizer during enqueue.",
        checkedInputs: "Closed primitive value/error vocabulary; request IDs q0-q6; states constructed from create/enqueue/drain. Harness deep-freezes inputs and externally returned states. Internal recursive drain states are not individually frozen.",
    },
    nativeOracle: {
        path: "cases/48-generator-transition/native-oracle.mjs",
        implementation: "Separate native async function* with two yields, an explicit return, and a finally block that yields cleanup. Uses native next/return/throw requests and Promise.all to drain each request batch. It does not import the model.",
        observations: correspondence.observations,
        requestOrder: "Outcome entries are compared in request-ID order. Promise reaction callback ordering and arbitrary intervening microtasks are not compared.",
    },
    supportedWitnesses: correspondence.namedEvidence.map(row => row.scenario.name),
    generatedWitnesses: "Every length-three sequence over next/return/throw, once as a single queued batch and once as three separately drained requests: 27 times 2 = 54 scenarios.",
    measuredFindings: [
        "Generator creation produces no body trace; first next executes to the first yield.",
        "A return request at an ordinary suspended yield enters the finalizer only after the synchronous call boundary, while a throw request enters it synchronously in this primitive-value fixture.",
        "Normal body return also places finally entry after the synchronous body-end trace; explicit await-finally state is necessary for the measured observation boundary.",
        "A yielding finalizer can make return or throw fulfill with cleanup and done=false. A later next resumes the finalizer and completes or rejects with the previously pending completion.",
        "Return or throw into the suspended finalizer replaces the pending completion and omits the finalizer-exit trace.",
        "Queued requests consume successive suspension points in order; queued next requests do not start the body during generator creation.",
    ],
    isolatedCorrections: {
        originalFailure: "Initial candidate had an extra cleanup-yield trace marker absent from the native instrumentation and entered finalizers too early for return paths.",
        method: "Preserved each candidate source, official outputs and traces. Tested marker-only and timing-only changes separately, then combined the two necessary corrections. Native oracle remained unchanged.",
        attempts: ablations,
        final: { matched: correspondence.equalCases, failures: correspondence.failures },
        interpretation: "Marker-only leaves 11 timing failures. Timing-only leaves 31 extra-marker failures and zero other differences after removing only that marker. The final combined candidate matches all 72 cases. The comparison contract was retained; the unshared model marker was removed.",
    },
    sourceMotivation: {
        corpusFile: "purity-corpus.json", corpusRecord: record.id,
        anchors: record.anchors.map(anchor => ({ path: anchor.path, startLine: anchor.startLine, endLine: anchor.endLine, corpusSourceSha256: anchor.fileSha256, observedSourceSha256: hash(anchor.path), matches: hash(anchor.path) === anchor.fileSha256 })),
        observedMechanism: record.observedLocalBehavior,
        relation: "The witness represents the demand/completion/finalizer control mechanism. It does not execute SWR export.ts or preserve its complete ZIP, filesystem, stream, mutation or cleanup behavior.",
    },
    limits: [
        "Finite runtime correspondence is not a universal equivalence, termination or purity proof.",
        "No yield-star delegation, nested generators, for-await iterator closing, arbitrary await expressions, thenables, rejected awaited values or resource cleanup is modeled.",
        "No complete ECMAScript microtask scheduler or Promise-resolution ordering is modeled. Only immediate-call and fully-drained finite-batch observations are compared.",
        "The SWR finalizer awaits handle.close; this witness finalizer yields a primitive cleanup value. It does not prove SWR cleanup semantics or cleanup-failure replacement.",
        "The state product can describe combinations unreachable from create/enqueue/drain; no global representation-invariant proof or arbitrary-input acceptance claim is made.",
        "Current production lint rejects this research source, including readonly vocabulary, recursive tagged types, named parameters, aliases and complexity. This is not a compliant implementation.",
        "The research pure-ts-checker has not admitted this representation; its supported source subset is unchanged.",
    ],
    sourceFiles: correspondence.sourceFiles,
    retainedEvidence: evidenceNames.map(name => ({ path: `results/48-generator-transition/${name}`, sha256: hash(resolve(out, name)) })),
};
writeFileSync(resolve(experiments, "generator-transition-report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: "generator-transition-report.json", results: report.results, anchorsMatch: report.sourceMotivation.anchors.every(anchor => anchor.matches) }));
