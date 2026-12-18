import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { certifyInstantiation } from "../pure-adt-parametric.mjs";
import { inspectAdtProject } from "../pure-adt-checker.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const experiments = dirname(here);
const sourceDirectory = join(experiments, "cases/53-generator-flow");
const sourceFile = "src/generator/generator.ts";
const typeFile = "src/generator/generator.types.ts";
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const sourceGates = ["check", "build", "lint"].map(command => {
    const run = spawnSync(command, [], { cwd: sourceDirectory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    assert.equal(run.status, 0, `${command}: ${run.stdout}${run.stderr}`);
    return { command, exitCode: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr };
});
const original = inspectAdtProject(sourceDirectory);
assert.equal(original.result.accepted, true);
assert.throws(() => original.runJson(sourceFile, "enqueue", '[["idle",["start"],["nil"]],["q0","next","undefined"]]'), /unresolved generic/);
const named = name => ({ type: { file: typeFile, name } });
const make = (name, exportName, argument) => {
    const certificate = certifyInstantiation({ sourceDirectory, sourceFile, exportName, typeArguments: [argument], certificateName: name });
    assert.equal(certificate.result.accepted, true);
    return certificate;
};
const enqueue = make("case53-enqueue-domain", "enqueue", named("TRequestId"));
const drain = make("case53-drain-domain", "drain", named("TRequestId"));
const trace = make("case53-trace-domain", "trace", named("TTraceList"));
const enqueueQ0 = make("case53-enqueue-q0", "enqueue", { literal: "q0" });
const drainQ0 = make("case53-drain-q0", "drain", { literal: "q0" });
const traceNil = make("case53-trace-nil", "trace", named("TNil"));
const initial = ["idle", ["start"], ["nil"]];
const first = enqueue.compareCompiled(JSON.stringify([initial, ["q0", "next", "undefined"]]));
const queued = enqueue.compareCompiled(JSON.stringify([first.output, ["q1", "return", "stop-a"]]));
const drained = drain.compareCompiled(JSON.stringify([queued.output, ["nil"]]));
const traced = trace.compareCompiled(JSON.stringify([drained.output[0]]));
const singletonFirst = enqueueQ0.compareCompiled(JSON.stringify([initial, ["q0", "next", "undefined"]]));
const singletonDrain = drainQ0.compareCompiled(JSON.stringify([singletonFirst.output, ["nil"]]));
const nilTrace = traceNil.compareCompiled(JSON.stringify([initial]));
const rejectDomain = action => assert.throws(action, error => error.code === "DATA_DOMAIN");
rejectDomain(() => enqueueQ0.runJson(JSON.stringify([initial, ["q1", "next", "undefined"]])));
rejectDomain(() => drainQ0.runJson(JSON.stringify([queued.output, ["nil"]])));
const mismatchedActiveOutput = JSON.parse(JSON.stringify(singletonFirst.output));
mismatchedActiveOutput[1][1] = "q1";
rejectDomain(() => enqueueQ0.validateResultJson(JSON.stringify(mismatchedActiveOutput)));
const mismatchedDrainOutput = JSON.parse(JSON.stringify(singletonDrain.output));
mismatchedDrainOutput[1][1][0] = "q1";
rejectDomain(() => drainQ0.validateResultJson(JSON.stringify(mismatchedDrainOutput)));
rejectDomain(() => traceNil.runJson(JSON.stringify([drained.output[0]])));
rejectDomain(() => traceNil.validateResultJson(JSON.stringify(traced.output)));
// Deliberately independent validations: a union result schema is not a
// relation equating one particular runtime request ID with the returned ID.
assert.deepEqual(enqueue.validateResultJson(JSON.stringify(mismatchedActiveOutput)), mismatchedActiveOutput);
const cases = [
    { name: "enqueue-source-domain", certificate: enqueue.result, parity: [first, queued] },
    { name: "drain-source-domain", certificate: drain.result, parity: [drained] },
    { name: "trace-source-domain", certificate: trace.result, parity: [traced] },
    { name: "enqueue-q0", certificate: enqueueQ0.result, parity: [singletonFirst], mismatchedInputRejected: "q1", mismatchedResultRejected: mismatchedActiveOutput },
    { name: "drain-q0", certificate: drainQ0.result, parity: [singletonDrain], mismatchedInputQueueRejected: "q1", mismatchedResultRejected: mismatchedDrainOutput },
    { name: "trace-nil", certificate: traceNil.result, parity: [nilTrace], nonemptyInputTraceRejected: true, nonemptyResultRejected: true },
];
const result = {
    schemaVersion: 1, command: "nix develop path:. --command node pure-adt-parametric-fixtures/run-case53.mjs",
    sourceSha256: hash(join(experiments, "pure-adt-parametric.mjs")), runnerSha256: hash(fileURLToPath(import.meta.url)),
    frozenAdtSha256: hash(join(experiments, "pure-adt-checker.mjs")), frozenScalarSha256: hash(join(experiments, "pure-ts-checker.mjs")),
    sourceDirectory: "cases/53-generator-flow", sourceGates, sourceAdmission: original.result,
    unresolvedOriginalPublicEntryRejected: true, passedCertificates: cases.length, compiledComparisons: 7, failedExpectations: 0, cases,
    unionLimitControl: { independentMismatchedResultAdmitted: mismatchedActiveOutput, claim: "Membership in the explicitly selected TRequestId domain, not equality with one runtime input member" },
    limitations: [
        "These are six closed instantiations of the actual generic source, not a universally quantified parametricity theorem",
        "Original source satisfies the recorded official check/build/lint gates; generated verification-only wrappers have separate lint outcomes",
        "Original applications need no added wrapper; copied forwarding source supplies compiler-derived closed schemas only for this evidence",
        "Every original body and branch is checked by the frozen ADT gate; official compiler checking remains the expression typing and generic substitution premise",
        "Inputs and observations are validated reconstructed JSON data within the frozen checker's resource bounds; no arbitrary JavaScript object or reference-identity equivalence claim",
        "Full corpus/native scheduling evidence is retained by the separate case53 harness; the seven comparisons here exercise the actual specialized bridge",
    ],
};
writeFileSync(join(here, "case53-results.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ passedCertificates: cases.length, compiledComparisons: 7, functions: original.result.functions.length, sourceHashes: original.result.sourceHashes }));
