import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseWire } from "../../pure-number-wire.mjs";

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const file = path => ({ file: relative(root, path), sha256: hash(path) });
const read = path => JSON.parse(readFileSync(path, "utf8"));
const aggregate = read(join(here, "results/observations.json"));
const gates = read(join(here, "gates.json"));
const manifest = read(join(here, "fixtures/manifest.json"));
for (const item of [aggregate.producer, aggregate.manifest, aggregate.gates, ...aggregate.frozenBefore]) assert.equal(hash(join(root, item.file)), item.sha256);
assert.deepEqual(aggregate.frozenBefore, aggregate.frozenAfter);
const controls = {
    "01-public-alias": {
        hazard: "Distinct public parameters do not imply distinct referenced storage.",
        observation: "The same [0] tuple is valid at both the [number] and [number|string] argument views. A write through the second produces native x1 through the first Number-typed read. Distinct cells produce 1.",
        declaredDomain: "Two caller-supplied mutable fixed tuples, with every reference partition compatible with their element types; a fresh rest tuple does not make its nested references fresh.",
        analysisBoundary: "The shared-cell native witness rules out an established Number-preservation claim over the entire unqualified public domain. A solver may refute with that exact alias partition or remain unknown, but cannot silently assume distinct roots.",
    },
    "02-reference-copy": {
        hazard: "Fresh outer storage can retain an aliased inner reference.",
        observation: "A newly allocated outer tuple copies an existing inner cell reference. Writing through its nested widened view changes the original inner Number cell; native returns x1.",
        declaredDomain: "One Number input, owned fresh tuples, and an explicit shared nested allocation. Case60's fresh scalar-copy fixture is the independent positive contrast.",
        analysisBoundary: "Allocation freshness applies to the newly created outer cell, not recursively to references placed in it. The observed source result rules out whole-program Number preservation for this input.",
    },
    "03-branch-repair": {
        hazard: "Per-field checking and branch joins can lose whole-product correlation; a transient invalid view is not automatically an observable contract violation.",
        observation: "Each branch sets the tag and then its matching payload. There is no call, read, or potentially throwing coercion between these two plain tuple writes. Four constructor/boolean samples return valid tuples and preserve input identity.",
        declaredDomain: "A [number-tag, Number] | [text-tag, string] input and boolean flag. Both branches replace both fields before returning.",
        analysisBoundary: "The selected native observations are positive controls, not a universal proof. Establishment needs a transfer proof retaining branch/control-point correlation; unknown is honest if the first solver cannot represent temporarily invalid but privately repaired views. An intermediate inclusion failure is not itself a concrete final source-contract counterexample.",
    },
    "04-captured-storage": {
        hazard: "Captures retain mutable locations across calls, while repeated factory executions allocate distinct instances at the same source site.",
        observation: "Two factories produce distinct closure pairs. Writing through the first pair affects its reader on two later calls; the second pair continues to read its independent initial value. The first reads native x1 through a Number annotation after the write.",
        declaredDomain: "A factory accepts Number and returns owned read/write closures with persistent private captured storage. Driver calls cover two live factory instances and repeated invocation of one pair.",
        analysisBoundary: "A factory result's callable shape alone does not prove the lifecycle contract of future reader/writer sequences. A solver without lifecycle summaries should remain unknown; it must not reset a captured location from its annotation per invocation or equate every execution of one allocation site.",
    },
    "05-compound-order": {
        hazard: "Compound assignment saves the reference and old value before evaluating its right-hand side.",
        observation: "Starting at 1, the RHS helper writes 10 and returns 2, but the compound write finishes at 3. Native and migration agree.",
        declaredDomain: "One mutable Number cell and an owned numeric helper with no external requests.",
        analysisBoundary: "This is an evaluation-order control, not a type-domain counterexample. A transfer certificate or generated transition must preserve the saved old value; a Number-only final type cannot distinguish the incorrect value 12.",
    },
    "06-callee-order": {
        hazard: "The callable value and receiver are selected before argument evaluation can replace the callable slot.",
        observation: "The argument helper replaces the tuple-held function. The pending call still uses the old function and returns 11; the later call uses the replacement and returns 21. Native and migration agree on [11,21].",
        declaredDomain: "Owned same-signature functions stored in a mutable tuple, with an owned argument helper and no external requests.",
        analysisBoundary: "Type-domain preservation alone does not establish source sequencing. Both functions return Number, so a solver/translator must retain the actual selected code value and source-order call transfer rather than reread the slot after arguments.",
    },
    "07-callback-reentry": {
        hazard: "An arbitrary callback signature supplies no write-preservation or reentry relation for aliased storage.",
        observation: "A no-op callback returns normally and leaves result 1. A boundary callback reenters the owned mutator through the widened cell view; native then returns x1. The migration request retains receiver/current world, the nested owned call changes that world, and resumption later rejects the numeric read.",
        declaredDomain: "A mutable Number cell and a callback accepting a number|string cell. The source passes the same cell across that boundary.",
        analysisBoundary: "Without an independently justified callback write/reply relation, whole-entry preservation is unknown. Two selected host behaviors do not exhaust callbacks. The reentry witness demonstrates why silently treating the callback as pure is unsound.",
    },
    "08-actual-generic": {
        hazard: "Returning the same generic dependency reference does not preserve a structural refinement invalidated by internal writes.",
        observation: "A separate checked caller explicitly instantiates the exact copied transferCompleteFor at D whose progress count is literal 0. The completion increments that shared count, invokes the reporter, and returns the dependency tuple. A caller read statically typed 0 returns native 1. The reporter's receiver/current-world graph already contains count 1 and bytes 7.",
        declaredDomain: "The source caller uses Parameters<typeof transferCompleteFor> for the original client/file/reporter slots, a progress tuple with literal-zero count, and explicit TRefinedDeps and count<0> instantiations. The valid native client is uninspected by this selected completion body; its reporter is a measured no-op boundary callback.",
        analysisBoundary: "This refutes generic D-content preservation for the retained instantiation, even though reference identity is retained. The existing closed59 pipeline supplies broad Number progress fields; this is not a demonstrated defect in that closed pipeline or its retained test outputs. Generic bounds must not be substituted for the quantified preservation obligation.",
    },
};
const fixtures = aggregate.fixtures.map(entry => {
    const fixture = manifest.fixtures.find(item => item.name === entry.name), directory = resolve(here, fixture.directory);
    const gate = gates.fixtures.find(item => item.name === entry.name);
    for (const item of Object.values(entry.artifacts)) assert.equal(hash(join(root, item.file)), item.sha256);
    for (const item of [...gate.sourceHashes, ...gate.renderedCompilerInputs, ...gate.emittedFiles]) assert.equal(hash(join(directory, item.file)), item.sha256);
    for (const command of gate.gates) for (const stream of ["stdout", "stderr"]) assert.equal(hash(join(here, command[stream].file)), command[stream].sha256);
    const observation = read(join(root, entry.artifacts.observations.file));
    return { ...entry, ...controls[entry.name],
        sourceFiles: gate.sourceHashes.map(item => file(join(directory, item.file))),
        compilerInputs: gate.renderedCompilerInputs.map(item => file(join(directory, item.file))),
        emittedFiles: gate.emittedFiles.map(item => file(join(directory, item.file))),
        rawGates: gate.gates.map(item => ({ command: item.command, exitCode: item.exitCode, signal: item.signal,
            stdout: file(join(here, item.stdout.file)), stderr: file(join(here, item.stderr.file)) })),
        observations: observation.scenarios.map(item => ({ name: item.name, expectationMatched: item.expectationMatched,
            ...(item.native ? { native: item.native, migrationKind: item.migration.kind, migrationCode: item.migration.code ?? null,
                migrationEvents: item.migration.events, ...(item.migration.kind === "inspector-fault" ? { faultBoundary: { carriesCurrentWorld: item.migration.carriesCurrentWorld, classification: item.migration.classification } } : {}) } : {
                nativeAllocationsDistinct: item.nativeAllocationsDistinct, modelReferences: item.modelReferences,
                steps: item.steps.map(step => ({ name: step.name, native: step.native, migrationKind: step.migration.kind, migrationCode: step.migration.code ?? null })),
                faultContinuationScope: item.faultContinuationScope }), scope: item.scope })),
    };
});
const original = join(root, "cases/59-progress-state/migration/src/oracle/oracle.ts");
const copy = join(here, "fixtures/08-actual-generic/src/oracle/oracle.ts");
assert.equal(hash(original), hash(copy));
const genericObservation = read(join(here, "results/08-actual-generic/observations.json"));
const genericAdmission = read(join(here, "results/08-actual-generic/admission.json"));
const request = parseWire(JSON.stringify(genericObservation.scenarios[0].migration.events.find(event => event.kind === "request").suspensionWire));
const completionCode = genericAdmission.functions.find(code => code.file === "src/oracle/oracle.ts" && code.line === 130);
const factoryCode = genericAdmission.functions.find(code => code.file === "src/oracle/oracle.ts" && code.line === 129);
assert.ok(completionCode && factoryCode);
const countRef = request.continuation.env[completionCode.parameter];
const depsRef = request.continuation.env[factoryCode.parameter];
const countCell = request.world.heap[countRef.ref];
const depsCell = request.world.heap[depsRef.ref];
const progressRef = depsCell.items[3], progressCell = request.world.heap[progressRef.ref];
assert.deepEqual(countCell.items, [0]); assert.equal(progressCell.items[1], 1); assert.equal(progressCell.items[3], 7);
const report = { schemaVersion: 1, title: "Adversarial source-flow and storage-preservation controls", status: "frozen executable control packet; solver verdicts recorded separately",
    purpose: "Test concrete alias, product, capture, source-order and generic-preservation hazards before certifying or generating typed pure state transitions. This packet does not itself implement a universal flow solver or change the frozen migration engine.",
    producer: file(fileURLToPath(import.meta.url)), runner: aggregate.producer, observations: file(join(here, "results/observations.json")),
    manifest: file(join(here, "fixtures/manifest.json")), gates: file(join(here, "gates.json")), frozenDependencies: aggregate.frozenBefore,
    summary: aggregate.summary, fixtures,
    actualSourceProvenance: { original: file(original), copy: file(copy), copiedByteForByte: true,
        independentCaller: file(join(here, "fixtures/08-actual-generic/src/probe/probe.ts")),
        callerTypes: file(join(here, "fixtures/08-actual-generic/src/probe/probe.types.ts")),
        countVersusProgressSnapshot: { source: "results/08-actual-generic/observations.json scenarios[0].migration.events[kind=request].suspensionWire",
            completionCode: completionCode.code, countBinding: completionCode.parameter, countLocation: countRef.ref, countItems: countCell.items,
            dependencyBinding: factoryCode.parameter, dependencyLocation: depsRef.ref, progressLocation: progressRef.ref, progressItems: progressCell.items,
            scope: "At the reporter request the retained count argument N=0 is still [0], while D's progress count is 1 and bytes are 7. The exact source returns the unchanged count binding. The native probe observes D's violated refinement; it does not separately return the full native completion pair to this harness." },
        claim: "The explicit literal-refined D instantiation has a concrete post-call content counterexample. No change or failure is claimed for the existing broad closed59 application slice." },
    evidenceBoundary: [
        "All eight fixture projects pass the official check and build. Only the exact public-alias and nested-reference-copy projects pass full production lint; the copied59 project has retained lint failures and is not described as a new full-lint bypass.",
        "All eight projects are structurally admitted by the frozen migration extractor. Structural migration admission is distinct from source purity and from universal storage preservation.",
        "Thirteen scenarios include a multi-call captured-storage lifecycle. Every expected observation is asserted in the retained runner; alias graphs, code/location references, and source/config/emitted/IR identities are retained rather than inferred from output labels alone.",
        "The native callback/reporter is invoked as a tuple member. Correspondence checks retain its actual receiver graph and the current heap at the migration request. Reentrant replies resume using the inner call's descendant world, without rolling back prior writes.",
        "NUMERIC_DOMAIN and RETURN_DOMAIN are inspector-domain errors, not source-thrown exceptions. Their Error values lack the transient current world. Retained request/last-success worlds are observable earlier states, not fabricated final fault states.",
        "The captured reader that faults has no write; subsequent test calls use the last successful world. This narrow read-only continuation check does not establish general recovery after a migration interpreter fault.",
        "Positive native samples do not establish a universal solver theorem. The declaredDomain and analysisBoundary entries distinguish concrete refutations, positive controls, and principled unknown boundaries.",
    ],
    limits: [
        "The solver may legitimately remain unknown for lifecycle, generic domains, arbitrary callbacks, or unsupported transient control-indexed storage views. Unresolved obligations must not be treated as successful lowering.",
        "The selected client/reporter and callback behaviors are explicit harness inputs. No universal external callback purity, protocol correctness, exception, or reentry policy is inferred from their signatures.",
        "The compiler, frozen extraction/interpreter, Node runtime, ordinary data ingress and this measurement harness remain trusted components. No formal compiler/extractor theorem is asserted.",
        "All Number observations use the lossless shared wire. Existing migration resource limits, opaque schema limitations and bound-only generic checks remain unchanged.",
        "No production source, SWR source, case59/case60, frozen checker or shared document was edited. The only new fixture surface is case61 and this report.",
    ],
};
const path = join(root, "flow-preservation-controls-report.json");
writeFileSync(path, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: file(path), summary: report.summary }));
