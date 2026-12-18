import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseWire, stringifyWire } from "../pure-number-wire.mjs";
const root = dirname(fileURLToPath(import.meta.url)), experiments = resolve(root, "..");
const hash = value => createHash("sha256").update(value).digest("hex");
const entry = path => ({ file: relative(experiments, path), sha256: hash(readFileSync(path)) });
const requireFile = item => { assert.equal(hash(readFileSync(join(experiments, item.file))), item.sha256, `Changed evidence ${item.file}`); return item; };
const run = JSON.parse(readFileSync(join(root, "results/run-results.json"), "utf8"));
const gates = JSON.parse(readFileSync(join(root, "controls/gates.json"), "utf8"));
for (const item of [run.kernel, run.runner, run.manifest, run.officialGates, ...run.dependencies]) requireFile(item);
const cases = run.fixtures.map(item => {
    requireFile(item.admission); requireFile(item.ir);
    const admission = parseWire(readFileSync(join(experiments, item.admission.file), "utf8"));
    const ir = parseWire(readFileSync(join(experiments, item.ir.file), "utf8"));
    assert.equal(hash(stringifyWire(ir)), admission.irSha256);
    const directory = join(root, "controls", item.name);
    for (const source of admission.sourceHashes) assert.equal(hash(readFileSync(join(directory, source.file))), source.sha256);
    for (const config of admission.configHashes) assert.equal(hash(readFileSync(join(directory, config.file))), config.sha256);
    for (const emitted of item.builtImports?.emittedHashes ?? []) assert.equal(hash(readFileSync(join(directory, emitted.file))), emitted.sha256);
    for (const witness of item.scenarios) if (witness.artifact) requireFile(witness.artifact);
    const official = gates.fixtures.find(value => value.name === item.name);
    assert.ok(official); assert.equal(official.gates[0].exitCode, 0); assert.equal(official.gates[1].exitCode, 0);
    const rawDirectory = join(root, "controls/results", item.name);
    const raw = readdirSync(rawDirectory).filter(name => /\.(txt|json)$/.test(name)).map(name => entry(join(rawDirectory, name)));
    return { name: item.name, migrationAdmitted: item.accepted, issueCodes: admission.issues.map(issue => issue.code), checkedBodies: admission.functions.filter(Boolean).length,
        officialGates: official.gates, admission: item.admission, ir: item.ir, sourceHashes: admission.sourceHashes,
        configHashes: admission.configHashes, irSha256: admission.irSha256, builtImports: item.builtImports ?? null,
        scenarios: item.scenarios, integrityChecks: item.checks, rawOfficialEvidence: raw };
});
const inherited = run.inheritedRejects.map(item => {
    requireFile(item.admission);
    const admission = parseWire(readFileSync(join(experiments, item.admission.file), "utf8"));
    assert.equal(admission.accepted, false);
    return { ...item, issueCodes: admission.issues.map(issue => issue.code) };
});
const histories = ["pre-review-lineage-import", "pre-review-module-flags", "pre-reply-schema"].map(name => {
    const directory = join(root, "history", name);
    const reproduction = JSON.parse(readFileSync(join(directory, "reproduction.json"), "utf8"));
    for (const file of reproduction.files) assert.equal(hash(readFileSync(join(directory, file.file))), file.sha256);
    return { name, retainedFiles: readdirSync(directory).filter(file => /\.(mjs|json)$/.test(file)).map(file => entry(join(directory, file))), reproduction };
});
const report = {
    schemaVersion: 1,
    title: "Source-bound imperative tuple/closure migration semantics",
    recordedAt: new Date().toISOString(),
    status: "bounded-executable-correspondence-evidence",
    purpose: "A source migration interpreter for a restricted legacy imperative TypeScript fragment. This is not an authoring purity exemption, general equivalence proof, or production linter rule.",
    results: { fixtureExpectations: cases.length, migrationAdmitted: cases.filter(item => item.migrationAdmitted).length,
        migrationUnknown: cases.filter(item => !item.migrationAdmitted).length, additionalInheritedRejections: inherited.length,
        officialCheckPasses: gates.summary.checkPass, officialBuildPasses: gates.summary.buildPass, officialLintPasses: gates.summary.lintPass,
        compiledCorrespondenceScenarios: run.counts.comparedScenarios, allCorrespondenceScenariosMatched: true },
    sourceConnection: [
        "Every owned .ts runtime body is structurally inspected, including unused functions. Unsupported source files/declarations and runtime import cycles reject the project rather than disappear from the selected entry.",
        "Variable, import, export, parameter, and call bindings use TypeScript compiler symbols. Closure code IDs identify extracted bodies; helper spelling has no semantic authority.",
        "Schema nodes, source locations, literal values, control flow, tuple locations and continuations are retained in lossless IR artifacts. SHA256 is computed from the canonical universal wire representation, including signed zero and nonfinite Number atoms.",
        "Official check/build are separate required gates. Source/import/build hashes are checked before compiled modules load and after comparisons. Runtime bounds are not a proof of generic input/output correlation.",
    ],
    machine: {
        values: "Primitive Number/text/boolean/null; exact undefined tag; allocated tuple/closure references; opaque handles; explicit host capability handles.",
        state: "Frozen world with heap cells, global bindings and allocation-relative references. Closures retain compiler-bound code ID and const environment whose structured values are references.",
        transition: "A source-bound CEK evaluator carries expression/statement IDs and first-order continuation frames. Every visible result returns a fresh frozen world wrapper, with an immutable predecessor relation held privately.",
        assignment: "Evaluate the lvalue base once; resolve its literal slot; for compound assignment read and retain the old value before evaluating the RHS; apply the original binary64 operator; replace that tuple cell persistently.",
        calls: "Resolve callee and member receiver before evaluating arguments left-to-right. Spread is supported only for owned fixed tuples. Parentheses around a member do not erase its receiver.",
        boundary: "Host capability requests include receiver, argument values, source result-schema ID, current heap and checked data continuation. No host callable is executed by the interpreter. Normal replies must match the result schema bound; source throw and malformed-reply rejection remain distinct.",
        completion: "Normal and abrupt completion retain the current world. Reentry runs another owned closure against the request world; outer continuation resumes against its returned descendant world, preserving writes even when the inner call throws.",
        ingress: "Primitive wire text reconstructs explicit allocated-ID graphs and preserves aliases. Duplicate/dangling IDs reject. Branded references reject sibling allocation confusion; serialized numeric refs are deliberately interpreted relative to their explicitly supplied world.",
        schemaBoundary: "Type parameters are checked against constraints/bounds. Opaque source types have no structural conformance check; opaque handles are available for their uninspected values, and other admissible modeled values also pass that opaque schema. This does not certify parametricity, exact generic correlation, or arbitrary foreign object conformance. Contextual void permits ignored runtime values; undefined is exact.",
    },
    observations: [
        "A bidirectional native-object/model-location map checks alias identity and distinct allocation identity, beyond JSON value equality.",
        "Host request order, receiver identity, arguments, cell values at invocation, final shared heap, normal result and raised value are compared against separately emitted TypeScript.",
        "Scenarios cover normal completion, reporter throw, synchronous reentry, inner throw caught by the outer host before resuming, ignored Promise return, independent cells, compound RHS mutation, alpha renaming/staging, relative imported helper identity, and Number edge values.",
        "Adversarial reentry scenarios test the boundary semantics. They do not assert that arbitrary reentry is naturally reachable from present SWR owned listener bodies.",
    ],
    api: {
        inspect: "inspectStateSourceProject(directory)",
        createWorld: "createWorld(stringifyWire({cells:[{id,items}],roots})) -> {world,roots}",
        call: "call(world, sourceFile+'#'+exportName OR returned branded closureRef, argumentsWireText)",
        resume: "resume(requestResult, latestDescendantWorld, stringifyWire({kind:'normal'|'throw',value}))",
        construction: "exportValue(world,key) reads an owned exported value; allocateTuple(world,itemsWireText) adds an explicit inert harness/input tuple. These are graph ingress, not authoring permissions.",
        outcomes: "done | raised | request; checker/domain/resource failures are distinct exceptions and are not modeled source throws.",
    },
    trustedPremises: [
        "The ordinary TypeScript checker/compiler, source binder/type-query implementation, this extractor/interpreter, and the source-to-emitted loader bridge remain trusted code.",
        "Numeric operators use JavaScript binary64 semantics and source evaluation order. The recognized Math.max is bound to genuine TypeScript standard-library declarations, and the host intrinsic is assumed intact. The new pure-number gate has its own stricter source policy.",
        "Ingress and host replies are inert wire data, not arbitrary getters/proxies/functions. Capability IDs describe requests only; an external adapter is responsible for actual operations and correctly typed replies.",
        "The scheduler must choose the current descendant world. The API validates lineage, not once-only continuation use, global linear ownership, arbitrary branch merging, or concurrent scheduling correctness.",
    ],
    limitations: [
        "This is a tested migration semantics kernel, not a formal correctness proof for all admitted TypeScript programs. The 198 current scenarios are finite correspondence witnesses, and unsupported syntax is unknown rather than a semantic disproof.",
        "No async/await, Promise reaction timing, generators, loops, try/catch/finally, ordinary functions/this/arguments, destructuring, dynamic properties, accessors/proxies/prototype mutation, classes, or ambient executable bindings are admitted by this fragment.",
        "The explicit step budget is 100000 per execution segment. Mathematical/native termination, unbounded stack or memory, and unbounded reentrant interaction are not guaranteed.",
        "Number wire preserves observable JavaScript Number values, including NaN, infinities and signed zero. It does not preserve NaN payload bits or exact decimal source lexemes beyond the actual binary64 value.",
        "All 17 source fixtures pass official check/build and all retain production lint findings. Their migration admission must not be described as current linter compliance or as new pure-source admission.",
        "Actual SWR source-chain integration and its new pure replacement are recorded separately by case59. This packet supplies the generic source-bound migration engine and its standalone controls.",
        "Case49 remains the separate narrower lowering of an already-admitted private write/read Program builder with no external observer; this packet does not broaden that historical claim.",
    ],
    implementationFiles: ["pure-state-source.mjs", "pure-number-wire.mjs", "pure-ts-checker.mjs"].map(file => entry(join(experiments, file)))
        .concat(["run.mjs", "write-report.mjs", "prepare-controls.mjs", "controls/run-gates.mjs", "controls/11-empty-runtime-import/prepare-additional.mjs", "controls/11-empty-runtime-import/run-additional-gates.mjs", "controls/17-host-result-schema/prepare.mjs"]
            .map(file => join(root, file)).map(entry)),
    retainedAggregate: entry(join(root, "results/run-results.json")),
    retainedOfficialGates: entry(join(root, "controls/gates.json")),
    retainedManifest: entry(join(root, "controls/manifest.json")),
    retainedImportEmissionControl: { artifact: entry(join(root, "controls/11-empty-runtime-import/additional-build-graph.json")), note: "This earlier 16-fixture record retains its then-current manifest fingerprint; its emitted empty/inline-type import and TSX source bytes remain unchanged in the final 17-fixture packet." },
    cases,
    inheritedRejections: inherited,
    historicalRepairs: histories,
};
writeFileSync(join(experiments, "pure-state-source-results.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.results));
