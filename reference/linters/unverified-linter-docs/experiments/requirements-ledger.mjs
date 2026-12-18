import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// This ledger records the scope of evidence. It is not a semantic verifier.
// Requirements are copied exactly from their canonical document, not rewritten.
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const root = new URL("../", import.meta.url);
const sourcePath = "PURE-EFFECTS.md";
const document = readFileSync(new URL(sourcePath, root), "utf8");
const section = document.match(/<requirements id="pure-requirements">([\s\S]*?)<\/requirements>/)?.[1];
assert.ok(section, "Canonical requirement section is missing");
const requirements = [...section.matchAll(/^- (\d+)\. (.+)$/gm)]
    .map(match => ({ number: Number(match[1]), text: match[2] }));
assert.deepEqual(requirements.map(item => item.number), Array.from({ length: 15 }, (_, index) => index + 1));

const evidenceDefinitions = {
    attacks: ["experiments/purity-attacks.md", "Six source attacks; only cases 40 and 44 pass current full lint. The other four are rejected controls."],
    scalar: ["experiments/pure-ts-checker-results.json", "Owned-source purity, closed import/build correspondence and scalar data extraction for the stated source fragment."],
    adt: ["experiments/pure-adt-checker-results.json", "Structured data, exact JSON ingress and fixed-slot strict-subterm recursion; not independent TypeScript typing verification."],
    core: ["experiments/pure-programs-results.json", "Concrete data interpreter, permission and state-threading checks for its fixed operation vocabulary."],
    operations: ["experiments/operation-family-results.json", "Indexed operation/continuation correlation and variance controls; full current lint crashes are retained separately."],
    lowering: ["experiments/pure-state-lowering-results.json", "One source-derived private write/read elimination and compiled result/state correspondence over the declared finite domain."],
    protocol: ["experiments/protocol-refinement.json", "An independent finite acyclic required-behaviour contract, including explicit conditional progress assumptions."],
    generator: ["experiments/generator-flow-report.json", "Full-lint-admitted generator transition source, bounded native correspondence and the accepted queue-reordering counterexample."],
    specialization: ["experiments/pure-adt-parametric-results.json", "Explicit closed generic instantiations; not universally quantified parametricity or exact per-input member identity."],
    ownership: ["experiments/archive-ack.json", "Actual-source archive acknowledgement protocol; old immutable states remain replayable and callbacks can escape the original producer."],
    composition: ["experiments/generator-composition-report.json", "Pure composition with one child at settled sequential boundaries, distinguishing delegation and iterator close."],
    dispatch: ["experiments/dispatch-source-report.json", "Source-admitted live dispatch and synchronous reentry within its retained native scenarios; see report for exclusions and production lint status."],
    scheduling: ["experiments/promise-scheduling-report.json", "Source-connected bounded Promise scheduling; unresolved internal completion-handler semantics remain outside the scheduler witness."],
    fifo: ["experiments/fifo-source-results.json", "Source-bound FIFO insertion obligations; no implication of whole-generator draining, scheduling or arbitrary source equivalence."],
    number: ["experiments/pure-adt-number-results.json", "Versioned pure-source gate for primitive Number operations and lossless tagged ingress; finite source/emitted comparisons, not universal arithmetic correctness or numeric domain refinement."],
    migration: ["experiments/pure-state-source-results.json", "Symbol-bound interpreter for a synchronous imperative source fragment, with explicit heap identities and resumable requests. Migration correspondence only; not permission to author impure application code."],
    progress: ["experiments/progress-state-report.json", "Selected SWR progress arithmetic, shared state and reporting translated to pure source and composed with bounded Promise scheduling. Declared receiver/result projections and downstream listener limits remain explicit."],
    typing: ["experiments/source-typing-obligations-report.json", "Eight officially checked and built source controls expose mutable-alias, product-correlation, numeric-flow and contextual-void obligations. Only two pass full lint; native results and migration host diagnostics remain distinct."],
    sourceFacts: ["experiments/source-lowering-analysis-results.json", "Exact source/IR joins, structured types, generic binder identities and lexical capture/call metadata for the retained source programs. Prerequisite extraction only; no storage/value-flow preservation certificate or pure emitter."],
    writeTrace: ["experiments/production-write-rule-trace.json", "Exact current/frozen production-rule evidence explains the full-lint-accepted tuple alias write. Lexical absence scans are not semantic proofs of mutation coverage."],
    flowControls: ["experiments/flow-preservation-controls-report.json", "Eight compiled controls retain public aliasing, nested reference copies, product repair, capture identity, evaluation order, reentry and an actual generic dependency-refinement counterexample. Thirteen native scenarios; only two projects pass full lint."],
    sourceFlow: ["experiments/source-flow-preservation/results.json", "Source-bound local derivations cover closed tuple/scalar inputs and compatible aliases for supplied-view preservation. The verifier shares a trusted transfer kernel; arbitrary caller refinements, generic relations and external/captured lifecycles remain unknown."],
    regionLowering: ["experiments/pure-region-lowering-results.json", "Mechanical private-region lowering of three actual SWR arithmetic helpers, with verified flow premises, source-joined erased writes, official gates and native/source/generated comparisons. Bounded compiler evidence, not a general correctness theorem or canonical minimum implementation."],
    corpus: ["experiments/purity-corpus.json", "Named mechanisms and exact source spans, including mechanisms still lacking an admitted translation."],
    inventory: ["experiments/purity-function-inventory.json", "All 497 function bodies in 76 corpus files enumerated syntactically; enumeration supplies no semantic purity or migration coverage percentage."],
};

const evidence = Object.fromEntries(Object.entries(evidenceDefinitions).map(([id, [path, scope]]) => {
    const bytes = readFileSync(new URL(path, root));
    if (path.endsWith(".json")) JSON.parse(bytes.toString("utf8"));
    return [id, { path, sha256: hash(bytes), scope }];
}));

// These assessments are explicit research judgments. Hash validation establishes
// identity of their evidence, not truth or completeness of the judgments.
const assessments = [
    ["partial", ["scalar", "adt", "attacks", "generator", "dispatch", "scheduling", "number", "progress"],
        "Pure execution is checked for the admitted source fragment and retained mechanisms.",
        ["Production admission still accepts the two retained impurity attacks.", "A unified application grammar and sealed driver with a general correspondence argument are not established."]],
    ["partial", ["scalar", "adt", "specialization", "dispatch", "scheduling", "number", "migration", "progress", "typing", "sourceFacts", "sourceFlow", "regionLowering"],
        "Owned helpers and branches are checked under the same restrictions; descriptions exclude arbitrary callables. Bounded source-flow checking and private-region lowering now cover three actual arithmetic helpers, with unresolved captures and capabilities kept separate.",
        ["The migration interpreter extracts code identities and captured heap references for its fragment; general compilation of source closures to admitted pure implementations is absent.", "The newly modelled callback sets are selected source mechanisms, not coverage of every corpus callback."]],
    ["partial", ["core", "protocol", "fifo"],
        "Independent permissions and one required protocol constrain chosen descriptions; relational insertion obligations address a distinct behavioural property.",
        ["General resource provenance, capability confinement and failure/concurrency protocols remain unproved.", "Permission and FIFO insertion do not establish necessity of every requested effect."]],
    ["partial", ["operations", "core", "specialization", "typing", "sourceFacts", "flowControls", "sourceFlow"],
        "The experiments expose and check specific operation, response and generic-domain correlations. Source metadata retains generic binder identities and distinguishes contextual void from the actual owned implementation's return type.",
        ["A general source-certified continuation registry and argument-indexed response family remain unimplemented.", "The operation-family encoding still has recorded current-linter crashes; the specialized certificates are not a universal parametricity theorem."]],
    ["partial", ["ownership", "generator", "dispatch", "scheduling", "migration", "progress", "typing", "sourceFacts", "flowControls", "writeTrace", "sourceFlow", "regionLowering"],
        "Explicit owner state, suspended phases and selected task states avoid stale snapshots in the measured paths. The bounded flow checker distinguishes compatible input aliases, fresh acyclic activations and whole-product control states; the lowerer erases only verified private writes.",
        ["Arbitrary escaping aliases, persistent captures and generic storage families lack a common checked representation; supplied entry views do not cover unseen caller refinements.", "Replayable immutable states do not provide globally authoritative ownership."]],
    ["partial", ["ownership", "generator", "composition", "scheduling", "migration", "progress"],
        "Selected failure and cancellation paths retain state and completion reasons with measured cleanup precedence, including progress writes before clock or listener failure.",
        ["General imperative lowering and acquire/use/release with failing or suspending cleanup are incomplete.", "Transaction/rollback semantics and interactions between mechanisms are not jointly established."]],
    ["partial", ["generator", "scheduling", "progress"],
        "Selected inert, synchronous, queued and suspended observations are compared with native execution; the subsequent progress experiment implements the earlier scheduler's selected internal arithmetic/reporting boundary.",
        ["A complete native job, await, adoption, host-callback and rejection-observation model remains open.", "Downstream owned web and collection listener bodies, delivered FTP progress callbacks and a generally correlated Promise payload store remain unresolved; the single count register is a closed-pipeline lowering only."]],
    ["partial", ["generator", "composition"],
        "One queued generator and a composed child support demand, delegation, early close and suspended finalization in their declared observations.",
        ["Queued outer composition, arbitrary recursively nested children and general awaited resource finalizers remain unsupported.", "Missing iterator methods, thenables and a common scheduler are outside the composition evidence."]],
    ["partial", ["dispatch", "migration", "progress"],
        "The retained dispatch scenarios exercise synchronous reentry and live collection iteration; progress scenarios additionally compare reentrant clock/listener updates and throws against current shared state.",
        ["Arbitrary listener bodies, thrown callbacks, asynchronous interleavings and SWR transport arbitration are not thereby established."]],
    ["partial", ["generator", "lowering", "dispatch", "scheduling", "attacks", "number", "progress", "typing", "flowControls", "writeTrace", "regionLowering"],
        "Some ordinary pure implementations pass full current lint as well as the research source gate; the gates remain distinct for every model.",
        ["Several research-admitted representations still fail production lint.", "Existing effect-shaped exemptions and the complete application grammar have not been integrated with the new purity policy."]],
    ["partial", ["lowering", "fifo", "scheduling", "progress", "sourceFlow", "regionLowering"],
        "Source-derived private-state elimination now includes three actual arithmetic helpers and their source-joined writes. Ordinary pure output retains source arithmetic order; source relations and scheduling controls constrain further rewrites.",
        ["General handler elimination and extraction of canonical minimum ordinary source remain unimplemented.", "Convergence, completeness and minimum complexity under a declared cost/observation model are not proved."]],
    ["maintained-process", ["adt", "scalar", "operations", "fifo", "number", "migration", "typing", "sourceFacts", "flowControls", "sourceFlow", "regionLowering"],
        "Measured results distinguish unsupported/resource-limited analysis, ordinary rejection, crashes, concrete refutation and metadata-only obligations. Migration host diagnostics are not source throwing completions.",
        ["A conservative source rejection is not a theorem that the rejected program is semantically impure."]],
    ["maintained-process", Object.keys(evidenceDefinitions),
        "Concrete sources and compiler/linter/runtime or proof-obligation evidence are retained for the scoped experiments.",
        ["Evidence integrity and finite comparisons do not establish semantic coverage of all inventoried functions."]],
    ["partial", ["scalar", "adt", "specialization", "fifo", "generator", "dispatch", "scheduling", "number", "migration", "progress", "typing", "sourceFacts", "sourceFlow", "regionLowering"],
        "The credited evidence identifies actual TypeScript sources, extraction, schemas, compiler outputs and declared observations.",
        ["No general compiler/checker correctness theorem connects every admitted source program to the model; the bounded transfer verifier shares a trusted semantic kernel and the emitter has only its declared fragment and retained controls.", "TypeScript 5.9.3 API analysis versus the pinned tsgo 7 compiler remains an explicit trust premise."]],
    ["maintained-process", ["inventory", "operations", "ownership", "composition", "dispatch", "scheduling", "fifo", "number", "migration", "progress", "typing", "sourceFacts", "flowControls", "sourceFlow", "regionLowering"],
        "Unsupported scope is recorded by requirement and by case, with corpus syntax inventory kept separate from semantic validation.",
        ["The ledger documents incomplete work; it is not additional semantic evidence or a reduced definition of the objective."]],
];
assert.equal(assessments.length, requirements.length);

const remainingCorpusExamples = {
    R05: ["collector-region-alias", "escaped-health-cell", "parallel-batch-publication"],
    R06: ["serial-transfer-finally", "generator-control-exceptions"],
    R07: ["detached-promise", "entry-eager-initiation", "sse-heartbeat-cleanup", "web-request-startup"],
    R08: ["generator-control-exceptions"],
};
const corpus = JSON.parse(readFileSync(new URL(evidence.corpus.path, root), "utf8"));
const corpusIds = new Set(corpus.records.map(record => record.id));
Object.values(remainingCorpusExamples).flat().forEach(id => assert.ok(corpusIds.has(id), `Unknown corpus record ${id}`));

const ledger = {
    schemaVersion: 1,
    objective: "continue deriving a robust representation for all internal effectful functions, that still enforces maximum purity elsewhere",
    recordedAt: new Date().toISOString(),
    producer: { path: "experiments/requirements-ledger.mjs", sha256: hash(readFileSync(fileURLToPath(import.meta.url))) },
    requirementSource: { path: sourcePath, anchor: "pure-requirements", count: requirements.length,
        textSha256: hash(requirements.map(item => `${item.number}. ${item.text}`).join("\n")) },
    statusMeaning: {
        partial: "Named evidence advances this requirement but does not establish it across the full objective.",
        "maintained-process": "The evidence-recording distinction is maintained for this research; this is not semantic completion.",
    },
    evidence,
    requirements: requirements.map((requirement, index) => {
        const [status, supportingEvidence, observed, unresolved] = assessments[index];
        supportingEvidence.forEach(id => assert.ok(evidence[id], `Unknown evidence ${id}`));
        const id = `R${String(requirement.number).padStart(2, "0")}`;
        return { id, requirement: requirement.text, status, supportingEvidence, observed, unresolved,
            remainingCorpusExamples: remainingCorpusExamples[id] ?? [] };
    }),
    completion: {
        status: "not-established",
        criterion: "The full objective remains intact. Every broad semantic requirement needs implementation-linked evidence at its stated scope.",
        exclusions: ["No completion percentage is computed from case counts.", "No corpus function is marked translated or pure merely because it is inventoried.", "Hash consistency does not prove the semantic assessments.", "Process-scoped distinctions do not compensate for missing semantic mechanisms."],
    },
};
writeFileSync(new URL("PURITY-REQUIREMENTS.json", root), `${JSON.stringify(ledger, null, 2)}\n`);
console.log(JSON.stringify({ requirements: ledger.requirements.length, evidence: Object.keys(evidence).length,
    completion: ledger.completion.status }));
