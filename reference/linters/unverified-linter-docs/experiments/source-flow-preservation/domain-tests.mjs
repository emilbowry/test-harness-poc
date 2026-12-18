import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
    INPUT_COVER_VERSION, coverInputs, domainFromLiteral, domainIncludes,
    domainIntersection, domainIsNumber, domainIsString, domainWitness,
    instantiateInputCase, scalarFitsType,
} from "./domain.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const experimentRoot = dirname(here);
const hash = value => createHash("sha256").update(value).digest("hex");
const schema = builder => {
    const graph = [];
    const add = node => { const id = graph.length; graph.push({ id, ...node }); return id; };
    const api = {
        p: name => add({ kind: "primitive", name }),
        n: atom => add({ kind: "number-literal", atom }),
        s: value => add({ kind: "literal", value }),
        t: (...types) => add({ kind: "tuple", readonly: false, elements: types.map(type => ({ type, flags: 1 })) }),
        u: (...choices) => add({ kind: "union", choices }), add,
    };
    return { graph, root: builder(api) };
};
const cover = ({ graph, root }, options) => coverInputs(graph, root, options);

// This matcher is independent of partition construction: it checks a concrete
// rooted object graph against a produced case, requiring distinct locations to
// have distinct array identities and equal terms to hold equal scalar values.
function caseAdmits(inputCase, args) {
    const cells = new Map(inputCase.heap.map(cell => [cell.location, cell]));
    const locationObjects = new Map(), objectLocations = new Map(), terms = new Map();
    function cell(location, actual) {
        if (!Array.isArray(actual)) return false;
        if (locationObjects.has(location)) return locationObjects.get(location) === actual;
        if (objectLocations.has(actual)) return false;
        const specification = cells.get(location);
        if (!specification || actual.length !== specification.items.length) return false;
        locationObjects.set(location, actual); objectLocations.set(actual, location);
        return specification.items.every((value, index) => {
            if (value.kind === "ref") return cell(value.location, actual[index]);
            let literal;
            try { literal = domainFromLiteral(actual[index]); } catch { return false; }
            if (!domainIncludes(value.domain, literal)) return false;
            if (terms.has(value.term.id)) return Object.is(terms.get(value.term.id), actual[index]);
            terms.set(value.term.id, actual[index]); return true;
        });
    }
    return cell(inputCase.argsLocation, args);
}

export function runDomainTests() {
    const tests = [], certificateJoins = [];
    const test = (name, body) => { body(); tests.push(name); };
    test("number-domain retains NaN, infinities and both signed zeros", () => {
        for (const value of [NaN, Infinity, -Infinity, -0, 0, 1, -1, Number.MIN_VALUE, Number.MAX_VALUE]) assert.ok(domainIncludes({ kind: "number" }, domainFromLiteral(value)));
        assert.ok(domainIsNumber({ kind: "zero" }));
        assert.ok(domainIsString(domainFromLiteral("x")));
        assert.equal(domainIncludes({ kind: "zero" }, domainFromLiteral(1)), false);
        assert.equal(domainIncludes(domainFromLiteral(0), domainFromLiteral(-0)), false);
        assert.equal(domainIntersection(domainFromLiteral(0), domainFromLiteral(-0)), null);
        assert.deepEqual(domainIntersection({ kind: "number" }, { kind: "zero" }), { kind: "zero" });
        assert.ok(Object.is(domainWitness(domainFromLiteral(-0)), -0));
        assert.ok(Number.isNaN(domainWitness(domainFromLiteral(NaN))));
    });
    test("scalar type membership is collective across finite union alternatives", () => {
        const data = schema(({ p, s, n, t, u }) => t(p("number"), p("string"), u(s(true), s(false)), n("0")));
        const ids = data.graph[data.root].elements.map(item => item.type);
        assert.equal(scalarFitsType({ kind: "number" }, data.graph, ids[0]).status, "yes");
        assert.equal(scalarFitsType({ kind: "boolean" }, data.graph, ids[2]).status, "yes");
        assert.equal(scalarFitsType(domainFromLiteral(-0), data.graph, ids[3]).status, "yes");
        assert.equal(scalarFitsType({ kind: "number" }, data.graph, ids[3]).status, "no");
        assert.equal(scalarFitsType({ kind: "number" }, data.graph, data.root).status, "no");
    });
    test("fresh rest has no alias candidates", () => {
        const result = cover(schema(({ t }) => t(t())));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 1);
        const concrete = instantiateInputCase(result.cases[0]);
        assert.notEqual(concrete.args, concrete.args[0]);
        assert.equal(result.cases[0].partition.freshRestExcluded, "rest");
        assert.equal(result.cases[0].heap.filter(cell => cell.origin === "rest").length, 1);
    });
    test("empty nested cells enumerate Bell partitions", () => {
        for (const [count, expected] of [[0, 1], [1, 1], [2, 2], [3, 5], [4, 15]]) {
            const result = cover(schema(({ t }) => { const empty = t(); return t(...Array(count).fill(empty)); }));
            assert.equal(result.status, "covered"); assert.equal(result.cases.length, expected);
            assert.equal(result.evidence.partitionsExamined, expected);
        }
    });
    test("parent aliases force child alias congruence", () => {
        const result = cover(schema(({ t }) => { const empty = t(), parent = t(empty); return t(parent, parent); }));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 3);
        const shapes = result.cases.map(item => {
            const { args } = instantiateInputCase(item);
            return [args[0] === args[1], args[0][0] === args[1][0]];
        });
        assert.deepEqual(shapes.sort(), [[false, false], [false, true], [true, true]].sort());
        assert.equal(result.evidence.partitionsExamined, 15);
    });
    test("cross-depth compatible aliases are included", () => {
        const result = cover(schema(({ t }) => { const empty = t(); return t(empty, t(empty)); }));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 2);
        assert.ok(result.cases.some(item => { const { args } = instantiateInputCase(item); return args[0] === args[1][0]; }));
    });
    test("same-cell scalar types intersect and impossible merges are rejected", () => {
        const incompatible = cover(schema(({ n, t }) => t(t(n("0")), t(n("1")))));
        assert.equal(incompatible.status, "covered"); assert.equal(incompatible.cases.length, 1);
        const compatible = cover(schema(({ p, n, t }) => t(t(p("number")), t(n("0")))));
        assert.equal(compatible.status, "covered"); assert.equal(compatible.cases.length, 2);
        const merged = compatible.cases.find(item => item.args[0].location === item.args[1].location);
        assert.ok(merged);
        const shared = merged.heap.find(cell => cell.location === merged.args[0].location);
        assert.deepEqual(shared.items[0].domain, { kind: "zero" });
        const concrete = instantiateInputCase(merged, () => -0);
        assert.equal(concrete.args[0], concrete.args[1]); assert.ok(Object.is(concrete.args[0][0], -0));
    });
    test("distinct scalar terms never require different scalar values", () => {
        const result = cover(schema(({ p, t }) => t(p("number"), p("number"))));
        const item = result.cases[0];
        assert.notEqual(item.args[0].term.id, item.args[1].term.id);
        assert.ok(caseAdmits(item, [0, 0])); assert.ok(caseAdmits(item, [NaN, NaN]));
        assert.ok(caseAdmits(item, [-0, 0]));
    });
    test("whole union alternatives preserve tag and payload correlation", () => {
        const result = cover(schema(({ p, s, t, u }) => t(u(t(s("number"), p("number")), t(s("text"), p("string"))))));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 2);
        assert.ok(result.cases.some(item => caseAdmits(item, [["number", NaN]])));
        assert.ok(result.cases.some(item => caseAdmits(item, [["text", "value"]])));
        assert.equal(result.cases.some(item => caseAdmits(item, [["number", "value"]])), false);
        assert.equal(result.cases.some(item => caseAdmits(item, [["text", 1]])), false);
    });
    test("whole public rest unions retain alternatives", () => {
        const result = cover(schema(({ p, t, u }) => u(t(p("number")), t(p("string"), p("boolean")))));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 2);
        assert.ok(result.cases.some(item => caseAdmits(item, [Infinity])));
        assert.ok(result.cases.some(item => caseAdmits(item, ["", true])));
        assert.equal(result.cases.some(item => caseAdmits(item, [0, true])), false);
    });
    test("finite concrete sample graph family is covered with no extra scalar families", () => {
        const result = cover(schema(({ p, t, u }) => { const cell = t(u(p("number"), p("string"))); return t(cell, cell); }));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 6);
        const values = [0, -0, NaN, Infinity, -Infinity, "", "x"];
        for (const left of values) {
            const shared = [left];
            assert.ok(result.cases.some(item => caseAdmits(item, [shared, shared])));
            for (const right of values) assert.ok(result.cases.some(item => caseAdmits(item, [[left], [right]])));
        }
        assert.equal(result.cases.some(item => caseAdmits(item, [[true], [0]])), false);
    });
    test("all primitive domains materialize without JSON erasure", () => {
        const result = cover(schema(({ p, t }) => t(p("number"), p("string"), p("boolean"), p("null"), p("undefined"))));
        assert.equal(result.status, "covered");
        assert.deepEqual(instantiateInputCase(result.cases[0]).args, [0, "", false, null, undefined]);
        assert.throws(() => instantiateInputCase(result.cases[0], () => ({})), /primitive admitted scalar/);
    });
    test("never produces an empty exact input domain", () => {
        const result = cover(schema(({ p, t }) => t(p("never"))));
        assert.equal(result.status, "covered"); assert.equal(result.cases.length, 0);
        assert.equal(result.evidence.complete, true);
    });
    test("unsupported, optional, generic, function and recursive schemas stay unknown", () => {
        const unsupported = [
            { kind: "primitive", name: "any" }, { kind: "primitive", name: "unknown" }, { kind: "primitive", name: "void" },
            { kind: "array", element: 0 }, { kind: "variable", baseConstraint: 0 }, { kind: "object", callSignatures: [0] },
            { kind: "conditional" }, { kind: "intersection", parts: [] },
        ];
        for (const node of unsupported) {
            const result = cover(schema(({ add, t }) => t(add(node))));
            assert.equal(result.status, "unknown"); assert.deepEqual(result.cases, []);
        }
        const recursive = [{ id: 0, kind: "tuple", elements: [{ type: 0, flags: 1 }] }];
        assert.equal(coverInputs(recursive, 0).reasons[0].code, "RECURSIVE_SCHEMA");
        const optional = [{ id: 0, kind: "tuple", elements: [{ type: 1, flags: 2 }] }, { id: 1, kind: "primitive", name: "number" }];
        assert.equal(coverInputs(optional, 0).reasons[0].code, "NON_FIXED_TUPLE");
        assert.equal(cover(schema(({ p }) => p("number"))).reasons[0].code, "NON_TUPLE_REST");
    });
    test("resource exhaustion discards partial covers", () => {
        const data = schema(({ t }) => { const empty = t(); return t(empty, empty, empty); });
        for (const limits of [{ maxCases: 1 }, { maxPartitions: 1 }, { maxTuples: 1 }, { maxWork: 1 }, { maxDepth: 0 }, { maxGenerationDepth: 0 }]) {
            const result = cover(data, limits);
            assert.equal(result.status, "unknown"); assert.deepEqual(result.cases, []);
            assert.equal(result.evidence.complete, false); assert.equal(result.reasons[0].code, "RESOURCE_LIMIT");
        }
        const choices = schema(({ t, u, n }) => t(u(n("0"), n("1"))));
        const result = cover(choices, { maxExpansions: 1 });
        assert.equal(result.status, "unknown"); assert.deepEqual(result.cases, []);
        assert.equal(result.evidence.discardedPartialCases, 1);
        const wide = schema(({ p, t }) => { const number = p("number"); return t(...Array(10000).fill(number)); });
        assert.equal(cover(wide).reasons[0].code, "RESOURCE_LIMIT");
        const deep = Array.from({ length: 10000 }, (_, id) => ({ id, kind: "tuple", elements: id ? [{ type: id - 1, flags: 1 }] : [] }));
        const deepResult = coverInputs(deep, 9999, { maxDepth: 10000, maxTuples: 10000 });
        assert.equal(deepResult.status, "unknown"); assert.equal(deepResult.reasons[0].code, "RESOURCE_LIMIT");
    });
    test("malformed metadata fails explicitly", () => {
        assert.equal(coverInputs([{ id: 0, kind: "tuple", elements: [{ type: 99, flags: 1 }] }], 0).reasons[0].code, "MISSING_TYPE");
        assert.equal(coverInputs([{ id: 0 }, { id: 0 }], 0).reasons[0].code, "MALFORMED_GRAPH");
        assert.equal(cover(schema(({ n, t }) => t(n("01")))).reasons[0].code, "MALFORMED_SCHEMA");
        assert.equal(cover(schema(({ t }) => t()), { maxCases: NaN }).reasons[0].code, "INVALID_LIMIT");
    });
    test("frozen source-linked certificates retain supported covers and explicit exclusions", () => {
        const directory = join(experimentRoot, "source-lowering-analysis-fixtures/certificates");
        const files = readdirSync(directory).filter(file => file.startsWith("60-") || file === "59-progress-migration.json").sort();
        assert.equal(files.length, 9);
        for (const file of files) {
            const bytes = readFileSync(join(directory, file)), certificate = JSON.parse(bytes), payload = certificate.payload;
            const before = JSON.stringify(payload);
            for (const fn of payload.functions) {
                const result = coverInputs(payload.typeGraph, fn.parameterType);
                certificateJoins.push({ file: relative(experimentRoot, join(directory, file)), sha256: hash(bytes), certificateSha256: certificate.certificateSha256,
                    code: fn.code, parameterType: fn.parameterType, status: result.status, cases: result.cases.length,
                    exclusions: result.reasons ?? [], partitionsExamined: result.evidence.partitionsExamined });
                if (file.startsWith("60-")) assert.equal(result.status, "covered", `${file} code ${fn.code}`);
                for (const item of result.cases) assert.ok(caseAdmits(item, instantiateInputCase(item).args));
            }
            assert.equal(JSON.stringify(payload), before);
            if (file === "60-06-correlated-discriminant.json") {
                const result = coverInputs(payload.typeGraph, payload.functions[0].parameterType);
                assert.equal(result.cases.length, 2);
                assert.ok(result.cases.some(item => caseAdmits(item, [["number", NaN]])));
                assert.ok(result.cases.some(item => caseAdmits(item, [["text", "x"]])));
                assert.equal(result.cases.some(item => caseAdmits(item, [["number", "x"]])), false);
            }
        }
        assert.ok(certificateJoins.some(item => item.file.includes("59-progress") && item.status === "unknown"));
        assert.ok(certificateJoins.some(item => item.file.includes("59-progress") && item.status === "covered"));
    });
    return { version: INPUT_COVER_VERSION, status: "passed", tests, certificateJoins,
        sourceHashes: ["domain.mjs", "domain-tests.mjs"].map(file => ({ file: `source-flow-preservation/${file}`, sha256: hash(readFileSync(join(here, file))) })),
        scope: "Input-algebra coverage and helper tests only. No source transfer, allocation invariant or preservation result follows." };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.stdout.write(`${JSON.stringify(runDomainTests(), null, 2)}\n`);
