import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSourceLowering, replaySourceLoweringAnalysis } from "./source-lowering-analysis.mjs";
import { inspectStateSourceProject } from "./pure-state-source.mjs";
import { numberAtom } from "./pure-number-wire.mjs";
import { coverInputs, domainFromLiteral, domainIncludes, domainIsNumber, domainIsString,
    scalarFitsType, domainWitness } from "./source-flow-preservation/domain.mjs";

// A source-linked finite abstract transfer experiment, not a replacement runtime.
// TypeScript use-site annotations never supply a value read from the abstract heap.
const here = dirname(fileURLToPath(import.meta.url));
const hash = text => createHash("sha256").update(text).digest("hex");
const digest = value => hash(JSON.stringify(value));
const fileHash = file => hash(readFileSync(file));
const copy = value => structuredClone(value);
const eq = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const freeze = value => { if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const dependencies = ["source-flow-preservation.mjs", "source-flow-preservation/domain.mjs", "source-lowering-analysis.mjs", "pure-state-source.mjs", "pure-number-wire.mjs"];
const loaded = dependencies.map(file => ({ file, sha256: fileHash(join(here, file)) }));
const unchanged = () => loaded.forEach(item => assert.equal(fileHash(join(here, item.file)), item.sha256, `Dependency changed: ${item.file}`));
const unknown = (reason, detail = {}) => ({ kind: "unknown", reason, ...detail });
const scalar = (value, term = null) => ({ kind: "scalar", domain: domainFromLiteral(value), term: term ?? { kind: "literal", value: domainFromLiteral(value) } });
const value = item => ({ kind: "value", value: item });
const normal = () => ({ kind: "normal" });
const output = (state, env, completion, facts = []) => ({ state, env, completion, facts });
const ref = location => ({ kind: "ref", location });
const atomValue = atom => atom === "NaN" ? NaN : atom === "Infinity" ? Infinity : atom === "-Infinity" ? -Infinity : atom === "-0" ? -0 : Number(atom);
function exact(domain) {
    if (domain.kind === "null") return { yes: true, value: null };
    if (domain.kind === "undefined") return { yes: true, value: undefined };
    if (domain.kind !== "literal") return { yes: false };
    const v = domain.value;
    return { yes: true, value: v.tag === "number" ? atomValue(v.atom) : v.tag === "null" ? null : v.tag === "undefined" ? undefined : v.value };
}
function truthChoices(item) {
    if (item.kind === "ref" || item.kind === "closure") return [true];
    if (item.kind !== "scalar") return null;
    const literal = exact(item.domain);
    if (literal.yes) return [Boolean(literal.value)];
    if (item.domain.kind === "zero") return [false];
    return [false, true];
}
function primitive(operator, args) {
    if (!args.every(item => item.kind === "scalar")) {
        if (["===", "!=="].includes(operator) && args.every(item => ["ref", "closure"].includes(item.kind))) {
            const same = args[0].kind === args[1].kind && (args[0].location ?? args[0].identity) === (args[1].location ?? args[1].identity);
            return scalar(operator === "===" ? same : !same);
        }
        return unknown("unsupported-object-coercion-or-comparison");
    }
    const numbers = args.every(item => domainIsNumber(item.domain));
    const concatenate = operator === "+" && args.every(item => domainIsNumber(item.domain) || domainIsString(item.domain)) && args.some(item => domainIsString(item.domain));
    if (!["===", "!=="].includes(operator) && !numbers && !concatenate) return unknown("unsupported-primitive-operation-domain", { operator, domains: args.map(item => item.domain) });
    const literals = args.map(item => exact(item.domain));
    const term = { kind: "primitive", operator, args: args.map(item => item.term) };
    if (literals.every(item => item.yes)) {
        const [a, b] = literals.map(item => item.value);
        const result = operator === "negate" ? -a : operator === "+" ? a + b : operator === "-" ? a - b
            : operator === "*" ? a * b : operator === "/" ? a / b : operator === ">" ? a > b : operator === ">=" ? a >= b
                : operator === "<" ? a < b : operator === "<=" ? a <= b : operator === "===" ? a === b : operator === "!==" ? a !== b
                    : operator === "Math.max" ? Math.max(a, b) : undefined;
        if (!["negate", "+", "-", "*", "/", ">", ">=", "<", "<=", "===", "!==", "Math.max"].includes(operator)) return unknown("unsupported-primitive", { operator });
        return scalar(result, term);
    }
    if (["===", "!=="].includes(operator)) {
        // No x===x simplification: an identical symbolic Number may be NaN.
        return { kind: "scalar", domain: { kind: "boolean" }, term };
    }
    return { kind: "scalar", domain: { kind: concatenate ? "string" : [">", ">=", "<", "<="].includes(operator) ? "boolean" : "number" }, term };
}
const cell = (state, location) => state.heap.find(item => item.location === location);
function allocate(state, items, node, activation, origin = "private") {
    const location = `allocation:${state.nextAllocation}`;
    return [{ ...state, nextAllocation: state.nextAllocation + 1, heap: [...state.heap, { location, items, origin, node, activation, views: [] }] }, ref(location)];
}
function writeSlot(state, location, index, assigned) {
    return { ...state, heap: state.heap.map(item => item.location === location ? { ...item, items: item.items.map((old, slot) => slot === index ? assigned : old) } : item) };
}

function engine(ir, metadata) {
    const graph = metadata.typeGraph;
    function fit(item, typeId, state, seen = new Set()) {
        const type = graph[typeId];
        if (!type) return { status: "unknown", reason: "missing-type" };
        if (type.kind === "primitive" && type.name === "void") return { status: "yes", reason: "contextual-void-does-not-constrain-runtime-return" };
        if (item.kind === "scalar") return scalarFitsType(item.domain, graph, typeId);
        const key = `${item.location ?? item.identity}:${typeId}`;
        if (seen.has(key)) return { status: "unknown", reason: "recursive-contract-needs-a-separate-rule" };
        const next = new Set(seen).add(key);
        if (type.kind === "union") {
            const alternatives = type.choices.map(choice => fit(item, choice, state, next));
            return alternatives.some(answer => answer.status === "yes") ? { status: "yes" } : { status: alternatives.some(answer => answer.status === "unknown") ? "unknown" : "no", reason: "whole-product-not-contained-in-a-constructor", alternatives };
        }
        if (type.kind === "tuple" && item.kind === "ref") {
            const found = cell(state, item.location);
            if (!found || found.items.length !== type.elements.length) return { status: "no", reason: "tuple-shape" };
            if (type.elements.some(element => element.flags !== 1)) return { status: "unknown", reason: "nonrequired-tuple" };
            const fields = found.items.map((entry, index) => fit(entry, type.elements[index].type, state, next));
            return fields.every(answer => answer.status === "yes") ? { status: "yes" } : { status: fields.some(answer => answer.status === "unknown") ? "unknown" : "no", reason: "whole-product-field-inclusion", fields };
        }
        if (item.kind === "closure" && type.kind === "object" && type.callSignatures?.length) {
            const fn = metadata.functions[item.code];
            return [fn.contextualType, fn.bindingType, fn.implementationType].includes(typeId)
                ? { status: "yes", reason: "known-owned-closure-source-view; every-executed-call-is-separately-checked" }
                : { status: "unknown", reason: "callable-view-relation-unestablished" };
        }
        if (["variable", "indexed-access", "conditional", "substitution", "intersection", "array", "external-object", "unsupported"].includes(type.kind)) return { status: "unknown", reason: `unresolved-${type.kind}-contract` };
        return { status: "no", reason: "value-kind" };
    }
    const argumentFit = (args, typeId, state) => fit(ref("contract:arguments"), typeId, { ...state, heap: [...state.heap, { location: "contract:arguments", items: args }] });
    const returnTypes = code => {
        const fn = metadata.functions[code], ids = [metadata.signatureGraph[fn.implementationSignature].result];
        for (const view of [fn.bindingType, fn.contextualType]) {
            const signatures = graph[view]?.callSignatures;
            if (signatures?.length === 1) ids.push(metadata.signatureGraph[signatures[0]].result);
        }
        return [...new Set(ids)];
    };
    function* transfer(request) {
        const { state, env, activation, stack } = request;
        const conclude = (s, e, completion, facts = []) => [output(s, e, completion, facts)];
        const evaluate = (node, s = state, e = env) => ({ ...request, kind: "node", node, state: s, env: e });
        if (request.kind === "invoke") {
            const { code, args } = request, fn = metadata.functions[code];
            if (stack.includes(code)) return conclude(state, env, unknown("recursive-call-not-established", { code }));
            const inputFact = { kind: "inclusion", boundary: "call-input", code, type: fn.parameterType, value: args, answer: argumentFit(args, fn.parameterType, state) };
            let s, rest;
            if (request.entryRest) { s = state; rest = ref(request.entryRest); }
            else [s, rest] = allocate(state, args, request.callNode, state.nextInvocation, "rest");
            const callActivation = s.nextInvocation;
            s = { ...s, nextInvocation: s.nextInvocation + 1 };
            const local = { ...request.captures, [ir.functions[code].parameter]: rest };
            const body = yield { kind: "node", node: ir.functions[code].body, state: s, env: local, activation: callActivation, stack: [...stack, code] };
            return body.map(out => {
                const actual = out.completion.kind === "return" ? out.completion.value : out.completion.kind === "normal" ? scalar(undefined) : null;
                const facts = [inputFact, { kind: "inclusion", boundary: "call-visible-inputs", code, type: fn.parameterType, value: args, answer: argumentFit(args, fn.parameterType, out.state) }];
                if (actual) for (const typeId of returnTypes(code)) facts.push({ kind: "inclusion", boundary: "call-result", code, type: typeId, value: actual, answer: fit(actual, typeId, out.state) });
                return output(out.state, env, actual ? value(actual) : out.completion, facts);
            });
        }
        const n = ir.nodes[request.node], id = request.node;
        const bindResults = function* (results, next) { const collected = []; for (const out of results) {
            if (out.completion.kind !== "value") collected.push(out); else collected.push(...yield* next(out));
        } return collected; };
        if (n.kind === "literal") return conclude(state, env, value(scalar(n.value?.undefined === true ? undefined : n.value)));
        if (n.kind === "variable") {
            const found = env[n.binding] ?? state.globals[n.binding];
            return conclude(state, env, found ? value(found) : unknown("unresolved-runtime-binding", { binding: n.binding }));
        }
        if (n.kind === "closure") {
            const closure = { kind: "closure", identity: `closure:${state.nextAllocation}`, code: n.code, captures: copy(env) };
            return conclude({ ...state, nextAllocation: state.nextAllocation + 1 }, env, value(closure));
        }
        if (n.kind === "array") {
            let paths = [{ state, env, items: [] }];
            for (const child of n.items) {
                const next = [];
                for (const path of paths) {
                    if (path.completion) { next.push(path); continue; }
                    for (const out of yield evaluate(child, path.state, path.env)) next.push(out.completion.kind === "value" ? { state: out.state, env: out.env, items: [...path.items, out.completion.value] } : out);
                } paths = next;
            }
            return paths.map(path => {
                if (path.completion) return path;
                const [s, result] = allocate(path.state, path.items, id, activation);
                return output(s, path.env, value(result), [{ kind: "allocate", location: result.location, node: id, activation, items: path.items }]);
            });
        }
        if (["get", "assign", "call-member"].includes(n.kind)) {
            const bases = yield evaluate(n.base);
            return yield* bindResults(bases, function* (base) {
                const pointer = base.completion.value, found = pointer.kind === "ref" ? cell(base.state, pointer.location) : null;
                if (!found || n.index >= found.items.length) return conclude(base.state, base.env, unknown("unproved-fixed-slot", { node: id }));
                const old = found.items[n.index];
                if (n.kind === "get") return conclude(base.state, base.env, value(old), [{ kind: "read", node: id, location: pointer.location, slot: n.index, value: old }]);
                if (n.kind === "call-member") return yield* call(old, pointer, base.state, base.env);
                const rights = yield evaluate(n.right, base.state, base.env);
                return rights.map(right => {
                    if (right.completion.kind !== "value") return right;
                    const assigned = n.operator === "=" ? right.completion.value : primitive(n.operator.slice(0, -1), [old, right.completion.value]);
                    if (assigned.kind === "unknown") return output(right.state, right.env, assigned);
                    const s = writeSlot(right.state, pointer.location, n.index, assigned);
                    return output(s, right.env, value(assigned), [{ kind: "write", node: id, location: pointer.location, slot: n.index,
                        savedOld: old, right: right.completion.value, assigned, operator: n.operator, origin: found.origin,
                        order: "base/location and old value before RHS, then write to saved location" }, ...(n.operator === "=" ? [] : [{ kind: "primitive", node: id, operator: n.operator.slice(0, -1), sourceOperator: n.operator, operands: [old, right.completion.value], result: assigned, order: "saved old value and evaluated RHS; no reassociation" }])]);
                });
            });
        }
        if (n.kind === "unary") {
            const operands = yield evaluate(n.expression);
            return operands.map(out => {
                if (out.completion.kind !== "value") return out;
                const result = primitive("negate", [out.completion.value]);
                return output(out.state, out.env, result.kind === "unknown" ? result : value(result), [{ kind: "primitive", node: id, operator: "negate", operands: [out.completion.value], result }]);
            });
        }
        if (n.kind === "binary") {
            const lefts = yield evaluate(n.left);
            return yield* bindResults(lefts, function* (left) {
                const rights = yield evaluate(n.right, left.state, left.env);
                return rights.map(right => {
                    if (right.completion.kind !== "value") return right;
                    const result = primitive(n.operator, [left.completion.value, right.completion.value]);
                    return output(right.state, right.env, result.kind === "unknown" ? result : value(result), [{ kind: "primitive", node: id, operator: n.operator, operands: [left.completion.value, right.completion.value], result, order: "left before right" }]);
                });
            });
        }
        if (n.kind === "conditional" || n.kind === "if") {
            const conditions = yield evaluate(n.condition);
            return yield* bindResults(conditions, function* (condition) {
                const choices = truthChoices(condition.completion.value);
                if (!choices) return conclude(condition.state, condition.env, unknown("truthiness-unestablished"));
                const outcomes = [];
                for (const choice of choices) {
                    const branch = choice ? n.yes : n.no;
                    const branches = branch === null ? conclude(condition.state, condition.env, normal()) : yield evaluate(branch, condition.state, condition.env);
                    outcomes.push(...branches.map(out => ({ ...out, facts: [...out.facts, { kind: "branch", node: id, condition: condition.completion.value, choice, completeChoices: choices, pruning: choices.length === 1 ? "primitive-truthiness" : "both-paths-retained" }] })));
                } return outcomes;
            });
        }
        function* call(callee, receiver, s, e) {
            let paths = [{ state: s, env: e, args: [] }];
            for (const argument of n.args) {
                const next = [];
                for (const path of paths) {
                    if (path.completion) { next.push(path); continue; }
                    for (const out of yield evaluate(argument.expression, path.state, path.env)) {
                        if (out.completion.kind !== "value") { next.push(out); continue; }
                        const argumentValue = out.completion.value;
                        const spread = argument.spread && argumentValue.kind === "ref" ? cell(out.state, argumentValue.location) : null;
                        if (argument.spread && !spread) next.push(output(out.state, out.env, unknown("unproved-argument-spread")));
                        else next.push({ state: out.state, env: out.env, args: [...path.args, ...(argument.spread ? spread.items : [argumentValue])] });
                    }
                } paths = next;
            }
            const outcomes = [];
            for (const path of paths) {
                if (path.completion) { outcomes.push(path); continue; }
                if (n.kind === "intrinsic") {
                    const result = primitive("Math.max", path.args);
                    outcomes.push(output(path.state, path.env, result.kind === "unknown" ? result : value(result), [{ kind: "primitive", node: id, operator: "Math.max", operands: path.args, result, trust: "source-resolved intact standard intrinsic with primitive Number arguments" }]));
                } else if (callee.kind !== "closure") outcomes.push(output(path.state, path.env, unknown("external-call-or-reentry-unestablished", { node: id, receiver, callee })));
                else {
                    const returns = yield { kind: "invoke", code: callee.code, args: path.args, captures: callee.captures, state: path.state, env: path.env, activation, stack, callNode: id };
                    outcomes.push(...returns.map(out => ({ ...out, facts: [...out.facts, { kind: "call", node: id, code: callee.code, callee, receiver, arguments: path.args, order: "callee/receiver captured before left-to-right argument evaluation" }] })));
                }
            } return outcomes;
        }
        if (n.kind === "intrinsic") return yield* call(null, null, state, env);
        if (n.kind === "call") return yield* bindResults(yield evaluate(n.callee), function* (callee) { return yield* call(callee.completion.value, null, callee.state, callee.env); });
        if (n.kind === "block") {
            let paths = conclude(state, env, normal());
            for (const statement of n.statements) {
                const next = [];
                for (const path of paths) next.push(...(path.completion.kind === "normal" ? yield evaluate(statement, path.state, path.env) : [path]));
                paths = next;
            } return paths;
        }
        if (n.kind === "declare") {
            let paths = conclude(state, env, normal());
            for (const [index, declaration] of n.declarations.entries()) {
                const next = [], view = metadata.declarations.find(item => item.node === id && item.index === index);
                for (const path of paths) {
                    if (path.completion.kind !== "normal") { next.push(path); continue; }
                    for (const out of yield evaluate(declaration.expression, path.state, path.env)) {
                        if (out.completion.kind !== "value") { next.push(out); continue; }
                        const actual = out.completion.value;
                        next.push(output(out.state, { ...out.env, [declaration.binding]: actual }, normal(), [{ kind: "inclusion", boundary: "binding-initialization", node: id, binding: declaration.binding, type: view.declaredType, value: actual, answer: fit(actual, view.declaredType, out.state) }]));
                    }
                } paths = next;
            } return paths;
        }
        if (["return", "throw", "discard"].includes(n.kind)) {
            const expressions = yield evaluate(n.expression);
            return expressions.map(out => out.completion.kind === "value" ? output(out.state, out.env, n.kind === "discard" ? normal() : { kind: n.kind, value: out.completion.value }) : out);
        }
        return conclude(state, env, unknown("unsupported-IR-production", { node: id, kind: n.kind }));
    }
    return { transfer, fit, argumentFit, returnTypes };
}

function basis(directory) {
    unchanged();
    const metadata = analyzeSourceLowering(directory), source = inspectStateSourceProject(directory);
    assert.equal(source.result.accepted, true);
    assert.equal(metadata.payload.identities.baseIRSha256, source.result.irSha256);
    return { metadata, ir: source.ir, identities: { dependencies: loaded, metadataSha256: metadata.certificateSha256, irSha256: source.result.irSha256 } };
}
function moduleGlobals(ir) {
    const globals = {};
    function ground(id) {
        const n = ir.nodes[id];
        if (n.kind === "literal") return scalar(n.value?.undefined === true ? undefined : n.value);
        if (n.kind === "unary") { const operand = ground(n.expression); return operand.kind === "unknown" ? operand : primitive("negate", [operand]); }
        if (n.kind === "closure") return { kind: "closure", identity: `global-code:${n.code}`, code: n.code, captures: {} };
        return unknown("persistent-module-storage-lifecycle-unestablished", { node: id });
    }
    for (const entry of ir.globals) for (const declaration of ir.nodes[entry.statement].declarations) {
        const result = ground(declaration.expression);
        if (result.kind === "unknown") return result;
        globals[declaration.binding] = result;
    }
    return globals;
}
function reachable(state, roots) {
    const locations = new Set(), closures = new Set(), visit = item => {
        if (item.kind === "ref" && !locations.has(item.location)) { locations.add(item.location); cell(state, item.location)?.items.forEach(visit); }
        else if (item.kind === "closure" && !closures.has(item.identity)) { closures.add(item.identity); Object.values(item.captures).forEach(visit); }
    };
    roots.forEach(visit); return { locations: [...locations], closures: [...closures] };
}
function derive(kernel, request, maxProofNodes) {
    const steps = [], states = [], stateIds = new Map();
    const intern = state => { const text = JSON.stringify(state); if (!stateIds.has(text)) { stateIds.set(text, states.length); states.push(state); } return stateIds.get(text); };
    const compactRequest = request => ({ ...request, state: intern(request.state) });
    const compactOutput = out => ({ ...out, state: intern(out.state) });
    function run(request) {
        if (steps.length >= maxProofNodes) throw Object.assign(new Error("Proof-node resource limit"), { code: "FLOW_RESOURCE_LIMIT" });
        const id = steps.length, proof = { id, request: compactRequest(request), children: [], outputs: null };
        steps.push(proof);
        const generator = kernel.transfer(request);
        let current = generator.next();
        while (!current.done) {
            const child = run(current.value); proof.children.push(child.id);
            current = generator.next(child.outputs);
        }
        proof.outputs = current.value.map(compactOutput);
        return { id, outputs: current.value };
    }
    const root = run(request);
    return { root: root.id, steps, states, outputs: root.outputs.map(compactOutput) };
}
function checkDerivation(kernel, proof, expectedRequest) {
    const visited = new Set();
    function check(id, expected) {
        assert.ok(!visited.has(id), "A derivation step cannot be reused to omit an execution occurrence"); visited.add(id);
        const record = proof.steps[id]; assert.ok(record && record.id === id);
        const request = { ...record.request, state: proof.states[record.request.state] };
        assert.deepEqual(request, expected, "Local transfer precondition differs");
        const generator = kernel.transfer(request); let next = generator.next(), position = 0;
        while (!next.done) { assert.ok(position < record.children.length, "Missing premise/branch"); const outcomes = check(record.children[position++], next.value); next = generator.next(outcomes); }
        assert.equal(position, record.children.length, "Extraneous premise");
        const actual = record.outputs.map(out => ({ ...out, state: proof.states[out.state] }));
        assert.deepEqual(actual, next.value, "Local transfer conclusion differs");
        return actual;
    }
    const outputs = check(proof.root, expectedRequest);
    assert.equal(visited.size, proof.steps.length, "Unreachable proof steps");
    assert.deepEqual(proof.outputs.map(out => ({ ...out, state: proof.states[out.state] })), outputs);
    return outputs;
}

function summarize(ir, metadata, proof) {
    const facts = proof.steps.flatMap(step => step.outputs.flatMap(out => out.facts));
    const failures = facts.filter(fact => fact.kind === "inclusion" && fact.answer.status !== "yes");
    const unknowns = proof.steps.flatMap(step => step.outputs.filter(out => out.completion.kind === "unknown").map(out => ({ step: step.id, ...out.completion })));
    const writes = facts.filter(fact => fact.kind === "write");
    const final = proof.outputs.map(out => ({ ...out, state: proof.states[out.state] }));
    const escapes = final.flatMap(out => ["value", "throw"].includes(out.completion.kind) ? [{ kind: out.completion.kind, ...reachable(out.state, [out.completion.value]) }] : []);
    const publicEscapes = final.map(out => {
        const reach = reachable(out.state, proof.steps[proof.root].request.args);
        return { ...reach, newlyReachablePrivateLocations: reach.locations.filter(location => cell(out.state, location)?.origin === "private") };
    });
    const escapedClosures = [...escapes, ...publicEscapes].flatMap(item => item.closures);
    const observedIdentity = facts.filter(fact => fact.kind === "primitive" && ["===", "!=="].includes(fact.operator) && fact.operands.some(item => item.kind !== "scalar"));
    const callerVisibleWrites = writes.filter(item => item.origin === "input");
    return { status: failures.length || unknowns.length || escapedClosures.length ? "unknown" : "established-for-supplied-views",
        failures, unknowns, escapedClosures, callerVisibleWrites, privateWrites: writes.filter(item => item.origin === "private"),
        restWrites: writes.filter(item => item.origin === "rest"), allocations: facts.filter(item => item.kind === "allocate"), escapes, publicEscapes, observedIdentity,
        calls: facts.filter(item => item.kind === "call"), primitiveOperations: facts.filter(item => item.kind === "primitive"),
        throws: final.filter(out => out.completion.kind === "throw").length,
        noPublicWrites: callerVisibleWrites.length === 0, noExternalCalls: unknowns.every(item => item.reason !== "external-call-or-reentry-unestablished"),
        suppliedViewScope: "Only the declared views supplied at this closed entry and owned call boundaries; hidden narrower caller aliases are not inferred",
        modularComposition: callerVisibleWrites.length || escapedClosures.length ? "unknown: requires closed caller/heap lifecycle proof" : "read-only public inputs; private effects require separate escape/identity checks before elimination" };
}
function entrySelection(ir, metadata, entry) {
    if (Number.isSafeInteger(entry.code)) {
        const fn = ir.functions[entry.code]; assert.ok(fn, "Unknown owned code");
        return { code: entry.code, kind: "selected-internal-owned-code", source: metadata.functions[entry.code].source };
    }
    const key = `${entry.file}#${entry.exportName}`, binding = ir.exported[key]; assert.ok(binding, "Missing source export");
    for (const item of ir.globals) for (const declaration of ir.nodes[item.statement].declarations) if (declaration.binding === binding) {
        const initializer = ir.nodes[declaration.expression]; assert.equal(initializer.kind, "closure", "Export is not an owned arrow");
        return { code: initializer.code, kind: "exported-owned-code", export: key, source: metadata.functions[initializer.code].source };
    }
    throw new Error("Export binding not joined to a ground source closure");
}
function requestFor(caseData, globals, entry) {
    return { kind: "invoke", code: entry.code, args: caseData.args, captures: {}, state: { heap: caseData.heap, globals, nextAllocation: 0, nextInvocation: 0 },
        env: {}, activation: 0, stack: [], entryRest: caseData.argsLocation, callNode: null };
}
function concreteInput(input) {
    const selected = new Map();
    const instantiate = item => {
        if (item.kind !== "scalar") return copy(item);
        const key = JSON.stringify(item.term);
        if (!selected.has(key)) selected.set(key, scalar(domainWitness(item.domain), item.term));
        const chosen = selected.get(key);
        assert.ok(domainIncludes(item.domain, chosen.domain));
        return chosen;
    };
    return { ...copy(input), args: input.args.map(instantiate), heap: input.heap.map(item => ({ ...copy(item), items: item.items.map(instantiate) })) };
}
function isConcrete(input) {
    return input.heap.every(item => item.items.every(value => value.kind !== "scalar" || exact(value.domain).yes));
}
function requiredReasons(metadata, entry, globals, cover) {
    const reasons = [], fn = metadata.functions[entry.code];
    if (fn.lexicalLocalCaptures.length) reasons.push({ reason: "unestablished-captured-entry-lifecycle", bindings: fn.lexicalLocalCaptures.map(item => item.binding) });
    if (globals.kind === "unknown") reasons.push(globals);
    if (cover.status !== "covered") reasons.push({ reason: "input-domain-cover-unknown", detail: cover });
    return reasons;
}
export function analyzeSourceFlow(directory, { entry, maxProofNodes = 20000, domainLimits = {} } = {}) {
    assert.ok(entry, "Select a source entry");
    const source = basis(resolve(directory)), metadata = source.metadata.payload;
    const selected = entrySelection(source.ir, metadata, entry), fn = metadata.functions[selected.code];
    const globals = moduleGlobals(source.ir), cover = coverInputs(metadata.typeGraph, fn.parameterType, domainLimits);
    const kernel = engine(source.ir, metadata), cases = [], reasons = requiredReasons(metadata, selected, globals, cover), counterexamples = [];
    if (!reasons.length) for (const input of cover.cases) {
        try {
            const proof = derive(kernel, requestFor(input, globals, selected), maxProofNodes);
            const summary = summarize(source.ir, metadata, proof);
            cases.push({ input: input.id, proof, summary });
            if (summary.failures.some(item => item.answer.status === "no")) {
                const witnessInput = concreteInput(input);
                assert.ok(isConcrete(witnessInput));
                const witnessProof = derive(kernel, requestFor(witnessInput, globals, selected), maxProofNodes);
                const witnessSummary = summarize(source.ir, metadata, witnessProof);
                if (witnessSummary.failures.some(item => item.answer.status === "no") && witnessSummary.unknowns.length === 0) counterexamples.push({ input: input.id,
                    concreteInput: witnessInput, proof: witnessProof, summary: witnessSummary,
                    scope: "Concrete source-transfer counterexample to a supplied boundary/binding contract. This witness refutes; finite witnesses never establish a universal entry." });
            }
        } catch (error) {
            if (error.code !== "FLOW_RESOURCE_LIMIT") throw error;
            reasons.push({ reason: "analysis-resource-limit", input: input.id, limit: maxProofNodes }); break;
        }
    }
    const status = counterexamples.length ? "refuted-by-concrete-source-transfer" : !reasons.length && cases.length === cover.cases.length && cases.every(item => item.summary.status === "established-for-supplied-views") ? "established-for-supplied-views" : "unknown";
    const payload = { version: "source-flow-preservation-v1", directory: resolve(directory), identities: source.identities, metadata: source.metadata, ir: source.ir,
        entry: selected, options: { maxProofNodes, domainLimits }, cover, cases, counterexamples, reasons, status,
        property: "All supplied closed input graphs and compatible aliases are covered. Every represented source path uses actual heap flow; binding/call/result and visible-input contracts hold. Intermediate annotations are not treated as heap invariants.",
        trust: ["Pinned TypeScript source/IR and structured type metadata", "Ordinary fixed plain tuples/scalars at this entry; no getters, proxies, prototypes or ambient aliases into module/captured heap", "Native primitive binary64/string operations in exact source order and intact source-resolved two-argument Math.max", "Finite input-cover construction and local transfer rule implementation"],
        exclusions: ["No arbitrary hidden caller-view or module/captured lifecycle guarantee", "No quantified generic preservation by bound substitution", "Recursive input schemas, call cycles, repeated location/type obligations and external/reentrant capabilities remain unknown; finite acyclic values may satisfy recursive result schemas by finite unfolding", "No emitter or runtime guard wrapper", "String concatenation and primitive truthiness are source abstract semantics; not a correspondence claim for the frozen Number/boolean-only interpreter", "The local verifier shares a small rule kernel with the producer; it checks every supplied premise/conclusion but is not a mechanized proof of that kernel"] };
    unchanged(); return freeze({ payload, certificateSha256: digest(payload) });
}
export function verifyFlowCertificate(certificate) {
    unchanged(); assert.equal(digest(certificate.payload), certificate.certificateSha256, "Certificate digest differs");
    const p = certificate.payload, source = basis(p.directory);
    assert.deepEqual(p.identities, source.identities); assert.deepEqual(p.ir, source.ir); assert.deepEqual(p.metadata, source.metadata);
    const split = p.entry.export?.lastIndexOf("#");
    const entry = entrySelection(source.ir, source.metadata.payload, p.entry.kind === "exported-owned-code" ? { file: p.entry.export.slice(0, split), exportName: p.entry.export.slice(split + 1) } : { code: p.entry.code });
    assert.deepEqual(entry, p.entry);
    const cover = coverInputs(source.metadata.payload.typeGraph, source.metadata.payload.functions[p.entry.code].parameterType, p.options.domainLimits);
    assert.deepEqual(cover, p.cover, "Domain cover differs");
    const globals = moduleGlobals(source.ir), kernel = engine(source.ir, source.metadata.payload);
    const required = requiredReasons(source.metadata.payload, entry, globals, cover);
    assert.deepEqual(p.reasons.slice(0, required.length), required);
    assert.ok(p.reasons.slice(required.length).every(item => item.reason === "analysis-resource-limit" && item.limit === p.options.maxProofNodes));
    if (required.length) assert.equal(p.cases.length, 0, "Unsupported entry cannot carry a fabricated establishment");
    for (const item of p.cases) {
        const input = cover.cases.find(candidate => candidate.id === item.input); assert.ok(input);
        checkDerivation(kernel, item.proof, requestFor(input, globals, p.entry));
        assert.deepEqual(summarize(source.ir, source.metadata.payload, item.proof), item.summary);
    }
    for (const witness of p.counterexamples) {
        const input = cover.cases.find(candidate => candidate.id === witness.input); assert.ok(input);
        assert.deepEqual(concreteInput(input), witness.concreteInput);
        assert.ok(isConcrete(witness.concreteInput));
        checkDerivation(kernel, witness.proof, requestFor(witness.concreteInput, globals, p.entry));
        const summary = summarize(source.ir, source.metadata.payload, witness.proof);
        assert.deepEqual(summary, witness.summary);
        assert.ok(summary.failures.some(item => item.answer.status === "no") && summary.unknowns.length === 0);
    }
    const complete = cover.status === "covered" && p.cases.length === cover.cases.length && new Set(p.cases.map(item => item.input)).size === cover.cases.length;
    const established = complete && p.reasons.length === 0 && p.cases.every(item => item.summary.status === "established-for-supplied-views");
    assert.equal(p.status, p.counterexamples.length ? "refuted-by-concrete-source-transfer" : established ? "established-for-supplied-views" : "unknown");
    return freeze({ status: p.counterexamples.length ? "verified-concrete-contract-counterexample" : established ? "verified-supplied-view-preservation" : "verified-partial-obligations; preservation-unknown", certificateSha256: certificate.certificateSha256,
        entry: p.entry, completeInputCover: complete, cases: p.cases.length, summary: p.cases.map(item => item.summary),
        trust: "Pinned source/IR/type metadata, finite domain cover, and local transfer rule kernel; no general TypeScript soundness or unseen caller alias guarantee" });
}
