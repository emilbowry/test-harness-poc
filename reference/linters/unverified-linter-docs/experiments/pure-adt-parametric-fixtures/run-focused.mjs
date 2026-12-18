import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { certifyInstantiation } from "../pure-adt-parametric.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const experiments = dirname(here);
const sourceDirectory = join(here, "source");
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const sourceGates = ["check", "build", "lint"].map(command => {
    const result = spawnSync(command, [], { cwd: sourceDirectory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    if (command !== "lint") assert.equal(result.status, 0, `${command}: ${result.stdout}${result.stderr}`);
    return { command, exitCode: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr };
});
const make = (certificateName, exportName, typeArguments) => certifyInstantiation({ sourceDirectory, sourceFile: "src/probe/probe.ts", exportName, typeArguments, certificateName });
const cases = [];
const singleton = make("focused-singleton", "exact", [{ literal: "q0" }]);
assert.equal(singleton.result.accepted, true);
const singletonParity = singleton.compareCompiled('["q0"]');
assert.throws(() => singleton.runJson('["q1"]'), error => error.code === "DATA_DOMAIN");
assert.throws(() => singleton.validateResultJson('["result","q1"]'), error => error.code === "DATA_DOMAIN");
assert.deepEqual(singleton.validateResultJson('["result","q0"]'), ["result", "q0"]);
const emittedFile = join(experiments, singleton.result.certificate, "dist/instantiation/instantiation.js");
const emittedOriginal = readFileSync(emittedFile);
try {
    writeFileSync(emittedFile, Buffer.concat([emittedOriginal, Buffer.from("\n// changed verification artifact\n")]));
    assert.throws(() => singleton.compareCompiled('["q0"]'), /snapshot changed/);
} finally { writeFileSync(emittedFile, emittedOriginal); }
cases.push({ name: "singleton", certificate: singleton.result, parity: [singletonParity], mismatchedInputRejected: "q1", mismatchedOutputRejected: ["result", "q1"], changedEmittedArtifactRejectedBeforeExecution: true });

const union = make("focused-union", "exact", [{ union: ["q0", "q1"] }]);
assert.equal(union.result.accepted, true);
const unionParity = ['["q0"]', '["q1"]'].map(text => union.compareCompiled(text));
assert.deepEqual(union.validateResultJson('["result","q1"]'), ["result", "q1"]);
cases.push({ name: "explicit-union", certificate: union.result, parity: unionParity,
    independentDomainControl: { admittedInput: "q0", independentlyAdmittedOutput: ["result", "q1"], perInputIdentityClaim: false,
        meaning: "The instantiated type permits both union members independently; matching observations of the implementation do not change that schema fact" } });

const broad = make("focused-broad-singleton", "broad", [{ literal: "q0" }]);
assert.equal(broad.result.accepted, true);
const broadParity = broad.compareCompiled('["q0"]');
assert.deepEqual(broadParity.output, ["result", "q1"]);
cases.push({ name: "declared-broad-output", certificate: broad.result, parity: [broadParity],
    correlationClaim: false, meaning: "A singleton input substitution cannot invent a result dependency missing from the declared source signature" });

const trace = make("focused-owned-trace", "identity", [{ type: { file: "src/probe/probe.types.ts", name: "TTrace" } }]);
assert.equal(trace.result.accepted, true);
const traceParity = ['[["nil"]]', '[["cons","q0",["cons","q1",["nil"]]]]'].map(text => trace.compareCompiled(text));
assert.throws(() => trace.runJson('[["cons","outside",["nil"]]]'), error => error.code === "DATA_DOMAIN");
cases.push({ name: "owned-recursive-type", certificate: trace.result, parity: traceParity, invalidElementRejected: true });

const invalid = make("focused-invalid-constraint", "exact", [{ literal: "outside" }]);
assert.equal(invalid.result.accepted, false);
assert.equal(invalid.result.reason, "TYPECHECK_REJECTED_SUBSTITUTION");
cases.push({ name: "constraint-violation", certificate: invalid.result });
const callable = make("focused-callable-type", "identity", [{ type: { file: "src/probe/probe.types.ts", name: "TCallable" } }]);
assert.equal(callable.result.accepted, false);
assert.equal(callable.result.reason, "DATA_OR_PURITY_REJECTED_SUBSTITUTION");
assert.ok(callable.result.admission.issues.some(issue => issue.code === "CALLABLE_DATA"));
cases.push({ name: "callable-substitution", certificate: callable.result });

assert.throws(() => make("focused-unresolved-alias", "identity", [{ type: { file: "src/probe/probe.types.ts", name: "TOpen" } }]), /nongeneric/);
assert.throws(() => make("focused-missing-substitution", "exact", []), /explicit substitution/);
assert.throws(() => make("focused-unknown-alias", "identity", [{ type: { file: "src/probe/probe.types.ts", name: "TMissing" } }]), /not found/);
const result = { schemaVersion: 1, command: "nix develop path:. --command node pure-adt-parametric-fixtures/run-focused.mjs",
    sourceSha256: hash(join(experiments, "pure-adt-parametric.mjs")), runnerSha256: hash(fileURLToPath(import.meta.url)),
    frozenAdtSha256: hash(join(experiments, "pure-adt-checker.mjs")), frozenScalarSha256: hash(join(experiments, "pure-ts-checker.mjs")),
    passedCertificates: cases.length, failedExpectations: 0, sourceGates, cases,
    selectorRejections: { unresolvedGenericAlias: true, missingSubstitution: true, unknownOwnedAlias: true },
    limitations: ["Every certificate is one explicitly chosen instantiation, not a quantified parametricity proof", "Union substitutions preserve union membership only; the mismatched input/output member control records that limit", "The result-identity probe is verification scaffolding exercising the instantiated result schema, not a production state carrier", "Applications keep the original generic source; forwarding entries exist only in retained source snapshots", "Original source purity, fixed-slot recursion, JSON ingress, frozen schemas and resource behavior come from the unchanged ADT checker", "Official compiler checks remain the generic-substitution and typing premise; admission is not independent expression-subtyping verification", "Full production lint outcomes for source and scaffolding are recorded separately; passing this adapter does not imply full-dialect compliance"] };
writeFileSync(join(experiments, "pure-adt-parametric-results.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ passedCertificates: cases.length, compiledComparisons: cases.reduce((sum, item) => sum + (item.parity?.length ?? 0), 0), selectorRejections: result.selectorRejections }));
