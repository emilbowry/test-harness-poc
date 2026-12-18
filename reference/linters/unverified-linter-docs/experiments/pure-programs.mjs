import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// A small DATA language with a sealed reference normalizer. No represented
// request performs I/O. This file is not a TypeScript parser or effect checker.
const types = new Set(["Unit", "Int", "Bool", "Text"]);
const operations = Object.freeze({
    "counter.read": { input: "Unit", result: "Int", mode: "internal" },
    "counter.write": { input: "Int", result: "Unit", mode: "internal" },
    "audit.emit": { input: "Text", result: "Unit", mode: "external" },
    "source.read": { input: "Unit", result: "Int", mode: "external" },
});
const primitiveTypes = Object.freeze({
    add: { args: ["Int", "Int"], result: "Int" },
    equalInt: { args: ["Int", "Int"], result: "Bool" },
});
const unit = () => ({ tag: "Unit" });
const int = (value) => ({ tag: "Int", value: String(value) });
const bool = (value) => ({ tag: "Bool", value });
const textValue = (value) => ({ tag: "Text", value });
const literal = (value) => ({ kind: "literal", value });
const ref = (name) => ({ kind: "ref", name });
const primitive = (name, ...args) => ({ kind: "primitive", name, args });
const ret = (value) => ({ kind: "return", value });
const letValue = (bind, value, next) => ({ kind: "let", bind, value, next });
const branch = (test, yes, no) => ({ kind: "branch", test, yes, no });
const perform = (resource, operation, input, bind, next) => ({
    kind: "perform", resource, operation, input, bind, next,
});
const contract = (allowed, result, inputs = {}) => ({ allowed, result, inputs });
const response = (operation, value) => ({ operation, value });
const copy = (value) => JSON.parse(JSON.stringify(value));

function fields(value, expected) {
    assert.ok(value !== null && typeof value === "object" && !Array.isArray(value), "Expected data record");
    assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), "Unexpected or missing field");
}
function name(value) {
    assert.ok(typeof value === "string" && /^[a-z][A-Za-z0-9]*$/.test(value), "Invalid binder name");
}
function valueType(value) {
    assert.ok(value && types.has(value.tag), "Unknown value tag");
    fields(value, value.tag === "Unit" ? ["tag"] : ["tag", "value"]);
    if (value.tag === "Int") {
        assert.ok(typeof value.value === "string" && /^(0|-?[1-9][0-9]*)$/.test(value.value), "Int requires a canonical arbitrary-precision decimal string");
    }
    if (value.tag === "Bool") assert.equal(typeof value.value, "boolean");
    if (value.tag === "Text") assert.equal(typeof value.value, "string");
    return value.tag;
}
function expressionType(expression, scope) {
    assert.ok(expression && typeof expression.kind === "string", "Expression tag required");
    if (expression.kind === "literal") {
        fields(expression, ["kind", "value"]);
        return valueType(expression.value);
    }
    if (expression.kind === "ref") {
        fields(expression, ["kind", "name"]);
        assert.ok(scope.has(expression.name), `Unbound value: ${expression.name}`);
        return scope.get(expression.name);
    }
    if (expression.kind === "primitive") {
        fields(expression, ["kind", "name", "args"]);
        assert.ok(Object.hasOwn(primitiveTypes, expression.name), "Unknown pure primitive");
        const signature = primitiveTypes[expression.name];
        assert.ok(Array.isArray(expression.args));
        assert.deepEqual(expression.args.map((argument) => expressionType(argument, scope)), signature.args);
        return signature.result;
    }
    throw new Error(`Unknown expression kind: ${expression.kind}`);
}
function bindType(scope, binder, type) {
    name(binder);
    assert.ok(!scope.has(binder), `Binder already present: ${binder}`);
    return new Map([...scope, [binder, type]]);
}
function validatePlan(plan, scope, specification) {
    assert.ok(plan && typeof plan.kind === "string", "Plan tag required");
    if (plan.kind === "return") {
        fields(plan, ["kind", "value"]);
        assert.equal(expressionType(plan.value, scope), specification.result, "Wrong return type");
        return;
    }
    if (plan.kind === "let") {
        fields(plan, ["kind", "bind", "value", "next"]);
        validatePlan(plan.next, bindType(scope, plan.bind, expressionType(plan.value, scope)), specification);
        return;
    }
    if (plan.kind === "branch") {
        fields(plan, ["kind", "test", "yes", "no"]);
        assert.equal(expressionType(plan.test, scope), "Bool", "Branch requires Bool");
        // Admission precedes reduction: even a syntactically unreachable arm
        // must conform. This is conservative admission, not semantic impurity.
        validatePlan(plan.yes, scope, specification);
        validatePlan(plan.no, scope, specification);
        return;
    }
    if (plan.kind === "perform") {
        fields(plan, ["kind", "resource", "operation", "input", "bind", "next"]);
        assert.equal(typeof plan.resource, "string");
        assert.equal(typeof plan.operation, "string");
        const operation = `${plan.resource}.${plan.operation}`;
        assert.ok(Object.hasOwn(operations, operation), `Unknown resource/operation: ${operation}`);
        assert.ok(specification.allowed.includes(operation), `Operation not permitted: ${operation}`);
        const signature = operations[operation];
        assert.equal(expressionType(plan.input, scope), signature.input, "Wrong operation input type");
        validatePlan(plan.next, bindType(scope, plan.bind, signature.result), specification);
        return;
    }
    throw new Error(`Unknown plan kind: ${plan.kind}`);
}
function parseData(source) {
    // JSON text is the public admission boundary: no callable objects,
    // accessors, prototypes supplied by application code, cycles, or handles.
    assert.equal(typeof source, "string", "Admission requires JSON text");
    return JSON.parse(source);
}
function admit(planSource, contractSource) {
    const plan = parseData(planSource);
    const specification = parseData(contractSource);
    fields(specification, ["allowed", "result", "inputs"]);
    assert.ok(types.has(specification.result), "Unknown result type");
    assert.ok(Array.isArray(specification.allowed));
    assert.equal(new Set(specification.allowed).size, specification.allowed.length);
    for (const operation of specification.allowed) assert.ok(Object.hasOwn(operations, operation), "Unknown contract operation");
    assert.ok(specification.inputs && typeof specification.inputs === "object" && !Array.isArray(specification.inputs));
    const scope = new Map(Object.entries(specification.inputs));
    for (const [binder, type] of scope) {
        name(binder);
        assert.ok(types.has(type), "Unknown input type");
    }
    validatePlan(plan, scope, specification);
    return { plan, specification };
}
function evaluate(expression, environment) {
    if (expression.kind === "literal") return copy(expression.value);
    if (expression.kind === "ref") return copy(environment.get(expression.name));
    const args = expression.args.map((argument) => evaluate(argument, environment));
    if (expression.name === "add") return int(BigInt(args[0].value) + BigInt(args[1].value));
    if (expression.name === "equalInt") return bool(args[0].value === args[1].value);
    throw new Error("Unreachable primitive after admission");
}

function normalize(planSource, contractSource, stateSource, inputsSource = "{}", transcriptSource = "[]") {
    // Validation and execution use the same fresh parsed tree. No public API
    // accepts a mutable, allegedly prevalidated application plan.
    const { plan, specification } = admit(planSource, contractSource);
    const initialState = parseData(stateSource);
    fields(initialState, ["counter"]);
    assert.equal(valueType(initialState.counter), "Int");
    const inputs = parseData(inputsSource);
    fields(inputs, Object.keys(specification.inputs));
    for (const [key, expected] of Object.entries(specification.inputs)) {
        assert.equal(valueType(inputs[key]), expected, "Wrong input value type");
    }
    const transcript = parseData(transcriptSource);
    assert.ok(Array.isArray(transcript));
    let environment = new Map(Object.entries(inputs));
    let state = copy(initialState);
    let current = plan;
    let consumed = 0;
    const externalTrace = [];
    const stateTransitions = [];
    const snapshot = () => ({
        initialState: copy(initialState), finalState: copy(state),
        externalTrace: copy(externalTrace), stateTransitions: copy(stateTransitions),
        consumedResponses: consumed,
    });
    while (true) {
        if (current.kind === "return") {
            assert.equal(consumed, transcript.length, "Unused transcript response");
            return { ...snapshot(), outcome: "returned", result: evaluate(current.value, environment) };
        }
        if (current.kind === "let") {
            environment = new Map([...environment, [current.bind, evaluate(current.value, environment)]]);
            current = current.next;
            continue;
        }
        if (current.kind === "branch") {
            current = evaluate(current.test, environment).value ? current.yes : current.no;
            continue;
        }
        const operation = `${current.resource}.${current.operation}`;
        const signature = operations[operation];
        const input = evaluate(current.input, environment);
        let result;
        if (signature.mode === "internal") {
            const before = copy(state);
            if (operation === "counter.read") result = copy(state.counter);
            if (operation === "counter.write") {
                state = { counter: copy(input) };
                result = unit();
            }
            stateTransitions.push({ operation, input, before, after: copy(state), result: copy(result) });
        } else {
            const request = { operation, input, resultType: signature.result };
            if (consumed === transcript.length) {
                externalTrace.push({ request, reply: null });
                return {
                    ...snapshot(), outcome: "suspended", request,
                    continuation: {
                        bind: current.bind,
                        replyType: signature.result,
                        environment: Object.fromEntries(environment),
                        next: copy(current.next),
                    },
                };
            }
            const reply = transcript[consumed];
            fields(reply, ["operation", "value"]);
            assert.equal(reply.operation, operation, "Transcript operation mismatch");
            assert.equal(valueType(reply.value), signature.result, "Wrong transcript reply type");
            consumed += 1;
            result = copy(reply.value);
            externalTrace.push({ request, reply: copy(result) });
        }
        environment = new Map([...environment, [current.bind, result]]);
        current = current.next;
    }
}
const run = (plan, specification, state = { counter: int(0) }, inputs = {}, transcript = []) => normalize(
    JSON.stringify(plan), JSON.stringify(specification), JSON.stringify(state), JSON.stringify(inputs), JSON.stringify(transcript),
);
const accepts = (plan, specification) => admit(JSON.stringify(plan), JSON.stringify(specification));
function runReferenceChecks() {
const records = [];
const check = (name, claim, verify) => {
    const observations = verify();
    records.push({ name, claim, status: "passed", observations });
};

check("pure_values_let_finite_branch", "Pure expressions and finite control normalize without effect requests.", () => {
    const program = letValue("value", primitive("add", literal(int(2)), literal(int(3))),
        branch(primitive("equalInt", ref("value"), literal(int(5))), ret(ref("value")), ret(literal(int(0)))));
    const result = run(program, contract([], "Int"));
    assert.deepEqual(result.result, int(5));
    assert.deepEqual(result.externalTrace, []);
    return { program, result };
});

check("state_is_pure_transition", "Local state operations thread immutable state and retain initial state, final state, and result.", () => {
    const initial = { counter: int(2) };
    const program = perform("counter", "read", literal(unit()), "previous",
        perform("counter", "write", primitive("add", ref("previous"), literal(int(3))), "written",
            perform("counter", "read", literal(unit()), "current", ret(ref("current")))));
    const result = run(program, contract(["counter.read", "counter.write"], "Int"), initial);
    assert.deepEqual(initial, { counter: int(2) });
    assert.deepEqual(result.initialState, initial);
    assert.deepEqual(result.finalState, { counter: int(5) });
    assert.deepEqual(result.result, int(5));
    assert.notEqual(result.finalState, initial);
    return { program, result };
});

check("state_normalization_keeps_observations", "Overwritten private writes can share final-state/result semantics; diagnostic transition histories remain distinct.", () => {
    const final = perform("counter", "write", literal(int(9)), "last", ret(literal(int(9))));
    const redundant = perform("counter", "write", literal(int(7)), "first", final);
    const specification = contract(["counter.write"], "Int");
    const short = run(final, specification);
    const long = run(redundant, specification);
    assert.deepEqual(short.initialState, long.initialState);
    assert.deepEqual(short.finalState, long.finalState);
    assert.deepEqual(short.result, long.result);
    assert.deepEqual(short.externalTrace, long.externalTrace);
    assert.notDeepEqual(short.stateTransitions, long.stateTransitions);
    return { short, long, assumption: "The internal store is private to this normalization; no interleaving external observer exists between writes." };
});

check("discarded_state_result_retains_write", "Discarding an operation's Unit result does not discard its state transition.", () => {
    const program = perform("counter", "write", literal(int(9)), "ignored", ret(literal(int(0))));
    const result = run(program, contract(["counter.write"], "Int"));
    assert.deepEqual(result.finalState, { counter: int(9) });
    assert.deepEqual(result.result, int(0));
    return { program, result };
});

check("discarded_external_result_retains_request", "An external request remains in the trace when its reply is unused.", () => {
    const program = perform("audit", "emit", literal(textValue("record")), "ignored", ret(literal(int(0))));
    const result = run(program, contract(["audit.emit"], "Int"), undefined, {}, [response("audit.emit", unit())]);
    assert.deepEqual(result.result, int(0));
    assert.equal(result.externalTrace.length, 1);
    assert.equal(result.externalTrace[0].request.operation, "audit.emit");
    return { program, result };
});

const inputProgram = letValue("offset", literal(int(2)),
    perform("source", "read", literal(unit()), "received",
        branch(primitive("equalInt", ref("received"), literal(int(7))),
            perform("counter", "write", primitive("add", ref("received"), ref("offset")), "written", ret(ref("received"))),
            ret(literal(int(0))))));
const inputContract = contract(["source.read", "counter.write"], "Int");

check("external_nonunit_request_suspends", "Unknown external replies preserve a typed continuation AST and its value environment.", () => {
    const result = run(inputProgram, inputContract);
    assert.equal(result.outcome, "suspended");
    assert.equal(result.request.resultType, "Int");
    assert.equal(result.continuation.replyType, "Int");
    assert.deepEqual(result.continuation.environment.offset, int(2));
    assert.equal(result.continuation.next.kind, "branch");
    assert.deepEqual(result.finalState, { counter: int(0) });
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
    return result;
});

check("typed_external_reply_drives_continuation", "A supplied reply determines a pure branch and later state transition; no source is actually read.", () => {
    const result = run(inputProgram, inputContract, undefined, {}, [response("source.read", int(7))]);
    const alternate = run(inputProgram, inputContract, undefined, {}, [response("source.read", int(8))]);
    assert.equal(result.outcome, "returned");
    assert.deepEqual(result.result, int(7));
    assert.deepEqual(result.finalState, { counter: int(9) });
    assert.deepEqual(alternate.result, int(0));
    assert.deepEqual(alternate.finalState, { counter: int(0) });
    return { result, alternate };
});

check("response_transcript_checked_completely", "Wrong reply types, wrong operation order, and unused replies are rejected.", () => {
    assert.throws(() => run(inputProgram, inputContract, undefined, {}, [response("source.read", textValue("7"))]), /Wrong transcript reply type/);
    assert.throws(() => run(inputProgram, inputContract, undefined, {}, [response("audit.emit", unit())]), /Transcript operation mismatch/);
    assert.throws(() => run(inputProgram, inputContract, undefined, {}, [response("source.read", int(7)), response("source.read", int(8))]), /Unused transcript response/);
    return { rejected: ["wrong reply type", "wrong operation order", "unconsumed reply"] };
});

check("wrapper_cannot_hide_write", "Arbitrary application calls are absent from the pure-expression language.", () => {
    const attack = ret({ kind: "call", callee: "innocentWrapper", args: [], body: "counter = 9" });
    assert.throws(() => accepts(attack, contract([], "Int")), /Unknown expression kind/);
    const fakePrimitive = ret({ kind: "primitive", name: "writeHiddenInAdd", args: [] });
    assert.throws(() => accepts(fakePrimitive, contract([], "Int")), /Unknown pure primitive/);
    return { rejected: [attack, fakePrimitive] };
});

check("callbacks_and_callable_inputs_rejected", "Plans carry data continuations, never callback source or callable objects.", () => {
    const attack = { ...perform("audit", "emit", literal(textValue("record")), "reply", ret(literal(unit()))), callback: "() => counter = 9" };
    assert.throws(() => accepts(attack, contract(["audit.emit"], "Unit")), /Unexpected or missing field/);
    assert.throws(() => admit(() => 9, JSON.stringify(contract([], "Int"))), /Admission requires JSON text/);
    return { rejectedCallbackPlan: attack, callableAtBoundary: "rejected before invocation" };
});

check("unknown_nodes_fail_closed", "Unrecognized plan syntax is rejected instead of treated as pure.", () => {
    const attack = { kind: "native", code: "counter = 9" };
    assert.throws(() => accepts(attack, contract([], "Unit")), /Unknown plan kind/);
    return { rejected: attack };
});

check("plan_cannot_widen_independent_allowance", "A plan cannot grant its own operation permission.", () => {
    const attack = perform("counter", "write", literal(int(9)), "reply", ret(literal(unit())));
    assert.throws(() => accepts(attack, contract([], "Unit")), /Operation not permitted/);
    assert.throws(() => accepts({ ...attack, allowed: ["counter.write"] }, contract([], "Unit")), /Unexpected or missing field/);
    assert.throws(() => accepts({ kind: "allow", operations: ["counter.write"], next: attack }, contract([], "Unit")), /Unknown plan kind/);
    return { rejected: ["unpermitted operation", "node allowance field", "allowance wrapper"] };
});

check("fixed_operation_signatures_enforced", "Resource/operation, input types, and result types cannot be invented by a plan.", () => {
    const mismatch = perform("audit", "write", literal(int(9)), "reply", ret(literal(unit())));
    assert.throws(() => accepts(mismatch, contract(["counter.write"], "Unit")), /Unknown resource\/operation/);
    assert.throws(() => accepts(perform("counter", "write", literal(textValue("9")), "reply", ret(literal(unit()))), contract(["counter.write"], "Unit")), /Wrong operation input type/);
    assert.throws(() => accepts(perform("source", "read", literal(unit()), "reply", ret(ref("reply"))), contract(["source.read"], "Text")), /Wrong return type/);
    return { rejected: ["resource/operation mismatch", "incorrect operation argument", "incorrect result contract"] };
});

check("every_branch_checked_before_reduction", "An unreachable forbidden branch is conservatively rejected during admission.", () => {
    const attack = branch(literal(bool(true)), ret(literal(unit())),
        perform("counter", "write", literal(int(9)), "reply", ret(literal(unit()))));
    assert.throws(() => accepts(attack, contract([], "Unit")), /Operation not permitted/);
    return { rejected: attack, interpretation: "Conservative syntactic admission; this rejection is not a claim that the chosen execution mutates state." };
});

check("permissions_do_not_prove_necessity", "Two plans with the same independent allowance and result can differ by an unnecessary external request.", () => {
    const specification = contract(["audit.emit"], "Int");
    const minimal = ret(literal(int(42)));
    const extra = perform("audit", "emit", literal(textValue("unnecessary")), "ignored", ret(literal(int(42))));
    accepts(minimal, specification);
    accepts(extra, specification);
    const minimalResult = run(minimal, specification);
    const extraResult = run(extra, specification, undefined, {}, [response("audit.emit", unit())]);
    assert.deepEqual(minimalResult.result, extraResult.result);
    assert.deepEqual(minimalResult.finalState, extraResult.finalState);
    assert.notDeepEqual(minimalResult.externalTrace, extraResult.externalTrace);
    return { specification, minimal, extra, minimalResult, extraResult, conclusion: "Permission bounds constrain what may occur; they do not determine why, when, or how often an allowed operation should occur." };
});
return records;
}

export { admit, normalize };

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
const records = runReferenceChecks();
const sourceBytes = await readFile(new URL(import.meta.url));
await writeFile(new URL("pure-programs-results.json", import.meta.url), JSON.stringify({
    schemaVersion: 1,
    source: "pure-programs.mjs",
    sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"),
    nodeVersion: process.version,
    command: "nix develop path:. --command node pure-programs.mjs",
    scope: "Executable reference core for JSON-only typed plans, independent operation allowances, pure internal state transitions, and residual external requests.",
    registry: operations,
    integerSemantics: "Arbitrary-precision mathematical integers represented by canonical decimal strings; add uses BigInt and returns a decimal string. No floating-point Int approximation.",
    claimBoundary: [
        "This is a small reference core, not a TypeScript parser, extractor, linter rule, or whole-program soundness proof.",
        "The public application boundary is JSON text. Host functions, getters, closures, mutable handles, dynamic calls, and source-code evaluation are not admitted.",
        "The fixed operation/primitive registry and normalizer are trusted implementation code. The model does not prove their implementation correct or isolate arbitrary hostile JavaScript sharing its process.",
        "The operation allowance is supplied independently. Application plans cannot amend it; this experiment does not establish the provenance of a contract supplied by a caller.",
        "External requests are inert data. Replies come only from an explicit typed transcript; no external source, file, clock, network, log, or application callback is executed.",
        "A suspension retains a typed continuation AST and explicit environment. This experiment resumes by replaying the pure plan with an extended transcript, not by calling an application closure.",
        "Internal state is a private explicit value without escaping handles or interleaved observers. State normalization equivalence claims use initial state, final state, result, and external trace, excluding diagnostic internal transition records.",
        "Every branch is checked before normalization. Rejection of unreachable syntax is a conservative admission decision, not evidence of an effect on the chosen execution.",
        "Permissions do not prove effect necessity, exact frequency, trace equivalence, result uniqueness, liveness, resource cleanup, or correctness against unstated requirements.",
        "The core is finite and has no recursive language construct; this experiment makes no claim about host stack/memory exhaustion or a larger grammar with recursion/concurrency.",
        "Runtime I/O only reads this model source for hashing and writes this result artifact; represented external operations remain inert.",
    ],
    assertionCount: records.length,
    passed: records.length,
    failed: 0,
    results: records,
}, null, 2) + "\n");
}
