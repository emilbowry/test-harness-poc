import { numberAtom, numberFromAtom } from "../pure-number-wire.mjs";

export const INPUT_COVER_VERSION = "finite-tuple-input-cover-v1";
const scalarKinds = new Set(["number", "string", "boolean", "null", "undefined"]);
const defaults = Object.freeze({ maxCases: 10000, maxTuples: 12, maxPartitions: 1000000, maxExpansions: 10000, maxDepth: 128, maxGenerationDepth: 256, maxWork: 1000000 });
const implementationCeilings = Object.freeze({ maxDepth: 256, maxGenerationDepth: 512, maxTuples: 64 });
const freeze = value => { if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };

function validDomain(domain) {
    if (!domain || typeof domain !== "object") throw new TypeError("A scalar domain is required");
    if (scalarKinds.has(domain.kind) || domain.kind === "zero") return domain;
    if (domain.kind !== "literal" || !domain.value) throw new TypeError("Unsupported scalar domain");
    const value = domain.value;
    if (value.tag === "number") numberFromAtom(value.atom);
    else if (value.tag === "string" && typeof value.value === "string") { /* exact text */ }
    else if (value.tag === "boolean" && typeof value.value === "boolean") { /* exact Boolean */ }
    else if (!["null", "undefined"].includes(value.tag)) throw new TypeError("Malformed scalar literal domain");
    return domain;
}

function family(domain) { return domain.kind === "literal" ? domain.value.tag : domain.kind === "zero" ? "number" : domain.kind; }
function literalEqual(left, right) {
    return left.tag === right.tag && (left.tag === "number" ? left.atom === right.atom : ["string", "boolean"].includes(left.tag) ? left.value === right.value : true);
}
function isZeroLiteral(domain) { return domain.kind === "literal" && domain.value.tag === "number" && ["0", "-0"].includes(domain.value.atom); }

// Inclusion and intersection concern sets of scalar values, including SameValue
// Number atoms. A type-level zero contains both signed runtime zero values.
export function domainIncludes(superDomain, subDomain) {
    validDomain(superDomain); validDomain(subDomain);
    if (family(superDomain) !== family(subDomain)) return false;
    if (scalarKinds.has(superDomain.kind)) return true;
    if (superDomain.kind === "zero") return subDomain.kind === "zero" || isZeroLiteral(subDomain);
    if (["null", "undefined"].includes(superDomain.value.tag)) return true;
    return subDomain.kind === "literal" && literalEqual(superDomain.value, subDomain.value);
}

export function domainIntersection(left, right) {
    validDomain(left); validDomain(right);
    if (domainIncludes(left, right)) return right;
    if (domainIncludes(right, left)) return left;
    return null;
}

export function domainIsNumber(domain) { validDomain(domain); return family(domain) === "number"; }
export function domainIsString(domain) { validDomain(domain); return family(domain) === "string"; }

export function domainFromLiteral(value) {
    if (value === null) return { kind: "literal", value: { tag: "null" } };
    if (value === undefined) return { kind: "literal", value: { tag: "undefined" } };
    if (typeof value === "number") return { kind: "literal", value: { tag: "number", atom: numberAtom(value) } };
    if (["string", "boolean"].includes(typeof value)) return { kind: "literal", value: { tag: typeof value, value } };
    throw new TypeError("Only primitive admitted scalar values have scalar literal domains");
}

export function domainWitness(domain) {
    validDomain(domain);
    if (["number", "zero"].includes(domain.kind)) return 0;
    if (domain.kind === "string") return "";
    if (domain.kind === "boolean") return false;
    if (domain.kind === "null") return null;
    if (domain.kind === "undefined") return undefined;
    const value = domain.value;
    if (value.tag === "number") return numberFromAtom(value.atom);
    if (value.tag === "null") return null;
    if (value.tag === "undefined") return undefined;
    return value.value;
}

function domainCoveredBy(domain, alternatives) {
    if (alternatives.some(candidate => domainIncludes(candidate, domain))) return true;
    if (domain.kind === "boolean") return [false, true].every(value => alternatives.some(candidate => domainIncludes(candidate, domainFromLiteral(value))));
    if (domain.kind === "zero") return [0, -0].every(value => alternatives.some(candidate => domainIncludes(candidate, domainFromLiteral(value))));
    return false;
}

function scalarNodeDomain(node) {
    if (node.kind === "primitive" && scalarKinds.has(node.name)) return { kind: node.name };
    if (node.kind === "number-literal") {
        numberFromAtom(node.atom);
        return ["0", "-0"].includes(node.atom) ? { kind: "zero" } : { kind: "literal", value: { tag: "number", atom: node.atom } };
    }
    if (node.kind === "literal" && ["string", "boolean"].includes(typeof node.value)) return domainFromLiteral(node.value);
    return null;
}

// This is scalar set inclusion only. It never converts TypeScript assignability
// into a heap invariant and cannot decide membership of a reference value.
export function scalarFitsType(domain, typeGraph, typeId) {
    validDomain(domain);
    const graph = new Map(typeGraph.map(node => [node.id, node]));
    const alternatives = [], unknowns = [];
    const visit = (id, ancestors) => {
        const node = graph.get(id);
        if (!node || ancestors.has(id)) { unknowns.push({ type: id, reason: !node ? "Missing type node" : "Recursive type schema" }); return; }
        const next = new Set(ancestors).add(id);
        if (node.kind === "union") node.choices.forEach(choice => visit(choice, next));
        else {
            let scalar;
            try { scalar = scalarNodeDomain(node); } catch { unknowns.push({ type: id, reason: "Malformed scalar metadata" }); return; }
            if (scalar) alternatives.push(scalar);
            else if (node.kind !== "tuple" && !(node.kind === "primitive" && node.name === "never")) unknowns.push({ type: id, reason: `Unsupported type kind ${node.kind}` });
        }
    };
    visit(typeId, new Set());
    if (domainCoveredBy(domain, alternatives)) return { status: "yes" };
    if (unknowns.length) return { status: "unknown", reasons: unknowns };
    return { status: "no" };
}

class CoverUnknown extends Error {
    constructor(code, detail) { super(detail); this.code = code; }
}
const stop = (code, detail) => { throw new CoverUnknown(code, detail); };

export function coverInputs(typeGraph, tupleTypeId, options = {}) {
    const limits = { ...defaults, ...options };
    const evidence = {
        version: INPUT_COVER_VERSION, rootType: tupleTypeId, limits, implementationCeilings,
        algebra: "Plain finite acyclic fixed required tuples and primitive scalars; Number includes NaN, infinities and both signed zero values. No arbitrary JavaScript object membership is claimed.",
        externalHeapBoundary: "No existing external heap locations are supplied to this cover. Aliases among input arguments are exhaustive; aliases to module globals or previously retained cells need a separate joint cover or an unknown result in the caller.",
        restFresh: true,
        scalarTerms: "Equal term IDs require equal values; different IDs impose no disequality and may choose equal values.",
        unionRule: "Every whole-schema union alternative is expanded before alias partition constraints are solved.",
        partitionRule: "All equivalence partitions of nested tuple occurrences are enumerated; the fresh rest occurrence is excluded. Equal cell slots intersect scalar domains and require reference targets in the same partition block.",
        expandedSchemas: 0, partitionsExamined: 0, incompatiblePartitions: 0, cyclicPartitions: 0, generatedCases: 0, work: 0,
    };
    const cases = [];
    try {
        for (const [key, value] of Object.entries(limits)) if (!Number.isSafeInteger(value) || value < 0) stop("INVALID_LIMIT", `${key} must be a nonnegative safe integer`);
        for (const [key, ceiling] of Object.entries(implementationCeilings)) if (limits[key] > ceiling) stop("RESOURCE_LIMIT", `${key} exceeds the documented implementation ceiling ${ceiling}`);
        if (!Array.isArray(typeGraph)) stop("MALFORMED_GRAPH", "typeGraph must be the frozen metadata node array");
        const graph = new Map();
        for (const node of typeGraph) {
            if (!node || !Number.isSafeInteger(node.id) || graph.has(node.id)) stop("MALFORMED_GRAPH", "Type IDs must be unique integers");
            graph.set(node.id, node);
        }
        const tick = () => { if (++evidence.work > limits.maxWork) stop("RESOURCE_LIMIT", "Input cover exceeded maxWork"); };
        const validated = new Set();
        const validate = (id, ancestors, depth) => {
            tick();
            if (depth > limits.maxDepth) stop("RESOURCE_LIMIT", "Input schema exceeded maxDepth");
            if (ancestors.has(id)) stop("RECURSIVE_SCHEMA", `Type ${id} recursively contains itself`);
            if (validated.has(id)) return;
            const node = graph.get(id);
            if (!node) stop("MISSING_TYPE", `Type ${id} is absent`);
            const next = new Set(ancestors).add(id);
            let scalar;
            try { scalar = scalarNodeDomain(node); } catch { stop("MALFORMED_SCHEMA", `Type ${id} has a malformed scalar domain`); }
            if (scalar || (node.kind === "primitive" && node.name === "never")) { validated.add(id); return; }
            if (node.kind === "union") {
                if (!Array.isArray(node.choices) || !node.choices.length) stop("MALFORMED_SCHEMA", `Type ${id} has no union choices`);
                node.choices.forEach(choice => validate(choice, next, depth + 1));
            } else if (node.kind === "tuple") {
                if (!Array.isArray(node.elements) || node.elements.some(item => !item || item.flags !== 1)) stop("NON_FIXED_TUPLE", `Type ${id} is not a fixed required tuple`);
                node.elements.forEach(item => validate(item.type, next, depth + 1));
            } else stop("UNSUPPORTED_SCHEMA", `Type ${id} (${node.kind}${node.name ? `:${node.name}` : ""}) has no exact finite input cover`);
            validated.add(id);
        };
        validate(tupleTypeId, new Set(), 0);

        function* expand(id, path, depth, generationDepth = 0) {
            tick();
            if (depth > limits.maxDepth) stop("RESOURCE_LIMIT", "Expanded schema exceeded maxDepth");
            if (generationDepth > limits.maxGenerationDepth) stop("RESOURCE_LIMIT", "Input schema exceeded maxGenerationDepth");
            const node = graph.get(id), domain = scalarNodeDomain(node);
            if (domain) { yield { value: { kind: "scalar", type: id, domain, path }, choices: [] }; return; }
            if (node.kind === "primitive" && node.name === "never") return;
            if (node.kind === "union") {
                for (let index = 0; index < node.choices.length; index++) {
                    const choice = node.choices[index];
                    for (const expanded of expand(choice, path, depth + 1, generationDepth + 1)) yield { value: expanded.value, choices: [{ path, unionType: id, choiceType: choice, choiceIndex: index }, ...expanded.choices] };
                }
                return;
            }
            function* items(index, values, choices) {
                tick();
                if (generationDepth + index > limits.maxGenerationDepth) stop("RESOURCE_LIMIT", "Input tuple product exceeded maxGenerationDepth");
                if (index === node.elements.length) { yield { value: { kind: "tuple", type: id, occurrence: path, items: values }, choices }; return; }
                const childPath = path === "rest" ? `arg/${index}` : `${path}/${index}`;
                for (const child of expand(node.elements[index].type, childPath, depth + 1, generationDepth + index + 1)) yield* items(index + 1, [...values, child.value], [...choices, ...child.choices]);
            }
            yield* items(0, [], []);
        }

        for (const expanded of expand(tupleTypeId, "rest", 0)) {
            if (++evidence.expandedSchemas > limits.maxExpansions) stop("RESOURCE_LIMIT", "Input cover exceeded maxExpansions");
            const root = expanded.value;
            if (root.kind !== "tuple") stop("NON_TUPLE_REST", "Every inhabited public rest alternative must be a fixed tuple");
            const tuples = [];
            const collect = value => { if (value.kind === "tuple") { tuples.push(value); value.items.forEach(collect); } };
            root.items.forEach(collect);
            if (tuples.length > limits.maxTuples) stop("RESOURCE_LIMIT", "Input cover exceeded maxTuples");
            const occurrenceIndex = new Map(tuples.map((tuple, index) => [tuple.occurrence, index]));
            function* partitions(index, labels, blockCount) {
                tick();
                if (index === tuples.length) { yield labels; return; }
                for (let block = 0; block <= blockCount; block++) yield* partitions(index + 1, [...labels, block], Math.max(blockCount, block + 1));
            }
            for (const labels of partitions(0, [], 0)) {
                if (++evidence.partitionsExamined > limits.maxPartitions) stop("RESOURCE_LIMIT", "Input cover exceeded maxPartitions");
                const blocks = [];
                tuples.forEach((tuple, index) => (blocks[labels[index]] ??= []).push(tuple));
                const locationFor = tuple => `input:${labels[occurrenceIndex.get(tuple.occurrence)]}`;
                const makeCell = (members, location, origin) => {
                    tick();
                    if (members.some(member => member.items.length !== members[0].items.length)) return null;
                    const items = [];
                    for (let index = 0; index < members[0].items.length; index++) {
                        tick();
                        const values = members.map(member => member.items[index]);
                        if (values.every(value => value.kind === "scalar")) {
                            const domain = values.slice(1).reduce((current, value) => current && domainIntersection(current, value.domain), values[0].domain);
                            if (!domain) return null;
                            items.push({ kind: "scalar", domain, term: { kind: "input", id: `input:${location}:${index}` } });
                        } else if (values.every(value => value.kind === "tuple") && values.every(value => locationFor(value) === locationFor(values[0]))) items.push({ kind: "ref", location: locationFor(values[0]) });
                        else return null;
                    }
                    return { location, items, origin, views: [...new Set(members.map(member => member.type))].sort((a, b) => a - b) };
                };
                const cells = blocks.map((members, index) => makeCell(members, `input:${index}`, "input"));
                const rest = makeCell([root], "rest", "rest");
                if (cells.some(cell => cell === null) || !rest) { evidence.incompatiblePartitions++; continue; }
                const heap = [rest, ...cells], byLocation = new Map(heap.map(cell => [cell.location, cell]));
                const visited = new Set(), active = new Set();
                const acyclic = location => {
                    tick();
                    if (active.has(location)) return false;
                    if (visited.has(location)) return true;
                    active.add(location);
                    const okay = byLocation.get(location).items.every(value => value.kind !== "ref" || acyclic(value.location));
                    active.delete(location); visited.add(location); return okay;
                };
                if (!acyclic("rest")) { evidence.cyclicPartitions++; continue; }
                if (cases.length >= limits.maxCases) stop("RESOURCE_LIMIT", "Input cover exceeded maxCases");
                cases.push({ id: `input-case:${cases.length}`, heap, args: rest.items, argsLocation: "rest",
                    sourceCases: { rootType: tupleTypeId, restAlternativeType: root.type, unionChoices: expanded.choices,
                        tupleOccurrences: tuples.map(tuple => ({ id: tuple.occurrence, type: tuple.type, slotTypes: tuple.items.map(value => value.type) })) },
                    partition: { freshRestExcluded: "rest", labels, blocks: blocks.map((members, index) => ({ location: `input:${index}`, occurrences: members.map(member => member.occurrence) })) } });
                evidence.generatedCases = cases.length;
            }
        }
        return freeze({ status: "covered", cases, evidence: { ...evidence, complete: true } });
    } catch (error) {
        if (!(error instanceof CoverUnknown)) throw error;
        return freeze({ status: "unknown", cases: [], reasons: [{ code: error.code, detail: error.message }], evidence: { ...evidence, complete: false, discardedPartialCases: cases.length } });
    }
}

// This creates representative concrete inputs only. The domain cover is over
// every valuation, not just these witnesses. Arrays are allocated once per cell.
export function instantiateInputCase(inputCase, choose = domain => domainWitness(domain)) {
    const heap = new Map(inputCase.heap.map(cell => [cell.location, []]));
    const terms = new Map();
    for (const cell of inputCase.heap) {
        const array = heap.get(cell.location);
        for (const value of cell.items) {
            if (value.kind === "ref") {
                if (!heap.has(value.location)) throw new TypeError("Input witness has a dangling reference");
                array.push(heap.get(value.location));
            } else {
                if (!terms.has(value.term.id)) terms.set(value.term.id, choose(value.domain, value.term));
                const concrete = terms.get(value.term.id);
                if (!domainIncludes(value.domain, domainFromLiteral(concrete))) throw new TypeError("Chosen scalar witness is outside its domain");
                array.push(concrete);
            }
        }
    }
    return { args: heap.get(inputCase.argsLocation), heap };
}
