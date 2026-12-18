import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectProject, verifyBuiltImports } from "./pure-ts-checker.mjs";
import { admit, normalize } from "./pure-programs.mjs";

// One measured source-to-source rule, not a general optimizer:
// private write(input); read; return(read) => (input,state) => [input,input].
// Lowering uses AST/binder provenance, never builder execution. Once the output
// is generated, admitted compiled origin code runs only for parity verification.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "cases/49-pure-state-lowering");
const origin = join(root, "origin");
const fixedRoot = join(root, "fixed-interface");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const sourceSlot = Symbol("source parameter provenance");
const specification = { allowed: ["counter.write", "counter.read"], result: "Int", inputs: {} };
const canonicalInteger = /^(0|-?[1-9][0-9]*)$/;
const copy = (value) => JSON.parse(JSON.stringify(value));
const sourceHash = (path) => hash(readFileSync(path));
const dependencies = ["pure-state-lowering.mjs", "pure-ts-checker.mjs", "pure-programs.mjs"];
const initialDependencyHashes = Object.fromEntries(dependencies.map((file) => [file, sourceHash(join(here, file))]));
const command = (cwd, name) => {
    const output = spawnSync(name, [], { cwd, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    return { command: name, directory: relative(here, cwd), exitCode: output.status,
        signal: output.signal, stdout: output.stdout, stderr: output.stderr };
};
function decode(node, arguments_) {
    if (node.kind === "literal") return node.value;
    if (node.kind === "parameter") {
        assert.equal(node.index, 0, "This rule admits one source argument");
        return arguments_ ? arguments_[node.index] : { [sourceSlot]: node.index };
    }
    if (node.kind === "array") return node.items.map((item) => decode(item, arguments_));
    if (node.kind === "record") return Object.fromEntries(node.entries.map(({ key, value }) => [key, decode(value, arguments_)]));
    throw new Error(`Unsupported extracted template node: ${node.kind}`);
}
function requireFields(value, names) {
    assert.ok(value && typeof value === "object");
    assert.deepEqual(Object.keys(value).sort(), [...names].sort(), "Outside the measured lowering rule");
}
function refuseUnsupported(plan) {
    if (!plan || typeof plan !== "object") return;
    if (plan.kind === "perform" && plan.resource !== "counter") {
        throw new Error("Residual external request cannot be erased by private-state lowering");
    }
    if (plan.kind === "primitive") throw new Error("Primitive unsupported by this bounded lowering rule");
    for (const value of Object.values(plan)) refuseUnsupported(value);
}
function lower(template) {
    assert.equal(template.kind, "pure-ts-template");
    assert.equal(template.parameters.length, 1);
    const domains = template.parameters[0];
    assert.ok(domains.length > 0);
    for (const domain of domains) {
        assert.equal(domain.kind, "string");
        assert.equal(domain.exact, true, "Broad strings include invalid Int encodings");
        assert.ok(canonicalInteger.test(domain.value), "Input must be a canonical integer string");
    }
    const values = domains.map((domain) => domain.value);
    assert.equal(new Set(values).size, values.length);
    const plan = decode(template.body);
    refuseUnsupported(plan);
    // Independent operation/type admission is checked over every input in the
    // declared finite domain, not a convenient representative sample.
    for (const value of values) admit(JSON.stringify(decode(template.body, [value])), JSON.stringify(specification));
    requireFields(plan, ["kind", "resource", "operation", "input", "bind", "next"]);
    assert.equal(plan.kind, "perform");
    assert.equal(plan.resource, "counter");
    assert.equal(plan.operation, "write");
    requireFields(plan.input, ["kind", "value"]);
    assert.equal(plan.input.kind, "literal");
    requireFields(plan.input.value, ["tag", "value"]);
    assert.equal(plan.input.value.tag, "Int");
    assert.equal(plan.input.value.value[sourceSlot], 0, "Write must use the source argument by provenance");
    const read = plan.next;
    requireFields(read, ["kind", "resource", "operation", "input", "bind", "next"]);
    assert.equal(read.kind, "perform");
    assert.equal(read.resource, "counter");
    assert.equal(read.operation, "read");
    assert.deepEqual(read.input, { kind: "literal", value: { tag: "Unit" } });
    requireFields(read.next, ["kind", "value"]);
    assert.equal(read.next.kind, "return");
    assert.deepEqual(read.next.value, { kind: "ref", name: read.bind });
    return {
        kind: "pure-state-transition",
        inputDomain: values,
        initialStateDomain: values,
        result: { kind: "input", index: 0 },
        finalState: { kind: "input", index: 0 },
        erasedOperations: ["counter.write", "counter.read"],
        fixedInterface: ["input", "initialState"],
        specializedInterface: ["input"],
        projectedAway: [{ parameter: "initialState", reason: "An unconditional write replaces the entire private state before the first read; there is no external operation or observer in the matched sequence." }],
    };
}

const originCommands = ["check", "build", "lint"].map((name) => command(origin, name));
for (const gate of originCommands.slice(0, 2)) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const checked = inspectProject(origin);
assert.equal(checked.result.accepted, true, JSON.stringify(checked.result.issues));
const originBuiltImports = verifyBuiltImports(origin, checked.result);
const template = checked.extractTemplate("src/probe/probe.ts", "build");
const lowered = lower(template);
const generatedDirectory = join(root, "src/lowered");
mkdirSync(generatedDirectory, { recursive: true });
const generatedTypes = `type TInteger =\n${lowered.inputDomain.map((value) => `    | ${JSON.stringify(value)}`).join("\n")};\n\ntype TInput<I extends TInteger> = [I];\ntype TOutput<I extends TInteger> = [I, I];\ntype TLower = <I extends TInteger>(...args: TInput<I>) => TOutput<I>;\n\nexport type { TInteger, TInput, TOutput, TLower };\n`;
const fixedTypes = generatedTypes.replace("type TInput<I extends TInteger> = [I];", "type TInput<I extends TInteger> = [I, TInteger];");
const generatedSource = 'import type { TLower } from "./lowered.types.ts";\n\nconst lowerState: TLower = (...args) => [args[0], args[0]];\n\nexport { lowerState };\n';
mkdirSync(join(fixedRoot, "src/lowered"), { recursive: true });
writeFileSync(join(fixedRoot, "src/lowered/lowered.types.ts"), fixedTypes);
writeFileSync(join(fixedRoot, "src/lowered/lowered.ts"), generatedSource);
const fixedCommands = ["check", "build", "lint"].map((name) => command(fixedRoot, name));
for (const gate of fixedCommands.slice(0, 2)) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const fixedAdmission = inspectProject(fixedRoot);
assert.equal(fixedAdmission.result.accepted, true, JSON.stringify(fixedAdmission.result.issues));
const fixedBuiltImports = verifyBuiltImports(fixedRoot, fixedAdmission.result);
const fixedGenerated = await import(pathToFileURL(join(fixedRoot, "dist/lowered/lowered.js")).href);
writeFileSync(join(generatedDirectory, "lowered.types.ts"), generatedTypes);
writeFileSync(join(generatedDirectory, "lowered.ts"), generatedSource);
const generatedCommands = ["check", "build", "lint"].map((name) => command(root, name));
for (const gate of generatedCommands.slice(0, 2)) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const generatedAdmission = inspectProject(root);
assert.equal(generatedAdmission.result.accepted, true, JSON.stringify(generatedAdmission.result.issues));
const generatedBuiltImports = verifyBuiltImports(root, generatedAdmission.result);
const generated = await import(pathToFileURL(join(root, "dist/lowered/lowered.js")).href);
const compiledOrigin = await import(pathToFileURL(join(origin, "dist/probe/probe.js")).href);
const witnesses = [];
const originParity = [];
for (const input of lowered.inputDomain) {
    const extracted = checked.extract("src/probe/probe.ts", "build", [input]);
    assert.deepEqual(extracted, decode(template.body, [input]), "Concrete and symbolic AST extraction must agree");
    const builtData = compiledOrigin.build(input);
    assert.equal(JSON.stringify(builtData), JSON.stringify(extracted), "Compiled origin and AST extraction must agree at the JSON data boundary");
    originParity.push({ input, extractedSha256: hash(JSON.stringify(extracted)), builtSha256: hash(JSON.stringify(builtData)), matches: true });
    for (const initial of lowered.initialStateDomain) {
        const initialState = { counter: { tag: "Int", value: initial } };
        const model = normalize(JSON.stringify(builtData), JSON.stringify(specification), JSON.stringify(initialState));
        const actual = generated.lowerState(input);
        const fixedActual = fixedGenerated.lowerState(input, initial);
        assert.equal(model.outcome, "returned");
        assert.deepEqual(model.externalTrace, []);
        assert.deepEqual(model.initialState, initialState);
        assert.deepEqual(actual, [model.result.value, model.finalState.counter.value]);
        assert.deepEqual(fixedActual, actual);
        witnesses.push({ input, initialState: initial, generatedResult: actual[0], generatedFinalState: actual[1], specializedMatchesModel: true, fixedInterfaceMatchesModel: true });
    }
}

const rejectedInputs = ["", "01", "-0", "+1", " 1", "1.0", "3", "NaN"];
for (const input of rejectedInputs) {
    assert.throws(() => checked.extract("src/probe/probe.ts", "build", [input]), (error) => error.code === "INPUT_TYPE");
    assert.throws(() => generatedAdmission.extract("src/lowered/lowered.ts", "lowerState", [input]), (error) => error.code === "INPUT_TYPE");
    assert.throws(() => fixedAdmission.extract("src/lowered/lowered.ts", "lowerState", ["0", input]), (error) => error.code === "INPUT_TYPE");
}
assert.throws(() => generatedAdmission.extract("src/lowered/lowered.ts", "lowerState", ["0", "0"]), (error) => error.code === "CALL_ARITY");
function encode(value) {
    if (value === null || typeof value !== "object") return { kind: "literal", value };
    if (Array.isArray(value)) return { kind: "array", items: value.map(encode) };
    return { kind: "record", entries: Object.entries(value).map(([key, item]) => ({ key, value: encode(item) })) };
}
const externalPlan = { kind: "perform", resource: "source", operation: "read", input: { kind: "literal", value: { tag: "Unit" } }, bind: "reply", next: { kind: "return", value: { kind: "ref", name: "reply" } } };
admit(JSON.stringify(externalPlan), JSON.stringify({ allowed: ["source.read"], result: "Int", inputs: {} }));
assert.throws(() => lower({ ...template, body: encode(externalPlan) }), /Residual external request/);
const observerPlan = decode(template.body, ["7"]);
observerPlan.next = { kind: "perform", resource: "audit", operation: "emit", input: { kind: "literal", value: { tag: "Text", value: "interleaved observer" } }, bind: "logged", next: observerPlan.next };
admit(JSON.stringify(observerPlan), JSON.stringify({ allowed: ["counter.write", "counter.read", "audit.emit"], result: "Int", inputs: {} }));
assert.throws(() => lower({ ...template, body: encode(observerPlan) }), /Residual external request/);
const primitivePlan = { kind: "return", value: { kind: "primitive", name: "add", args: [
    { kind: "literal", value: { tag: "Int", value: "2" } },
    { kind: "literal", value: { tag: "Int", value: "3" } },
] } };
admit(JSON.stringify(primitivePlan), JSON.stringify({ allowed: [], result: "Int", inputs: {} }));
assert.throws(() => lower({ ...template, body: encode(primitivePlan) }), /Primitive unsupported/);
const constantWritePlan = decode(template.body, ["7"]);
assert.throws(() => lower({ ...template, body: encode(constantWritePlan) }), /Write must use the source argument by provenance/);
for (const [file, before] of Object.entries(initialDependencyHashes)) assert.equal(sourceHash(join(here, file)), before, `Dependency changed during run: ${file}`);
for (const source of checked.result.sourceHashes) assert.equal(sourceHash(join(origin, source.file)), source.sha256, "Origin changed during run");
const result = {
    schemaVersion: 1,
    source: "pure-state-lowering.mjs",
    command: "nix develop path:. --command node pure-state-lowering.mjs",
    nodeVersion: process.version,
    scope: "One source-to-source lowering of an admitted finite-domain TypeScript builder into an ordinary pure state-transition function, derived without executing the builder and then checked against compiled origin data.",
    dependencyHashes: initialDependencyHashes,
    origin: { directory: relative(here, origin), commands: originCommands, admission: checked.result, builtImports: originBuiltImports },
    ir: { template, templateSha256: hash(JSON.stringify(template)), lowered, loweredSha256: hash(JSON.stringify(lowered)) },
    generated: {
        source: generatedSource, types: generatedTypes,
        files: ["src/lowered/lowered.ts", "src/lowered/lowered.types.ts", "dist/lowered/lowered.js"].map((file) => ({ file, sha256: sourceHash(join(root, file)) })),
        commands: generatedCommands,
        admission: generatedAdmission.result,
        builtImports: generatedBuiltImports,
    },
    fixedInterfaceControl: {
        source: generatedSource, types: fixedTypes,
        files: ["src/lowered/lowered.ts", "src/lowered/lowered.types.ts", "dist/lowered/lowered.js"].map((file) => ({ file, sha256: sourceHash(join(fixedRoot, file)) })),
        commands: fixedCommands,
        admission: fixedAdmission.result,
        builtImports: fixedBuiltImports,
    },
    comparison: { inputCount: lowered.inputDomain.length, initialStateCount: lowered.initialStateDomain.length, comparedPairs: witnesses.length, exhaustiveOverDeclaredFiniteDomains: true, originParity, witnesses },
    rejectControls: { outOfDomainInputs: rejectedInputs, checkedAt: ["origin argument", "specialized input", "fixed-interface initial state"], specializedExtraArgument: "rejected by source extraction", residualExternalRequest: "rejected", interleavedExternalObserver: "rejected", unsupportedPrimitive: "rejected", constantWriteWithoutInputProvenance: "rejected" },
    claims: [
        "Lowering derives from the admitted symbolic AST template before builder execution. After output generation, compiled origin execution is used only to verify JSON parity over every declared input.",
        "Every declared source input and generated initial-state value is a canonical integer string; no JS number arithmetic or floating-point conversion occurs.",
        "All 11 compiled origin outputs equal concrete AST extraction and symbolic template instantiation. Those exact compiled JSON outputs feed the core, and all 121 input/state pairs compare both compiled generated functions to its result and final state.",
        "The output has one pure function and scalar tuple data; it has no Program descriptor, continuation, effect dispatcher, host write, or external call.",
        "The fixed-interface control retains initial state and records the current lint dead-slot finding. The specialized function removes that parameter because the matched unconditional write establishes initial-state independence; both result and final state remain observed.",
        "This rule applies to an isolated private store and observes result plus final state. It does not erase externally observable writes, concurrent observers, external requests, or primitive computations.",
        "The observation boundary includes result, final explicit state, and external trace, with the supplied initial state retained for comparison. The core's stateTransitions diagnostic log is excluded; if private transition events were contract observations, this rewrite would be invalid.",
        "Permission alone is not the optimization criterion: the checked operation sequence and private-state semantics justify this particular elimination.",
    ],
    limits: [
        "This is one bounded measured lowering rule, not a complete normal form, globally minimal implementation, arbitrary TypeScript equivalence proof, or installed linter transformation.",
        "The compiler, AST extractor, type-domain queries, lowering matcher, JSON core, and generated-module loader remain trusted implementations.",
        "The emitted JavaScript can be called with invalid strings by bypassing TypeScript. Equivalence is claimed only for the declared finite typed domains, whose membership is preserved in extraction.",
        "The initial-state domain is deliberately restricted to the same explicit 11-member union in the fixed-interface control and comparison boundary. This is not an exhaustive comparison over every canonical integer state accepted by the more general core.",
        "Current production lint results are recorded independently from compiler success and research-checker admission; no lint rejection is suppressed.",
    ],
    passed: witnesses.length,
    failed: 0,
};
writeFileSync(join(here, "pure-state-lowering-results.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ comparedPairs: witnesses.length, originLint: originCommands[2].exitCode, fixedInterfaceLint: fixedCommands[2].exitCode, specializedLint: generatedCommands[2].exitCode, sourceSha256: initialDependencyHashes["pure-state-lowering.mjs"] }));
