import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { inspectStateSourceProject } from "./pure-state-source.mjs";
import { stringifyWire } from "./pure-number-wire.mjs";

// Source-derived scalar replacement, deliberately separate from the source
// preservation certificate. The public entry below requires both checks.
export const REGION_LOWERING_VERSION = "pure-private-region-lowering-v1";
const hash = value => createHash("sha256").update(value).digest("hex");
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const ts = createRequire(import.meta.url)(resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js"));
function substituteIdentifiers(text, substitutions) {
    const scanner = ts.createScanner(ts.ScriptTarget.ESNext, false, ts.LanguageVariant.Standard, text);
    let answer = "", offset = 0;
    for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
        const start = scanner.getTokenPos(), end = scanner.getTextPos(), spelling = text.slice(start, end);
        answer += text.slice(offset, start) + (token === ts.SyntaxKind.Identifier ? substitutions.get(spelling) ?? spelling : spelling);
        offset = end;
    }
    return answer + text.slice(offset);
}
const refusal = (code, detail, node) => { throw Object.assign(new Error(detail), { code, node }); };
const scalar = (text, schema, refs = []) => ({ kind: "scalar", text, schema, refs });
const union = (...sets) => [...new Set(sets.flat())];
const clone = state => ({ env: new Map(state.env), heap: new Map([...state.heap].map(([id, cell]) => [id, { ...cell, items: [...cell.items] }])), lines: [], materialized: new Map(state.materialized) });
const storageStamp = state => JSON.stringify({ env: [...state.env], heap: [...state.heap], materialized: [...state.materialized] });

function compileIR(ir, entries) {
    const { nodes, functions, schemas } = ir;
    const globals = new Map(), targets = new Map(), compiling = new Set();
    const helpers = [], maps = [], typeDeclarations = new Map();
    const typeNames = new Map(), internedTypes = new Map(), functionTypes = [];
    const syntheticSchemas = new Map(), syntheticIds = new Map();
    const schemaAt = id => syntheticSchemas.get(id) ?? schemas[id];
    const synthetic = schema => {
        const key = JSON.stringify(schema);
        if (!syntheticIds.has(key)) { const id = `S${syntheticSchemas.size}`; syntheticIds.set(key, id); syntheticSchemas.set(id, schema); }
        return syntheticIds.get(key);
    };
    const schemaUnion = (left, right) => left === right ? left : synthetic({ kind: "union", choices: [left, right] });
    let serial = 0, allocation = 0, branch = 0;
    const numberSchema = schemas.findIndex(item => item.kind === "scalar" && item.name === "number");
    const booleanSchema = schemas.findIndex(item => item.kind === "union" && item.choices.length === 2 && item.choices.every(id => schemas[id].kind === "literal" && typeof schemas[id].value === "boolean"));
    const internType = (name, body) => {
        if (internedTypes.has(body)) return internedTypes.get(body);
        internedTypes.set(body, name); typeDeclarations.set(name, body); return name;
    };
    const type = id => {
        if (id === -1) return "boolean";
        if (schemaAt(id)?.kind === "scalar") return schemaAt(id).name;
        if (typeNames.has(id)) return typeNames.get(id);
        const name = `TData${id}`;
        const item = schemaAt(id);
        if (!item) refusal("TYPE_SCHEMA", `Missing schema ${id}`);
        let body;
        if (item.kind === "scalar") body = item.name;
        else if (item.kind === "literal") body = JSON.stringify(item.value);
        else if (item.kind === "tuple") body = `[${item.items.map(type).join(", ")}]`;
        else if (item.kind === "union") body = [...new Set(item.choices.map(type))].sort().join(" | ");
        else refusal("TYPE_SCHEMA", `Unproved generated type ${item.kind}`);
        const canonical = internType(name, body); typeNames.set(id, canonical); return canonical;
    };
    const localType = type;
    const literal = (value, schema = null) => {
        if (value !== null && typeof value === "object" || value === undefined) refusal("LITERAL", "Undefined or opaque literal is outside the pure target");
        if (typeof value === "number" && !Number.isFinite(value)) refusal("LITERAL", "Nonfinite source literal needs an explicit source expression");
        const existing = schemas.findIndex(item => item.kind === "literal" && Object.is(item.value, value));
        const id = schema ?? (existing < 0 ? synthetic({ kind: "literal", value }) : existing);
        return scalar(Object.is(value, -0) ? "-0" : JSON.stringify(value), id);
    };
    for (const global of ir.globals) {
        for (const item of nodes[global.statement].declarations) {
            const value = nodes[item.expression];
            if (value.kind === "literal") globals.set(item.binding, literal(value.value, item.schema));
            else if (value.kind === "closure") globals.set(item.binding, { kind: "code", code: value.code });
            else refusal("GLOBAL", "Only immutable source literals and owned code are available", item.expression);
        }
    }
    const line = (state, expression, schema, node, role = "source-operation") => {
        const name = `v${serial++}`;
        const value = scalar(name, schema, [name]);
        values.set(name, schema);
        state.lines.push({ name, schema, expression, node, role });
        maps.push({ node, role, target: name });
        return value;
    };
    const expression = (text, refs = []) => ({ text, refs });
    const asScalar = (value, node) => {
        if (value.kind !== "scalar") refusal("OBSERVABLE_IDENTITY", "Reference identity or callable value cannot be a scalar operand", node);
        return value;
    };
    const fieldSchema = (schema, index) => {
        const item = schemaAt(schema);
        if (item?.kind !== "tuple" || index >= item.items.length) refusal("PROJECTION_TYPE", "Only established fixed tuple fields can be projected");
        return item.items[index];
    };
    const primitive = schema => schemaAt(schema)?.kind === "scalar" || schemaAt(schema)?.kind === "literal" || schemaAt(schema)?.kind === "union" && schemaAt(schema).choices.every(primitive);
    const numeric = schema => schemaAt(schema)?.kind === "scalar" && schemaAt(schema).name === "number"
        || schemaAt(schema)?.kind === "literal" && typeof schemaAt(schema).value === "number"
        || schemaAt(schema)?.kind === "union" && schemaAt(schema).choices.every(numeric);
    function materialize(value, state, node) {
        if (value.kind === "scalar" || value.kind === "borrowed") return value;
        if (value.kind !== "location") refusal("ESCAPING_CLOSURE", "Owned code cannot escape a pure region", node);
        if (state.materialized.has(value.id)) return state.materialized.get(value.id);
        const cell = state.heap.get(value.id);
        if (!cell || cell.materializing) refusal("CYCLIC_RESULT", "Cyclic result materialization is not established", node);
        cell.materializing = true;
        const items = cell.items.map(item => materialize(item, state, node));
        cell.materializing = false;
        const resultSchema = synthetic({ kind: "tuple", items: items.map(item => item.schema) });
        const out = line(state, expression(`[${items.map(item => item.text).join(", ")}]`, union(...items.map(item => item.refs))), resultSchema, node, "materialize-retained-location");
        state.materialized.set(value.id, out);
        maps.push({ node, role: "retained-location", allocation: value.id, allocationNode: cell.node, target: out.text });
        return out;
    }
    function evaluate(id, state) {
        const node = nodes[id];
        switch (node.kind) {
            case "literal": return literal(node.value);
            case "variable": {
                const value = state.env.get(node.binding) ?? globals.get(node.binding);
                if (!value) refusal("UNRESOLVED_BINDING", "No exact value for source binding", id);
                return value;
            }
            case "array": {
                const items = node.items.map(item => evaluate(item, state));
                const identity = `a${allocation++}`;
                state.heap.set(identity, { node: id, schema: node.schema, items });
                maps.push({ node: id, role: "fresh-private-location", allocation: identity });
                return { kind: "location", id: identity, schema: node.schema };
            }
            case "get": {
                const base = evaluate(node.base, state);
                if (base.kind === "location") {
                    const cell = state.heap.get(base.id);
                    if (!cell || !Object.hasOwn(cell.items, node.index)) refusal("PRIVATE_READ", "No exact private slot value", id);
                    maps.push({ node: id, role: "read-replaced-by-current-ssa", allocation: base.id, index: node.index, value: cell.items[node.index] });
                    return cell.items[node.index];
                }
                if (base.kind !== "borrowed") refusal("READ", "Only exact private or fixed borrowed tuple reads are supported", id);
                const schema = fieldSchema(base.schema, node.index);
                const read = line(state, expression(`${base.text}[${node.index}]`, base.refs), schema, id, "borrowed-read");
                return primitive(schema) ? read : { ...read, kind: "borrowed" };
            }
            case "assign": {
                const base = evaluate(node.base, state);
                if (base.kind !== "location" || state.materialized.has(base.id)) refusal("PUBLIC_WRITE", "Mutation must target an unexposed fresh region", id);
                const cell = state.heap.get(base.id), old = cell.items[node.index];
                if (!old) refusal("PRIVATE_WRITE", "No exact target slot", id);
                const right = evaluate(node.right, state);
                const value = node.operator === "=" ? right : binary(node.operator.slice(0, -1), old, right, state, id);
                cell.items[node.index] = value;
                maps.push({ node: id, role: "write-erased-to-ssa", allocation: base.id, index: node.index, operator: node.operator, old, right, value, order: "capture-reference-and-old-before-rhs" });
                return value;
            }
            case "binary": return binary(node.operator, evaluate(node.left, state), evaluate(node.right, state), state, id);
            case "unary": {
                const value = asScalar(evaluate(node.expression, state), id);
                if (!numeric(value.schema)) refusal("NUMBER_DOMAIN", "Unary source value is not established Number", id);
                return line(state, expression(`-${value.text}`, value.refs), numberSchema, id);
            }
            case "conditional": {
                const condition = asScalar(evaluate(node.condition, state), id);
                const yes = clone(state), no = clone(state);
                const yesValue = evaluate(node.yes, yes), noValue = evaluate(node.no, no);
                if (yes.lines.length || no.lines.length || yesValue.kind !== "scalar" || noValue.kind !== "scalar"
                    || storageStamp(yes) !== storageStamp(state) || storageStamp(no) !== storageStamp(state)) refusal("EXPRESSION_BRANCH", "Effectful expression branches require continuation splitting", id);
                const schema = schemaUnion(yesValue.schema, noValue.schema);
                return line(state, expression(`${condition.text} ? ${yesValue.text} : ${noValue.text}`, union(condition.refs, yesValue.refs, noValue.refs)), schema, id, "source-conditional");
            }
            case "call": {
                const callee = evaluate(node.callee, state);
                if (callee.kind !== "code") refusal("EXTERNAL_CALL", "Only verified owned closed code calls are allowed", id);
                if (!entries.includes(callee.code)) refusal("UNCERTIFIED_CALL", "Call target lacks an independently verified region certificate", id);
                const args = node.args.flatMap(arg => {
                    const value = evaluate(arg.expression, state);
                    if (!arg.spread) return [materialize(value, state, id)];
                    if (value.kind !== "location") refusal("SPREAD", "Only exact fresh tuple spreads are supported", id);
                    return state.heap.get(value.id).items.map(item => materialize(item, state, id));
                });
                compileFunction(callee.code);
                if (!primitive(node.resultSchema)) refusal("CALL_RESULT", "Owned structured call results require interprocedural allocation identities", id);
                return line(state, expression(`code${callee.code}(${args.map(item => item.text).join(", ")})`, union(...args.map(item => item.refs))), node.resultSchema, id, "owned-call");
            }
            case "intrinsic": {
                const args = node.args.map(arg => { if (arg.spread) refusal("INTRINSIC", "Intrinsic spread is not established", id); return asScalar(evaluate(arg.expression, state), id); });
                if (node.intrinsic !== "Math.max" || args.length !== 2 || args[0].text !== "0" || !node.binding?.object.length || !node.binding?.property.length) refusal("INTRINSIC", "Only exactly resolved Math.max(+0, Number) is lowered", id);
                if (!numeric(args[1].schema)) refusal("NUMBER_DOMAIN", "Intrinsic operand is not established Number", id);
                const local = clone(state);
                const compare = line(local, expression(`${args[1].text} <= 0`, args[1].refs), booleanSchema, id, "max-zero-comparison");
                maps.push({ node: id, role: "intrinsic-premise", premise: "intact resolved standard Math.max; second operand primitive Number; +0 first argument" });
                const helper = lift({ lines: local.lines, result: expression(`${compare.text} ? 0 : ${args[1].text}`, union(compare.refs, args[1].refs)), schema: node.resultSchema });
                maps.push({ node: id, role: "intrinsic-helper", helper: helper.name, live: helper.live });
                return line(state, expression(helper.call, helper.live), node.resultSchema, id, "max-zero-selection");
            }
            case "closure": refusal("ESCAPING_CLOSURE", "Local closure allocation requires a separate ownership proof", id); break;
            default: refusal("REGION_EXPRESSION", `Unsupported expression ${node.kind}`, id);
        }
    }
    function binary(operator, leftValue, rightValue, state, id) {
        const left = asScalar(leftValue, id), right = asScalar(rightValue, id);
        if (!["+", "-", "*", "/", ">", ">=", "<=", "===", "!=="].includes(operator)) refusal("OPERATOR", `Target does not admit ${operator}`, id);
        if (!["===", "!=="].includes(operator) && (!numeric(left.schema) || !numeric(right.schema))) refusal("NUMBER_DOMAIN", "Primitive arithmetic needs Number values derived from flow", id);
        const schema = ["+", "-", "*", "/"].includes(operator) ? numberSchema : booleanSchema;
        return line(state, expression(`${left.text} ${operator} ${right.text}`, union(left.refs, right.refs)), schema, id);
    }
    const statements = id => nodes[id].kind === "block" ? nodes[id].statements : [id];
    function finish(todo, state, returnSchema) {
        if (!todo.length) refusal("FALLTHROUGH", "No established result on this control path");
        const [id, ...tail] = todo, node = nodes[id];
        if (node.kind === "block") return finish([...node.statements, ...tail], state, returnSchema);
        if (node.kind === "declare") {
            for (const item of node.declarations) state.env.set(item.binding, evaluate(item.expression, state));
            return finish(tail, state, returnSchema);
        }
        if (node.kind === "discard") { evaluate(node.expression, state); return finish(tail, state, returnSchema); }
        if (node.kind === "return") {
            const value = materialize(evaluate(node.expression, state), state, id);
            return { lines: state.lines, result: expression(value.text, value.refs), schema: returnSchema };
        }
        if (node.kind === "throw") refusal("THROW", "Pure region must have a total established return", id);
        if (node.kind === "if") {
            const condition = asScalar(evaluate(node.condition, state), id);
            // A branch containing only private assignments can join by scalar
            // phi values. No operation is lifted across the branch and the
            // returned product is still constructed only once.
            const savedMapLength = maps.length, savedSerial = serial, savedAllocation = allocation;
            const phiYes = clone(state), phiNo = clone(state);
            const plainRead = valueId => {
                const value = nodes[valueId];
                return value.kind === "literal" || value.kind === "variable"
                    || value.kind === "get" && plainRead(value.base);
            };
            const transfer = (ids, target) => {
                for (const statementId of ids) {
                    const statement = nodes[statementId];
                    if (statement.kind === "block") { if (!transfer(statement.statements, target)) return false; }
                    else if (statement.kind === "discard" && nodes[statement.expression].kind === "assign"
                        && nodes[statement.expression].operator === "=" && plainRead(nodes[statement.expression].base)
                        && plainRead(nodes[statement.expression].right)) evaluate(statement.expression, target);
                    else return false;
                }
                return true;
            };
            const transferYes = transfer(statements(node.yes), phiYes);
            const transferNo = node.no == null || transfer(statements(node.no), phiNo);
            const joinable = transferYes && transferNo && phiYes.lines.length === 0 && phiNo.lines.length === 0
                && phiYes.heap.size === state.heap.size && phiNo.heap.size === state.heap.size;
            if (joinable) {
                for (const [location, cell] of state.heap) {
                    const yesCell = phiYes.heap.get(location), noCell = phiNo.heap.get(location);
                    for (let index = 0; index < cell.items.length; index++) {
                        const yes = yesCell.items[index], no = noCell.items[index];
                        if (yes === no) continue;
                        if (yes.kind !== "scalar" || no.kind !== "scalar") refusal("REFERENCE_PHI", "Conditional alias joins need a distinct region proof", id);
                        const schema = schemaUnion(yes.schema, no.schema);
                        cell.items[index] = line(state, expression(`${condition.text} ? ${yes.text} : ${no.text}`, union(condition.refs, yes.refs, no.refs)), schema, id, "private-slot-phi");
                        maps.push({ node: id, role: "conditional-write-join", allocation: location, index, yes, no, target: cell.items[index].text });
                    }
                }
                return finish(tail, state, returnSchema);
            }
            maps.length = savedMapLength; serial = savedSerial; allocation = savedAllocation;
            const yesState = clone(state), noState = clone(state);
            const yesBody = finish([...statements(node.yes), ...tail], yesState, returnSchema);
            const noBody = finish([...(node.no == null ? [] : statements(node.no)), ...tail], noState, returnSchema);
            const yes = lift(yesBody), no = lift(noBody);
            maps.push({ node: id, role: "branch-continuation", yes: yes.name, no: no.name, yesLive: yes.live, noLive: no.live });
            return { lines: state.lines, result: expression(`${condition.text} ? ${yes.call} : ${no.call}`, union(condition.refs, yes.live, no.live)), schema: returnSchema };
        }
        refusal("REGION_STATEMENT", `Unsupported statement ${node.kind}`, id);
    }
    const values = new Map();
    function lift(body) {
        const locals = new Set(body.lines.map(item => item.name));
        const live = union(...body.lines.map(item => item.expression.refs), body.result.refs).filter(name => !locals.has(name));
        if (body.lines.length === 0 && live.length === 0) return { name: null, live, call: body.result.text };
        const name = `branch${branch++}`;
        for (const item of body.lines) values.set(item.name, item.schema);
        const params = live.map(value => { if (!values.has(value)) refusal("BRANCH_LIVE_TYPE", `Missing source value type for ${value}`); return { name: value, schema: values.get(value) }; });
        helpers.push({ name, params, body });
        return { name, live, call: `${name}(${live.join(", ")})` };
    }
    function compileFunction(code) {
        if (targets.has(code)) return;
        if (compiling.has(code)) refusal("RECURSION", "Private-region termination for recursive calls is unestablished");
        compiling.add(code);
        const fn = functions[code];
        if (!fn) refusal("ENTRY", "No source code at this ID");
        const name = `args${code}`;
        values.set(name, fn.parameterSchema);
        const state = { env: new Map([[fn.parameter, { kind: "borrowed", text: name, refs: [name], schema: fn.parameterSchema }]]), heap: new Map(), lines: [], materialized: new Map() };
        const body = finish(statements(fn.body), state, fn.returnSchema);
        targets.set(code, { name: `code${code}`, rest: name, parameterSchema: fn.parameterSchema, body });
        compiling.delete(code);
    }
    entries.forEach(compileFunction);
    const wrap = text => {
        if (text.length <= 80) return text;
        const array = text.match(/^(.*?= )\[(.*)\];$/);
        if (array) return `${array[1]}[\n${array[2].split(", ").map(item => `${text.startsWith("    ") ? "        " : "    "}${item},`).join("\n")}\n${text.startsWith("    ") ? "    " : ""}];`;
        return text;
    };
    const emitBody = (body, substitute = text => text) => [
        ...body.lines.map(item => `    const ${item.name}: ${localType(item.schema)} = ${substitute(item.expression.text)};`),
        `    return ${substitute(body.result.text)};`
    ].map(wrap).join("\n");
    const emittedHelpers = helpers.map(item => {
        const preferred = `T${item.name[0].toUpperCase()}${item.name.slice(1)}`;
        const argsType = internType(`${preferred}Args`, `[${item.params.map(param => type(param.schema)).join(", ")}]`);
        const fnType = internType(preferred, `(...args: ${argsType}) => ${type(item.body.schema)}`);
        functionTypes.push(fnType);
        const substitutions = new Map(item.params.map((param, index) => [param.name, `args[${index}]`]));
        const replace = text => substituteIdentifiers(text, substitutions);
        return `const ${item.name}: ${fnType} = (...args) => {\n${emitBody(item.body, replace)}\n};`;
    });
    const emittedTargets = [...targets.values()].map(item => {
        const fnType = internType(`TCode${item.name.slice(4)}`, `(...args: ${type(item.parameterSchema)}) => ${type(item.body.schema)}`);
        functionTypes.push(fnType);
        return `const ${item.name}: ${fnType} = (...${item.rest}) => {\n${emitBody(item.body)}\n};`;
    });
    const names = [...typeDeclarations.keys()].sort();
    const typesText = [...typeDeclarations].map(([name, body]) => wrap(`type ${name} = ${body};`)).join("\n") + `\n\nexport type {\n${names.map(name => `    ${name},`).join("\n")}\n};\n`;
    const usedDataTypes = [...new Set([...targets.values(), ...helpers].flatMap(item => item.body.lines.map(line => localType(line.schema))))];
    const imports = union(functionTypes, usedDataTypes).filter(name => name.startsWith("T")).sort();
    const codeText = `import type {\n${imports.map(name => `    ${name},`).join("\n")}\n} from "./region.types.ts";\n\n${[...emittedHelpers, ...emittedTargets].join("\n\n")}\n\nexport { ${entries.map(code => `code${code}`).join(", ")} };\n`;
    const retained = new Set(maps.filter(item => item.role === "retained-location").map(item => item.allocation));
    const regions = maps.filter(item => item.role === "fresh-private-location").map(item => ({ ...item, disposition: retained.has(item.allocation) ? "materialized-on-return-or-owned-call" : "erased-unobservable-private-storage" }));
    return { codeText, typesText, maps, regions, entryCodes: entries, helperCount: helpers.length };
}

export async function lowerPrivateRegions(directory, certificates, entries) {
    const { verifyFlowCertificate } = await import("./source-flow-preservation.mjs");
    const verified = [];
    const source = inspectStateSourceProject(directory);
    assert.equal(source.result.accepted, true);
    assert.deepEqual([...new Set(entries)].sort(), [...entries].sort(), "Duplicate selected code");
    assert.equal(certificates.length, entries.length, "Every entry and owned callee requires its own certificate");
    for (const certificate of certificates) {
        assert.equal(resolve(certificate.payload.directory), resolve(directory), "Certificate source directory differs");
        assert.equal(certificate.payload.identities.irSha256, source.result.irSha256, "Certificate IR differs");
        const checked = await verifyFlowCertificate(certificate);
        if (checked.status !== "verified-supplied-view-preservation" || !checked.completeInputCover) refusal("PRESERVATION_UNKNOWN", "Full supplied-view preservation has not been checked");
        for (const summary of checked.summary) {
            if (!summary.noPublicWrites || summary.callerVisibleWrites.length || summary.restWrites.length) refusal("PUBLIC_WRITE", "Caller-visible or rest-tuple writes cannot be erased");
            if (!summary.noExternalCalls || summary.unknowns.length) refusal("EXTERNAL_CALL", "Unknown/external control cannot enter a pure region");
            if (summary.throws || summary.escapedClosures.length) refusal("ESCAPE_OR_THROW", "Escaping closures and throws need a different representation");
            if (summary.observedIdentity.length) refusal("OBSERVABLE_IDENTITY", "The source observes storage identity");
        }
        verified.push(checked);
    }
    assert.deepEqual(verified.map(item => item.entry.code).sort(), [...entries].sort(), "Certificate entry set differs");
    const output = compileIR(source.ir, entries);
    const provenWrites = [...new Set(verified.flatMap(item => item.summary.flatMap(summary => summary.privateWrites.map(write => write.node))))].sort((a, b) => a - b);
    const erasedWrites = [...new Set(output.maps.filter(item => item.role === "write-erased-to-ssa").map(item => item.node))].sort((a, b) => a - b);
    assert.deepEqual(erasedWrites, provenWrites, "Every erased source write must join a verified private transfer");
    const sourceCoverage = { privateWriteNodes: provenWrites, erasedWriteNodes: erasedWrites, exactWriteJoin: true };
    return { status: "lowered-with-checked-source-premises", source: source.result, compiler: compilerIdentity(),
        certificates: verified.map(item => ({ code: item.entry.code, certificateSha256: item.certificateSha256, status: item.status, cases: item.cases })),
        sourceCoverage, ...output, outputSha256: hash(stringifyWire({ codeText: output.codeText, typesText: output.typesText, maps: output.maps, regions: output.regions })),
        scope: "Source-derived private-region elimination with checked source preservation and escape premises. Correctness of emitted expressions remains a separate translation obligation supported here by bounded native/source/generated/interpreter correspondence. No general translation theorem is claimed; primitive Number semantics and intact resolved Math.max are explicit premises." };
}

export function derivePrivateRegionCandidate(directory, entries) {
    const source = inspectStateSourceProject(directory);
    assert.equal(source.result.accepted, true, "Source migration extraction must succeed");
    const output = compileIR(source.ir, entries);
    return { status: "uncertified-candidate", source: source.result, ...output,
        outputSha256: hash(stringifyWire({ codeText: output.codeText, typesText: output.typesText, maps: output.maps, regions: output.regions })) };
}

export function compilerIdentity() {
    return { version: REGION_LOWERING_VERSION, sha256: hash(readFileSync(new URL(import.meta.url))) };
}
