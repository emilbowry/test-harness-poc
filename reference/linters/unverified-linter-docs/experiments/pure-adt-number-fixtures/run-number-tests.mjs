import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const base = dirname(fileURLToPath(import.meta.url));
const root = dirname(base);
const target = resolve(root, "pure-adt-number-results.json");
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = path => hash(readFileSync(path));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const frozen = value => value === null || typeof value !== "object" ||
    Object.isFrozen(value) && Object.values(value).every(frozen);
const checkedFiles = ["pure-adt-checker.mjs", "pure-adt-number.mjs", "pure-number-wire.mjs", "pure-ts-checker.mjs", "pure-adt-number-fixtures/run-number-tests.mjs"];
const identityBefore = checkedFiles.map(path => ({ path, sha256: fileHash(resolve(root, path)) }));
const numeric = await import(pathToFileURL(resolve(root, "pure-adt-number.mjs")));
const wire = await import(pathToFileURL(resolve(root, "pure-number-wire.mjs")));
const { encodeWire, stringifyWire, parseWire } = wire;
const commandPath = name => process.env.PATH.split(":").map(path => resolve(path, name)).find(existsSync);
const previousEvidence = process.argv.includes("--reuse-identical-gates") && existsSync(target)
    ? { sha256: fileHash(target), value: JSON.parse(readFileSync(target, "utf8")) } : null;
assert.equal(fileHash(resolve(root, "pure-adt-checker.mjs")), numeric.NUMBER_CHECKER_BASE_SHA256);
const errors = [];
const observations = [];
const calls = [];
const schemaLinks = {};
const sourceHashLinks = {};
const compatibility = [];
const checkedProjects = new Map();
const compiledProjects = new Map();
const provenance = JSON.parse(readFileSync(resolve(base, "reused-fixture-provenance.json"), "utf8"));
for (const project of provenance) for (const item of project.files) {
    assert.equal(fileHash(item.original), item.sha256);
    assert.equal(fileHash(item.copy), item.sha256);
}
const priorPath = resolve(root, "pure-adt-checker-results.json");
const prior = JSON.parse(readFileSync(priorPath, "utf8"));
assert.equal(prior.sourceSha256, numeric.NUMBER_CHECKER_BASE_SHA256);
assert.equal(prior.cases.length, 14);
for (const [caseIndex, previous] of prior.cases.entries()) {
    const directory = resolve(root, "pure-adt-fixtures", previous.name);
    for (const item of previous.admission.sourceHashes) assert.equal(fileHash(resolve(directory, item.file)), item.sha256);
    const current = numeric.inspectNumberProject(directory).result;
    assert.ok(same(current.sourceHashes, previous.admission.sourceHashes));
    const previousCodes = previous.admission.issues.map(item => item.code);
    const currentCodes = current.issues.map(item => item.code);
    const equal = current.accepted === previous.admission.accepted && same(previousCodes, currentCodes);
    compatibility.push({ name: previous.name, directory, equal,
        priorAccepted: previous.admission.accepted, currentAccepted: current.accepted,
        priorBlockingCodes: previousCodes, currentBlockingCodes: currentCodes,
        sourceHashes: current.sourceHashes,
        priorTypingEvidence: { path: priorPath, sha256: fileHash(priorPath), caseIndex,
            commands: previous.gates.map(gate => ({ command: gate.command, exitCode: gate.exitCode })) } });
    if (!equal) errors.push({ fixture: previous.name, phase: "frozen-compatibility", previousCodes, currentCodes });
}
const directories = readdirSync(base, { withFileTypes: true }).filter(entry => entry.isDirectory() && existsSync(resolve(base, entry.name, "CONFIG.pkl"))).map(entry => entry.name).sort();
const expectedCodes = {
    "negative-any-arithmetic": ["DATA_SCHEMA"],
    "negative-assertion": ["UNSUPPORTED_EXPRESSION"],
    "negative-boxed-coercion": ["CALLABLE_DATA"],
    "negative-hidden-call": ["UNKNOWN_CALL"],
    "negative-hidden-mutation": ["BODY_GRAMMAR"],
    "negative-native-async": ["PARAMETER_GRAMMAR"],
    "negative-native-promise": ["CALLABLE_DATA"],
    "negative-object-coercion": ["NUMERIC_OPERAND"],
    "negative-remainder": ["UNSUPPORTED_EXPRESSION"],
    "negative-runtime-js-shadow": ["UNSUPPORTED_SOURCE_FILE", "AMBIENT_RUNTIME_BINDING", "IMPORT_SPECIFIER", "UNKNOWN_CALL"],
    "negative-runtime-package-alias": ["IMPORT_SPECIFIER"],
    "negative-string-coercion": ["NUMERIC_OPERAND"],
    "negative-unknown-arithmetic": ["DATA_SCHEMA"],
};
for (const name of directories) {
    const directory = resolve(base, name);
    const expectedAccepted = name.startsWith("accepted-");
    const expectedCompilerAccepted = name !== "negative-unknown-arithmetic";
    const checked = numeric.inspectNumberProject(directory);
    const result = checked.result;
    const configurationHashes = ["CONFIG.pkl", "package.json"].map(path => ({ path, sha256: fileHash(resolve(directory, path)) }));
    const copied = provenance.find(project => project.copy === directory);
    if (copied) {
        for (const path of ["CONFIG.pkl", "package.json"]) assert.equal(fileHash(resolve(directory, path)), copied.files.find(file => file.relative === path).sha256);
    } else {
        assert.equal(readFileSync(resolve(directory, "CONFIG.pkl"), "utf8"), `amends "modulepath:/CONFIG.types.pkl"\n\nname = "pure-number-${name}"\nversion = "1.0.0"\n\`project-type\` = "node"\n`);
        assert.equal(readFileSync(resolve(directory, "package.json"), "utf8"), '{"private":true,"type":"module"}\n');
    }
    const previousFixture = previousEvidence?.value.fixtures.find(item => item.name === name);
    const toolIdentityEqual = previousEvidence && previousEvidence.value.runtime.node === process.execPath &&
        previousEvidence.value.runtime.version === process.version && ["check", "build", "lint", "linter-ts"].every(command => previousEvidence.value.runtime.commands[command] === commandPath(command));
    const reuse = previousFixture && toolIdentityEqual && same(previousFixture.admission.sourceHashes, result.sourceHashes);
    const commands = reuse ? previousFixture.commands : [];
    for (const command of reuse ? [] : ["check", "build", "lint"]) {
        const started = new Date().toISOString();
        const result = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 30 * 1024 * 1024 });
        commands.push({ command, cwd: directory, started, finished: new Date().toISOString(),
            status: result.status, signal: result.signal, error: result.error?.message ?? null,
            stdout: result.stdout ?? "", stderr: result.stderr ?? "" });
        if (command !== "lint" && (result.status === 0) !== expectedCompilerAccepted) errors.push({ fixture: name, phase: command, expectedCompilerAccepted, status: result.status });
    }
    for (const command of commands.filter(item => item.command !== "lint")) {
        if ((command.status === 0) !== expectedCompilerAccepted) errors.push({ fixture: name, phase: command.command, expectedCompilerAccepted, status: command.status });
    }
    if (result.accepted !== expectedAccepted) errors.push({ fixture: name, phase: "admission", expectedAccepted, issues: result.issues });
    const requiredCodes = expectedAccepted ? [] : expectedCodes[name];
    assert.ok(requiredCodes, `Missing expected rejection codes for ${name}`);
    const codesEqual = same([...new Set(result.issues.map(item => item.code))].sort(), [...requiredCodes].sort());
    if (!codesEqual) errors.push({ fixture: name, phase: "rejection-code", requiredCodes, observed: result.issues.map(item => item.code) });
    const observation = { name, directory, expectedAccepted, expectedCompilerAccepted, expectedBlockingCodes: requiredCodes,
        rejectionCodesMatched: codesEqual, commands, configurationHashes, admission: result,
        gateProvenance: reuse ? { kind: "retained-unchanged-fixture-gates", previousReportSha256: previousEvidence.sha256,
            retainedCommandsSha256: hash(JSON.stringify(commands)), sourceHashesUnchanged: true,
            originalConfigurationBytesVerified: true, toolIdentityUnchanged: true,
            explanation: "The original raw gate records are retained without rerunning. Owned source bytes match their original admission hashes; CONFIG.pkl/package.json still match their original generated or byte-copied contents, and exact command paths and Node identity match." }
            : { kind: "fresh-gates", commandsSha256: hash(JSON.stringify(commands)) } };
    if (expectedAccepted && result.accepted && commands.filter(item => item.command !== "lint").every(item => item.status === 0)) {
        try {
            observation.builtImports = numeric.verifyBuiltImports(directory, result);
            checkedProjects.set(name, checked);
            compiledProjects.set(name, await import(pathToFileURL(resolve(directory, "dist/probe/probe.js"))));
        } catch (error) { errors.push({ fixture: name, phase: "runtime-bridge", code: error.code ?? null, message: error.message }); }
    }
    observations.push(observation);
    console.log(JSON.stringify({ fixture: name, gateProvenance: observation.gateProvenance.kind, gates: commands.map(item => [item.command, item.status]), admitted: result.accepted, issues: result.issues.map(item => item.code) }));
}

const run = (fixture, name, label, args, expected) => {
    const checked = checkedProjects.get(fixture);
    if (!checked) { errors.push({ fixture, name, label, phase: "unavailable-admitted-build" }); return; }
    const ingressText = stringifyWire(args);
    try {
        const result = checked.runWireJson("src/probe/probe.ts", name, ingressText);
        assert.ok(frozen(result.input) && frozen(result.output));
        const compiled = compiledProjects.get(fixture)[name](...result.input);
        const compiledWire = encodeWire(compiled);
        const expectedWire = encodeWire(expected);
        const schemaSha256 = hash(JSON.stringify(result.schema));
        const sourceHashesSha256 = hash(JSON.stringify(result.sourceHashes));
        schemaLinks[schemaSha256] = result.schema;
        sourceHashLinks[sourceHashesSha256] = result.sourceHashes;
        const equal = same(result.outputWire, compiledWire) && same(result.outputWire, expectedWire);
        assert.ok(same(result.inputWire, encodeWire(result.input)) && same(result.outputWire, encodeWire(result.output)));
        calls.push({ fixture, name, label, ingressText, inputWire: result.inputWire,
            outputWire: result.outputWire, compiledWire, expectedWire, equal,
            decodedInputDeepFrozen: frozen(result.input), interpretedOutputDeepFrozen: frozen(result.output),
            branchTrace: result.branchTrace, steps: result.steps, entry: result.entry,
            schemaSha256, sourceHashesSha256 });
        if (!equal) errors.push({ fixture, name, label, phase: "numeric-correspondence" });
        return result.outputWire;
    } catch (error) {
        calls.push({ fixture, name, label, ingressText, status: "failed", code: error.code ?? null, message: error.message });
        errors.push({ fixture, name, label, phase: "runtime", code: error.code ?? null, message: error.message });
    }
};
const arithmetic = (name, label, args, expected) => run("accepted-arithmetic", name, label, args, expected);
const witnesses = [
    ["add", "decimal-rounding", [0.1, 0.2], 0.30000000000000004],
    ["subtract", "subtraction-rounding", [1, 0.9], 0.09999999999999998],
    ["multiply", "multiplication-rounding", [0.1, 0.2], 0.020000000000000004],
    ["divide", "fraction-one-third", [1, 3], 0.3333333333333333],
    ["add", "opposite-signed-zeros", [0, -0], 0],
    ["add", "two-negative-zeros", [-0, -0], -0],
    ["subtract", "negative-zero-minus-positive-zero", [-0, 0], -0],
    ["multiply", "negative-zero-times-positive", [-0, 3], -0],
    ["multiply", "negative-zero-times-negative", [-0, -1], 0],
    ["divide", "positive-zero-division", [1, 0], Infinity],
    ["divide", "negative-numerator-zero-division", [-1, 0], -Infinity],
    ["divide", "negative-zero-divisor", [1, -0], -Infinity],
    ["divide", "zero-divided-by-zero", [0, 0], NaN],
    ["divide", "preserved-negative-zero", [-0, 1], -0],
    ["negate", "negate-positive-zero", [0], -0],
    ["negate", "negate-negative-zero", [-0], 0],
    ["negate", "negate-infinity", [Infinity], -Infinity],
    ["subtract", "infinity-minus-infinity", [Infinity, Infinity], NaN],
    ["add", "opposite-infinities", [Infinity, -Infinity], NaN],
    ["multiply", "infinity-times-zero", [Infinity, 0], NaN],
    ["add", "nan-propagates", [NaN, 1], NaN],
    ["greater", "nan-unordered", [NaN, 0], false],
    ["atLeast", "nan-not-at-least", [NaN, 0], false],
    ["atMost", "nan-not-at-most", [NaN, 0], false],
    ["equal", "nan-not-self-equal", [NaN, NaN], false],
    ["different", "nan-self-different", [NaN, NaN], true],
    ["equal", "strict-equality-identifies-signed-zeros", [-0, 0], true],
    ["greater", "infinity-above-finite", [Infinity, Number.MAX_VALUE], true],
    ["atLeast", "signed-zeros-at-least", [-0, 0], true],
    ["nonnegative", "max-zero-canonicalizes-negative-zero", [-0], 0],
    ["nonnegative", "max-zero-nan-is-nan", [NaN], NaN],
    ["nonnegative", "max-zero-negative-infinity", [-Infinity], 0],
    ["nonnegative", "max-zero-positive-infinity", [Infinity], Infinity],
    ["add", "integer-rounding-at-two-power-53", [2 ** 53, 1], 2 ** 53],
    ["add", "next-representable-integer", [2 ** 53, 2], 2 ** 53 + 2],
    ["subtract", "finite-subtraction-overflow", [Number.MAX_VALUE, -Number.MAX_VALUE], Infinity],
    ["multiply", "finite-multiplication-overflow", [Number.MAX_VALUE, 2], Infinity],
    ["overflowDifference", "nan-from-finite-overflow-inputs", [Number.MAX_VALUE, 2], NaN],
    ["divide", "positive-subnormal-underflow", [Number.MIN_VALUE, 2], 0],
    ["divide", "negative-subnormal-underflow", [-Number.MIN_VALUE, 2], -0],
    ["add", "subnormal-addition", [Number.MIN_VALUE, Number.MIN_VALUE], 1e-323],
    ["multiply", "subnormal-multiplication", [Number.MIN_VALUE, 2], 1e-323],
    ["leftGrouped", "nonassociative-left", [1e16, -1e16, 1], 1],
    ["rightGrouped", "nonassociative-right", [1e16, -1e16, 1], 0],
];
for (const [name, label, args, expected] of witnesses) arithmetic(name, label, args, expected);
run("accepted-count-state", "advance", "count-and-bytes", [[0, 0], 1024], [1, 1024]);
run("accepted-count-state", "advance", "count-rounding-is-observable", [[2 ** 53, 0], 1], [2 ** 53, 1]);
run("accepted-count-state", "advance", "fractional-byte-domain-is-not-refined", [[1, 0.1], 0.2], [2, 0.30000000000000004]);
run("accepted-count-state", "advance", "finite-state-byte-overflow", [[0, Number.MAX_VALUE], Number.MAX_VALUE], [1, Infinity]);
run("accepted-progress", "progress", "normal-progress", [16, 32, 2], [0.5, 8, 16]);
run("accepted-progress", "progress", "zero-total-and-elapsed", [0, 0, 0], [NaN, 0, 0]);
run("accepted-progress", "progress", "progress-beyond-total", [12, 10, 2], [1.2, 6, 0]);
run("accepted-progress", "speed", "negative-elapsed-branch", [10, -2], 0);
run("accepted-progress", "progress", "nonfinite-progress", [Infinity, Infinity, 1], [NaN, Infinity, NaN]);
for (const [label, value] of [["fraction", 0.125], ["negative-zero", -0], ["nan", NaN], ["positive-infinity", Infinity], ["negative-infinity", -Infinity], ["subnormal", Number.MIN_VALUE]]) run("accepted-generic-number", "build", `generic-${label}`, [value], value);
run("accepted-generic-number", "divide", "generic-helper-negative-zero", [1, -0], -Infinity);
run("accepted-generic-number", "advance", "generic-operand-fraction", [0.25], 1.25);
run("accepted-generic-number", "advance", "generic-operand-rounding", [2 ** 53], 2 ** 53);
run("accepted-zero-literal", "build", "literal-zero-positive", [0], 0);
run("accepted-zero-literal", "build", "literal-zero-negative", [-0], -0);
run("accepted-zero-literal", "reciprocal", "literal-positive-zero-reciprocal", [0], Infinity);
run("accepted-zero-literal", "reciprocal", "literal-negative-zero-reciprocal", [-0], -Infinity);
run("accepted-zero-literal", "refined", "strict-zero-guard-accepts-negative-zero", [-0], -Infinity);
run("accepted-zero-literal", "refined", "strict-zero-guard-positive-zero", [0], Infinity);
run("accepted-zero-literal", "refined", "strict-zero-guard-nonzero", [0.5], 0.5);
run("accepted-fractional-literals", "build", "fractional-source-literals", [NaN], [1.25, -0.5, NaN]);

const controls = [];
const reject = (label, expectedCode, action, evidence = {}) => {
    try { action(); controls.push({ label, expectedCode, rejected: false, ...evidence }); errors.push({ phase: "control", label, expectedCode, actual: "returned" }); }
    catch (error) {
        const equal = (error.code ?? null) === expectedCode;
        controls.push({ label, expectedCode, rejected: true, code: error.code ?? null, message: error.message, equal, ...evidence });
        if (!equal) errors.push({ phase: "control", label, expectedCode, actual: error.code ?? null });
    }
};
const roundTrips = [
    ["number-special-values", [0, -0, NaN, Infinity, -Infinity, Number.MIN_VALUE, Number.MAX_VALUE]],
    ["tag-looking-arrays-are-data", [["number", "NaN"], ["tuple", []], ["null"], ["record", []]]],
    ["tag-looking-record-is-data", { tag: "number", value: "NaN", number: "-0", tuple: ["number", "Infinity"] }],
    ["nested-data-preserves-atoms", { values: [NaN, -0, { number: Infinity }], flag: true, absent: null }],
];
for (const [label, value] of roundTrips) {
    const ingressText = stringifyWire(value);
    const expectedWire = encodeWire(value);
    const decoded = parseWire(ingressText);
    const outputWire = encodeWire(decoded);
    const equal = same(expectedWire, outputWire) && frozen(decoded);
    controls.push({ label, ingressText, expectedWire, outputWire, decodedDeepFrozen: frozen(decoded), equal });
    if (!equal) errors.push({ phase: "control", label });
}
for (const atom of ["01", "1.0", "+0", "-0.0", "0e0", "1e+0", "", " 1", "nan", "1e309"]) {
    const ingressText = JSON.stringify(["number", atom]);
    reject(`noncanonical-number-${JSON.stringify(atom)}`, "WIRE_NUMBER", () => parseWire(ingressText), { ingressText });
}
for (const value of [["number", 0], ["number", null]]) {
    const ingressText = JSON.stringify(value);
    reject("nontext-number-atom", "WIRE_NUMBER", () => parseWire(ingressText), { ingressText });
}
for (const [label, value] of [["untagged-number", "1"], ["untagged-null", "null"], ["untagged-object", "{}"],
    ["untagged-empty-array", "[]"], ["unknown-tag", '["unknown",0]'], ["wrong-tag-arity", '["number","0",0]'],
    ["wrong-text-payload", '["text",0]'], ["duplicate-record-key", '["record",[["x",["number","1"]],["x",["number","2"]]]]'],
    ["prototype-record-key", '["record",[["__proto__",["null"]]]]'], ["malformed-json", "{"], ["bare-nan-json", "NaN"]]) {
    reject(label, "WIRE_GRAMMAR", () => parseWire(value), { ingressText: value });
}
let coercions = 0;
for (const [label, value] of [["number", 1], ["null", null], ["array", []], ["boxed-text", new String('["number","0"]')],
    ["coercible-object", { toString() { coercions += 1; return '["number","0"]'; } }]]) {
    reject(`nontext-ingress-${label}`, "WIRE_TEXT", () => parseWire(value), { hostShape: label });
}
assert.equal(coercions, 0);
controls.push({ label: "nontext-input-not-coerced", coercions, equal: coercions === 0 });
const zeroText = stringifyWire(0), negativeZeroText = stringifyWire(-0);
const signedZeroEqual = zeroText !== negativeZeroText && Object.is(parseWire(zeroText), 0) && Object.is(parseWire(negativeZeroText), -0);
controls.push({ label: "wire-preserves-distinct-signed-zero", zeroText, negativeZeroText, equal: signedZeroEqual });
if (!signedZeroEqual) errors.push({ phase: "control", label: "signed-zero" });
const oversizedText = " ".repeat(wire.NUMBER_WIRE_LIMITS.textCodeUnits) + stringifyWire(0);
reject("valid-wire-exceeds-text-resource-policy", "RESOURCE_LIMIT", () => parseWire(oversizedText), { ingressText: oversizedText });
let deepWire = ["number", "0"];
for (let depth = 0; depth <= wire.NUMBER_WIRE_LIMITS.dataDepth; depth += 1) deepWire = ["tuple", [deepWire]];
const deepText = JSON.stringify(deepWire);
reject("valid-wire-exceeds-depth-resource-policy", "RESOURCE_LIMIT", () => parseWire(deepText), { ingressText: deepText });
const literalChecked = checkedProjects.get("accepted-zero-literal");
const genericChecked = checkedProjects.get("accepted-generic-number");
if (genericChecked) {
    const sites = genericChecked.result.numericSites.filter(site => site.operandTypes.includes("N"));
    const constraintProven = sites.some(site => site.operandTypes.some((name, index) => name === "N" && site.constraints[index] === "number"));
    controls.push({ label: "generic-number-operand-has-number-constraint", sites, equal: constraintProven });
    if (!constraintProven) errors.push({ phase: "control", label: "generic-number-operand-has-number-constraint" });
    const ingressText = stringifyWire([0.25]);
    reject("generic-public-entry-remains-unresolved", null, () => genericChecked.runWireJson("src/probe/probe.ts", "increment", ingressText), { ingressText });
    const rejection = controls.at(-1);
    if (rejection.message !== "Public entry has an unresolved generic data schema") errors.push({ phase: "control", label: "generic-public-entry-rejection-reason", observed: rejection.message });
}
if (literalChecked) {
    const ingressText = stringifyWire([1]);
    reject("well-formed-wire-outside-literal-domain", "DATA_DOMAIN", () => literalChecked.runWireJson("src/probe/probe.ts", "build", ingressText), { ingressText });
    const schema = literalChecked.schema("src/probe/probe.ts", "build");
    const before = JSON.stringify(schema);
    let mutationRejected = false;
    try { schema.nodes.push({ kind: "never" }); } catch (error) { mutationRejected = error instanceof TypeError; }
    const equal = frozen(schema) && mutationRejected && before === JSON.stringify(schema);
    controls.push({ label: "schema-deeply-immutable", schemaSha256: hash(before), mutationRejected, deepFrozen: frozen(schema), equal });
    if (!equal) errors.push({ phase: "control", label: "schema-deeply-immutable" });
}
for (const project of observations) for (const item of project.admission.sourceHashes) assert.equal(fileHash(resolve(project.directory, item.file)), item.sha256);
const identityAfter = checkedFiles.map(path => ({ path, sha256: fileHash(resolve(root, path)) }));
assert.ok(same(identityBefore, identityAfter), "Checker, codec, base, runtime bridge or harness changed during the run");
const patchPath = resolve(base, "base-delta.patch");
const applyExactPatch = (source, patch) => {
    assert.ok(source.endsWith("\n"));
    const input = source.slice(0, -1).split("\n");
    const lines = patch.trimEnd().split("\n");
    assert.ok(lines[0].startsWith("--- pure-adt-checker.mjs\t"));
    assert.ok(lines[1].startsWith("+++ pure-adt-number.mjs\t"));
    const output = [];
    let cursor = 0;
    for (let index = 2; index < lines.length;) {
        const match = lines[index++].match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
        assert.ok(match, "Expected a unified-diff hunk");
        const oldStart = Number(match[1]) - 1;
        while (cursor < oldStart) output.push(input[cursor++]);
        assert.equal(output.length, Number(match[3]) - 1);
        let removed = 0, added = 0;
        while (index < lines.length && !lines[index].startsWith("@@")) {
            const line = lines[index++], prefix = line[0], content = line.slice(1);
            assert.ok([" ", "+", "-"].includes(prefix), "Unsupported patch line");
            if (prefix !== "+") { assert.equal(input[cursor++], content); removed += 1; }
            if (prefix !== "-") { output.push(content); added += 1; }
        }
        assert.equal(removed, Number(match[2] ?? 1));
        assert.equal(added, Number(match[4] ?? 1));
    }
    output.push(...input.slice(cursor));
    return output.join("\n") + "\n";
};
const reconstructed = applyExactPatch(readFileSync(resolve(root, "pure-adt-checker.mjs"), "utf8"), readFileSync(patchPath, "utf8"));
assert.equal(hash(reconstructed), fileHash(resolve(root, "pure-adt-number.mjs")), "Frozen base plus retained delta must exactly reconstruct the executed numeric checker");
const lintClassifications = observations.filter(project => project.expectedAccepted).map(project => {
    const lint = project.commands.find(command => command.command === "lint");
    const diagnostics = (lint.stdout + lint.stderr).split("\n").flatMap(line => {
        const match = line.match(/^(.+\.tsx?):(\d+) (.+)$/);
        if (!match) return [];
        const message = match[3];
        const category = message.includes("bare keyword annotation") ? "broad-number-binding-witness-policy"
            : message.includes("constant sits at a wide scalar position") ? "numeric-literal-refinement-policy"
            : message.includes("unquantified arrow alias") ? "signature-correlation-policy"
            : message.includes("type parameter correlates nothing") || message.includes("two aliases share one canonical form") ? "intentional-generic-constraint-and-closed-entry-control"
            : "routine-or-unclassified";
        return [{ file: match[1], line: Number(match[2]), message, category }];
    });
    return { fixture: project.name, lintExit: lint.status, diagnostics,
        routineOrUnclassifiedCount: diagnostics.filter(item => item.category === "routine-or-unclassified").length };
});
const report = {
    schemaVersion: 1, recordedAt: new Date().toISOString(), status: errors.length ? "failed" : "passed",
    identity: { before: identityBefore, after: identityAfter, unchanged: true,
        baseSha256: numeric.NUMBER_CHECKER_BASE_SHA256, checkerVersion: numeric.NUMBER_CHECKER_VERSION,
        wireVersion: wire.NUMBER_WIRE_VERSION,
        baseDeltaPatch: { path: patchPath, sha256: fileHash(patchPath), reconstructedSha256: hash(reconstructed), exactReconstruction: true } },
    runtime: { node: process.execPath, version: process.version,
        commands: Object.fromEntries(["check", "build", "lint", "linter-ts"].map(name => [name, commandPath(name)])) },
    summary: { fixtures: observations.length, admittedFixtures: observations.filter(item => item.admission.accepted).length,
        runtimeCalls: calls.length, equalRuntimeCalls: calls.filter(item => item.equal).length,
        controls: controls.length, failures: errors.length,
        frozenCompatibilityCases: compatibility.length, matchingFrozenCompatibilityCases: compatibility.filter(item => item.equal).length,
        freshGateFixtures: observations.filter(item => item.gateProvenance.kind === "fresh-gates").length,
        retainedGateFixtures: observations.filter(item => item.gateProvenance.kind === "retained-unchanged-fixture-gates").length,
        nonassociativityObserved: !same(calls.find(item => item.label === "nonassociative-left")?.outputWire, calls.find(item => item.label === "nonassociative-right")?.outputWire) },
    inputDiscipline: "All runtime calls use universal tagged JSON ingress and pass the exact frozen runWireJson.input to emitted TypeScript. Only inputWire/outputWire/compiledWire are persisted; native Number observations are never passed through ordinary JSON serialization.",
    numericSemantics: "ECMAScript primitive binary64 Number operators in source order, with signed zero, NaN, infinities, rounding, overflow and underflow retained. NaN payload bits are outside the observation.",
    fixtures: observations, calls, schemaLinks, sourceHashLinks, controls, compatibility,
    positiveLintClassification: lintClassifications,
    lintInterpretation: "Routine tuple-domain naming, withdrawn readonly spelling, grouped-operation ANF and single-return wrapper noise were corrected. Remaining diagnostics are classified against truthful broad-number signatures; no witness alias, fake refinement or dummy carrier was added. The generic arithmetic and closed-entry duplication is an intentional constraint-checking test, not a claim that the generic quantifier is required by this arithmetic operation.",
    reusedFixtureProvenance: provenance, errors,
    limitations: ["Finite source-linked execution witnesses, not a universal TypeScript or IEEE754 soundness proof.",
        "Primitive Number arithmetic is admitted; coercible strings/objects, boxed numbers, any/unknown operands, arbitrary host methods, mutable state and native Promise behavior remain rejected.",
        "Numeric value support does not establish natural-number count, integral-byte, nonnegative-time or bounded-progress invariants; those require separate domain specifications.",
        "No algebraic reassociation is justified: the order nonassociativity control records different results for different source groupings.",
        "Universal tags distinguish wire representation from ordinary data that happens to look like a tag. encodeWire/stringifyWire are used only on admitted results and harness-owned plain data; parseWire primitive text is the ingress boundary.",
        "Resource exhaustion remains distinct from data-schema nonmembership. The bounded executable API does not accept every finite mathematical datum.",
        "Official check/build, research admission and production lint are reported independently. No production-linter compatibility is inferred.",
        "The unknown-arithmetic fixture is intentionally rejected by official compilation as well as research admission; other negative fixtures are intended to isolate research-grammar rejection after compilation."]
};
writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ result: target, sha256: fileHash(target), ...report.summary, status: report.status }));
if (errors.length) process.exitCode = 1;
