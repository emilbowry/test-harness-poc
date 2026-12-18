import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectProject, verifyBuiltImports } from "./pure-ts-checker.mjs";
import { admit, normalize } from "./pure-programs.mjs";

// Finite refinement against an independently stored protocol automaton.
// Behavioural decisions inspect interpreted observations, never fixture names
// or candidate source shapes. External operations remain inert requests.
const here = dirname(fileURLToPath(import.meta.url));
const directory = join(here, "cases/52-protocol-refinement");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const copy = (value) => JSON.parse(JSON.stringify(value));
const stable = (value) => JSON.stringify(value && typeof value === "object"
    ? Array.isArray(value) ? value.map((item) => JSON.parse(stable(item)))
        : Object.fromEntries(Object.keys(value).sort().map((key) => [key, JSON.parse(stable(value[key]))]))
    : value);
const equal = (left, right) => stable(left) === stable(right);
const deepFreeze = (value) => {
    if (value && typeof value === "object") {
        for (const item of Object.values(value)) deepFreeze(item);
        Object.freeze(value);
    }
    return value;
};
const dependencies = ["protocol-refinement.mjs", "pure-ts-checker.mjs", "pure-programs.mjs", "pure-programs-results.json"];
const dependencyHashes = Object.fromEntries(dependencies.map((file) => [file, hash(readFileSync(join(here, file)))]));
const contractPath = join(directory, "contract.json");
const contractBytes = readFileSync(contractPath);
const contractHash = hash(contractBytes);
const specification = deepFreeze(JSON.parse(contractBytes));
const modelManifest = JSON.parse(readFileSync(join(here, "pure-programs-results.json")));
assert.equal(modelManifest.sourceSha256, dependencyHashes["pure-programs.mjs"], "Registry evidence must match the current core source");
const registry = modelManifest.registry;
const canonicalInteger = /^(0|-?[1-9][0-9]*)$/;

function invalid(message) {
    const error = new Error(message);
    error.code = "INVALID_SPECIFICATION";
    throw error;
}
function requireCondition(condition, message) {
    if (!condition) invalid(message);
}
function exactFields(value, fields) {
    requireCondition(value && typeof value === "object" && !Array.isArray(value), "Expected contract record");
    requireCondition(equal(Object.keys(value).sort(), [...fields].sort()), "Unknown or missing contract field");
}
function valueType(value) {
    requireCondition(value && ["Unit", "Int", "Text", "Bool"].includes(value.tag), "Unknown contract value type");
    exactFields(value, value.tag === "Unit" ? ["tag"] : ["tag", "value"]);
    if (value.tag === "Int") requireCondition(typeof value.value === "string" && canonicalInteger.test(value.value), "Noncanonical contract Int");
    if (value.tag === "Text") requireCondition(typeof value.value === "string", "Text requires string");
    if (value.tag === "Bool") requireCondition(typeof value.value === "boolean", "Bool requires boolean");
    return value.tag;
}
function expected(expression, context) {
    if (expression.kind === "literal") {
        exactFields(expression, ["kind", "value"]);
        valueType(expression.value);
        return expression.value;
    }
    if (expression.kind === "input-integer") {
        exactFields(expression, ["kind", "slot"]);
        requireCondition(expression.slot === 0, "Only declared input slot zero exists");
        return { tag: "Int", value: context.input };
    }
    if (expression.kind === "initial-state") {
        exactFields(expression, ["kind"]);
        return context.initialState;
    }
    invalid("Unknown contract observation expression");
}
function wholeType(type) {
    if (type === "Unit") return [{ tag: "Unit" }];
    if (type === "Bool") return [{ tag: "Bool", value: false }, { tag: "Bool", value: true }];
    return null;
}
function validateContract(candidate) {
    try {
        exactFields(candidate, ["schemaVersion", "id", "inputDomain", "initialStateDomain", "corePermission", "operationContracts", "completion", "entry", "states"]);
        requireCondition(candidate.schemaVersion === 1 && typeof candidate.id === "string", "Unknown contract schema");
        requireCondition(candidate.completion === "return-required-after-protocol", "Unknown completion obligation");
        requireCondition(Array.isArray(candidate.inputDomain) && candidate.inputDomain.length > 0, "Explicit nonempty input domain required");
        requireCondition(candidate.inputDomain.every((value) => typeof value === "string" && canonicalInteger.test(value)), "Input domain must contain canonical integer strings");
        requireCondition(new Set(candidate.inputDomain).size === candidate.inputDomain.length, "Duplicate input-domain member");
        requireCondition(Array.isArray(candidate.initialStateDomain) && candidate.initialStateDomain.length > 0, "Explicit nonempty initial-state domain required");
        for (const state of candidate.initialStateDomain) {
            exactFields(state, ["counter"]);
            requireCondition(valueType(state.counter) === "Int", "Counter state requires Int");
        }
        requireCondition(new Set(candidate.initialStateDomain.map(stable)).size === candidate.initialStateDomain.length, "Duplicate initial-state member");
        admit(JSON.stringify({ kind: "return", value: { kind: "literal", value: { tag: "Int", value: "0" } } }), JSON.stringify(candidate.corePermission));
        requireCondition(equal(candidate.corePermission.inputs, {}), "Protocol context uses source inputs, not additional core environment bindings");
        requireCondition(Array.isArray(candidate.operationContracts), "Operation contracts required");
        const operationContracts = new Map();
        const insufficient = [];
        for (const operation of candidate.operationContracts) {
            exactFields(operation, ["operation", "inputType", "replyType", "mayFail", "eventuallyReplies"]);
            requireCondition(!operationContracts.has(operation.operation), "Duplicate operation contract");
            requireCondition(Object.hasOwn(registry, operation.operation), "Operation absent from the sealed core registry");
            requireCondition(registry[operation.operation].input === operation.inputType && registry[operation.operation].result === operation.replyType, "Operation contract differs from the current core registry");
            requireCondition(typeof operation.mayFail === "boolean" && typeof operation.eventuallyReplies === "boolean", "Explicit failure/progress assumptions required");
            if (operation.mayFail) insufficient.push("Operation failures are not represented by this finite normal-reply protocol");
            if (!operation.eventuallyReplies) insufficient.push("No environmental eventual-reply premise: completion cannot be established");
            operationContracts.set(operation.operation, operation);
        }
        requireCondition(Array.isArray(candidate.states) && candidate.states.length > 0, "Protocol states required");
        const states = new Map();
        for (const state of candidate.states) {
            requireCondition(typeof state.id === "string" && !states.has(state.id), "Duplicate or invalid state identifier");
            states.set(state.id, state);
        }
        requireCondition(states.has(candidate.entry), "Undeclared entry state");
        for (const state of states.values()) {
            if (state.kind === "request") {
                exactFields(state, ["id", "kind", "operation", "input", "replyCoverage", "transitions"]);
                requireCondition(operationContracts.has(state.operation), "Request lacks independent operation contract");
                requireCondition(candidate.corePermission.allowed.includes(state.operation), "Protocol requests an unpermitted operation");
                requireCondition(["entire-declared-type", "partial"].includes(state.replyCoverage), "Unknown reply-coverage claim");
                requireCondition(Array.isArray(state.transitions), "Reply transitions required");
                const seenReplies = new Set();
                for (const transition of state.transitions) {
                    exactFields(transition, ["reply", "next"]);
                    requireCondition(valueType(transition.reply) === operationContracts.get(state.operation).replyType, "Transition reply has wrong declared type");
                    requireCondition(!seenReplies.has(stable(transition.reply)), "Duplicate reply transition");
                    seenReplies.add(stable(transition.reply));
                    requireCondition(states.has(transition.next), "Transition targets undeclared state");
                }
                if (state.replyCoverage === "partial") insufficient.push(`Reply coverage is explicitly partial at ${state.id}`);
                else {
                    const domain = wholeType(operationContracts.get(state.operation).replyType);
                    requireCondition(domain !== null, "Cannot claim exhaustive finite coverage of an infinite reply type");
                    requireCondition(equal([...seenReplies].sort(), domain.map(stable).sort()), "Reply transitions do not exhaust the declared response type");
                }
            } else if (state.kind === "return") exactFields(state, ["id", "kind", "result", "finalState"]);
            else invalid("Unknown protocol state kind");
        }
        // This bounded checker supports finite acyclic protocol traces. Cyclic
        // contracts are not silently truncated into successful finite proofs.
        const active = new Set();
        const visited = new Set();
        let cyclic = false;
        const visit = (id) => {
            if (active.has(id)) { cyclic = true; return; }
            if (visited.has(id)) return;
            active.add(id);
            const state = states.get(id);
            for (const edge of state.transitions ?? []) visit(edge.next);
            active.delete(id);
            visited.add(id);
        };
        visit(candidate.entry);
        if (cyclic) insufficient.push("Cyclic protocol requires an additional progress argument outside this checker");
        requireCondition(visited.size === states.size, "Unreachable contract state leaves a redundant ambiguous specification surface");
        for (const input of candidate.inputDomain) for (const initialState of candidate.initialStateDomain) {
            const context = { input, initialState };
            for (const state of states.values()) {
                if (state.kind === "request") requireCondition(valueType(expected(state.input, context)) === registry[state.operation].input, "Expected request input has wrong operation type");
                else {
                    requireCondition(valueType(expected(state.result, context)) === candidate.corePermission.result, "Expected terminal result has wrong type");
                    const finalState = expected(state.finalState, context);
                    exactFields(finalState, ["counter"]);
                    requireCondition(valueType(finalState.counter) === "Int", "Expected final state requires Int");
                }
            }
        }
        return insufficient.length ? { status: "unknown", reasons: insufficient } : { status: "valid", states, operationContracts };
    } catch (error) {
        return { status: "invalid-specification", reason: error.message };
    }
}

function refine(plan, candidate, input, initialState) {
    const validation = validateContract(candidate);
    if (validation.status !== "valid") return validation;
    try { admit(JSON.stringify(plan), JSON.stringify(candidate.corePermission)); }
    catch (error) { return { status: "rejected-plan", reason: error.message }; }
    const { states } = validation;
    const observations = [];
    function follow(stateId, transcript) {
        const state = states.get(stateId);
        const actual = normalize(JSON.stringify(plan), JSON.stringify(candidate.corePermission), JSON.stringify(initialState), "{}", JSON.stringify(transcript));
        const observation = { state: stateId, suppliedReplies: copy(transcript), actual: copy(actual) };
        observations.push(observation);
        if (state.kind === "return") {
            if (actual.outcome !== "returned") return { status: "refuted", obligation: "required-completion", expected: "return", actual: actual.request, at: stateId };
            const result = expected(state.result, { input, initialState });
            const finalState = expected(state.finalState, { input, initialState });
            if (!equal(actual.result, result)) return { status: "refuted", obligation: "result", expected: result, actual: actual.result, at: stateId };
            if (!equal(actual.finalState, finalState)) return { status: "refuted", obligation: "final-state", expected: finalState, actual: actual.finalState, at: stateId };
            return { status: "verified" };
        }
        const request = { operation: state.operation, input: expected(state.input, { input, initialState }), resultType: registry[state.operation].result };
        if (actual.outcome !== "suspended") return { status: "refuted", obligation: "required-request", expected: request, actual: { outcome: actual.outcome, result: actual.result }, at: stateId };
        if (!equal(actual.request, request)) return { status: "refuted", obligation: "request-identity-and-payload", expected: request, actual: actual.request, at: stateId };
        for (const transition of state.transitions) {
            const descendant = follow(transition.next, [...transcript, { operation: state.operation, value: transition.reply }]);
            if (descendant.status !== "verified") return descendant;
        }
        return { status: "verified" };
    }
    return { ...follow(candidate.entry, []), observations };
}

const validation = validateContract(specification);
assert.equal(validation.status, "valid", JSON.stringify(validation));
const commands = ["check", "build", "lint"].map((command) => {
    const run = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    return { command, exitCode: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr };
});
for (const gate of commands.slice(0, 2)) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const checked = inspectProject(directory);
assert.equal(checked.result.accepted, true, JSON.stringify(checked.result.issues));
const builtImports = verifyBuiltImports(directory, checked.result);
const compiled = await import(pathToFileURL(join(directory, "dist/probe/probe.js")).href);
const results = [];
for (const definition of checked.result.functions) {
    const template = checked.extractTemplate(definition.file, definition.name);
    assert.equal(template.parameters.length, 1);
    assert.ok(template.parameters[0].every((domain) => domain.kind === "string" && domain.exact));
    assert.deepEqual(template.parameters[0].map((domain) => domain.value).sort(), [...specification.inputDomain].sort(), "Candidate domain must equal independently declared coverage");
    const cases = [];
    for (const input of specification.inputDomain) {
        const extracted = checked.extract(definition.file, definition.name, [input]);
        const built = compiled[definition.name](input);
        assert.equal(JSON.stringify(built), JSON.stringify(extracted), "Compiled builder data differs from AST extraction");
        admit(JSON.stringify(built), JSON.stringify(specification.corePermission));
        for (const initialState of specification.initialStateDomain) cases.push({ input, initialState, permissionValid: true,
            extractedSha256: hash(JSON.stringify(extracted)), builtSha256: hash(JSON.stringify(built)),
            ...refine(built, specification, input, initialState) });
    }
    results.push({ name: definition.name, template, templateSha256: hash(JSON.stringify(template)),
        status: cases.every((item) => item.status === "verified") ? "verified" : cases.some((item) => item.status === "refuted") ? "refuted" : "unknown", cases });
}
// These assertions test the experiment. They are outside refine: candidate
// names never choose an expected trace, return value, or behavioural verdict.
assert.equal(results.find((item) => item.name === "positive").status, "verified");
for (const name of ["duplicate", "omitted", "wrongPayload", "wrongResult"]) assert.equal(results.find((item) => item.name === name).status, "refuted");

const contractControls = [];
const positivePlanForControls = compiled.positive(specification.inputDomain[0]);
function contractControl(name, change, expectedStatus) {
    const variant = copy(specification);
    change(variant);
    const outcome = refine(positivePlanForControls, variant, specification.inputDomain[0], specification.initialStateDomain[0]);
    assert.equal(outcome.status, expectedStatus);
    contractControls.push({ name, contractSha256: hash(stable(variant)), ...outcome });
}
contractControl("duplicate-state", (variant) => variant.states.push(copy(variant.states[0])), "invalid-specification");
contractControl("duplicate-transition", (variant) => variant.states[0].transitions.push(copy(variant.states[0].transitions[0])), "invalid-specification");
contractControl("undeclared-target", (variant) => { variant.states[0].transitions[0].next = "absent"; }, "invalid-specification");
contractControl("false-exhaustiveness-claim", (variant) => { variant.states[0].transitions = []; }, "invalid-specification");
contractControl("partial-reply-coverage", (variant) => { variant.states[0].replyCoverage = "partial"; }, "unknown");
contractControl("no-eventual-reply-premise", (variant) => { variant.operationContracts[0].eventuallyReplies = false; }, "unknown");
contractControl("unmodelled-operation-failure", (variant) => { variant.operationContracts[0].mayFail = true; }, "unknown");
assert.equal(hash(readFileSync(contractPath)), contractHash, "Independent contract changed during run");
for (const [file, before] of Object.entries(dependencyHashes)) assert.equal(hash(readFileSync(join(here, file))), before, `Dependency changed during run: ${file}`);
for (const source of checked.result.sourceHashes) assert.equal(hash(readFileSync(join(directory, source.file))), source.sha256, "Candidate source changed during run");
const output = {
    schemaVersion: 1,
    source: "protocol-refinement.mjs",
    command: "nix develop path:. --command node protocol-refinement.mjs",
    nodeVersion: process.version,
    dependencyHashes,
    independentContract: { path: relative(here, contractPath), sha256: contractHash, frozenForRun: true, value: specification },
    coreRegistryEvidence: { sourceSha256: modelManifest.sourceSha256, registry, note: "This experiment trusts the sealed core registry and checks the recorded registry source hash against the current implementation." },
    commands,
    admission: checked.result,
    builtImports,
    candidates: results,
    contractControls,
    coverage: { candidateCount: results.length, inputsPerCandidate: specification.inputDomain.length,
        initialStatesPerInput: specification.initialStateDomain.length, candidateInputStateCases: results.reduce((sum, item) => sum + item.cases.length, 0),
        replyDomain: [{ tag: "Unit" }], replyExhaustiveness: "Unit has exactly one value in the declared closed operation model.",
        conditionalProgress: "The environment eventually returns that Unit response and cannot fail under the independently declared audit operation contract." },
    claims: [
        "All candidate construction code is AST-admitted; all compiled descriptions equal extraction for every declared input and pass the same operation-permission contract.",
        "The protocol checker interprets exact compiled descriptions and compares their request/return observations against independent automaton data. No fixture name or source-shape whitelist determines a behavioural verdict.",
        "Duplicate, omitted, wrong-payload, and wrong-result candidates are permission-valid but violate distinct required behaviours.",
        "Every declared input, initial state, and response-type value is covered. Completion is conditional on the explicit failure-free eventual-reply operation premise, not a liveness proof of external implementations.",
        "Duplicate states/transitions, unknown targets, and false exhaustiveness claims are invalid specifications; incomplete coverage or absent environmental progress premises yield unknown.",
    ],
    limits: [
        "The source-to-data checker, compiler, fixed operation model, protocol interpreter, and equality checks remain trusted implementations; this is no unrestricted TypeScript verification theorem.",
        "The contract was authored independently and hashed before candidate evaluation, but its agreement with unstated human requirements is not proved.",
        "Audit errors and nontermination are excluded by an explicit trusted operation contract. They are not silently missing branches: permitting either makes this check unknown.",
        "Only finite explicit input/state domains and acyclic protocols with complete finite normal-response types are established here. Infinite domains, arbitrary interaction, concurrency, allocation identity, and general recursion are outside this result.",
        "Private state-transition diagnostic logs are not protocol observations; result, final state, and external request sequence are observed.",
        "No audit or other external operation is executed. The reference core produces residual requests and consumes explicit model replies.",
        "The independent obligation distinguishes required from gratuitous allowed operations for this contract. It does not establish global optimality or a universal minimal program.",
        "Current production lint is recorded separately; pure construction and protocol conformance do not imply acceptance by the existing dialect.",
    ],
};
writeFileSync(join(here, "protocol-refinement.json"), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify({ candidates: results.map(({ name, status }) => ({ name, status })), cases: output.coverage.candidateInputStateCases,
    contractControls: contractControls.length, lint: commands[2].exitCode, sourceSha256: dependencyHashes["protocol-refinement.mjs"] }));
