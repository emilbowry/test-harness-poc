import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

// A reference model of already-extracted, finitely specialised equations.
// This is neither a TypeScript parser nor a proof of extraction soundness.
// Example operations below are data: no represented effect is executed.

const sorted = (values) => [...values].sort();
const union = (...sets) => new Set(sets.flatMap((set) => [...set]));
const effect = (label) => ({ kind: "effect", label });
const invoke = (target) => ({ kind: "invoke", target });
const schedule = (target) => ({ kind: "schedule", target });
const defer = (target) => ({ kind: "defer", target });
const stage = (id, operations, metadata = {}) => ({ id, operations, ...metadata });

// Regions and callback targets are finite concrete instances before solving.
// This explicitly assumes an extractor has resolved an alias to its region;
// it performs no JavaScript alias or higher-order target analysis itself.
function specialise(id, template, substitutions, metadata = {}) {
    const replace = (value) => value.replace(/\$([A-Za-z]+)/g, (_, name) => {
        assert.ok(Object.hasOwn(substitutions, name), `Missing substitution: ${name}`);
        return substitutions[name];
    });
    return stage(id, template.map((operation) => operation.kind === "effect"
        ? effect(replace(operation.label))
        : { ...operation, target: replace(operation.target) }), metadata);
}

function solve(vertices, labels) {
    const universe = new Set(labels);
    assert.equal(universe.size, labels.length, "Effect labels must be unique");
    const byId = new Map(vertices.map((vertex) => [vertex.id, vertex]));
    assert.equal(byId.size, vertices.length, "Stage identifiers must be unique");
    for (const vertex of vertices) {
        for (const operation of vertex.operations) {
            assert.ok(["effect", "invoke", "schedule", "defer"].includes(operation.kind));
            if (operation.kind === "effect") {
                assert.ok(universe.has(operation.label), `Undeclared label: ${operation.label}`);
            } else {
                assert.ok(byId.has(operation.target), `Unresolved target: ${operation.target}`);
            }
        }
    }

    // For each v:
    // I(v) = Direct(v) U union_{invoke v->w} I(w)
    // S(v) = union_{invoke v->w} S(w)
    //        U union_{schedule v->w} (I(w) U S(w))
    // Deferred targets do not occur in either equation.
    const nextSummary = (vertex, previous) => {
        const immediate = new Set();
        const scheduled = new Set();
        for (const operation of vertex.operations) {
            if (operation.kind === "effect") immediate.add(operation.label);
            if (operation.kind === "invoke") {
                for (const label of previous.get(operation.target).immediate) immediate.add(label);
                for (const label of previous.get(operation.target).scheduled) scheduled.add(label);
            }
            if (operation.kind === "schedule") {
                const target = previous.get(operation.target);
                for (const label of union(target.immediate, target.scheduled)) scheduled.add(label);
            }
        }
        return { immediate, scheduled };
    };

    let summaries = new Map(vertices.map(({ id }) => [id, {
        immediate: new Set(), scheduled: new Set(),
    }]));
    let rounds = 0;
    let insertions = 0;
    const insertionBound = 2 * vertices.length * universe.size;
    while (true) {
        const next = new Map();
        let changed = false;
        for (const vertex of vertices) {
            const current = summaries.get(vertex.id);
            const result = nextSummary(vertex, summaries);
            for (const phase of ["immediate", "scheduled"]) {
                for (const label of current[phase]) {
                    assert.ok(result[phase].has(label), "Iteration must be monotone");
                }
                const added = result[phase].size - current[phase].size;
                insertions += added;
                changed ||= added > 0;
            }
            next.set(vertex.id, result);
        }
        rounds += 1;
        summaries = next;
        assert.ok(insertions <= insertionBound, "Finite lattice insertion bound exceeded");
        assert.ok(rounds <= insertionBound + 1, "Finite lattice round bound exceeded");
        if (!changed) break;
    }

    // Check the equations once more at the reported fixed point.
    for (const vertex of vertices) {
        const expected = nextSummary(vertex, summaries);
        for (const phase of ["immediate", "scheduled"]) {
            assert.deepEqual(sorted(summaries.get(vertex.id)[phase]), sorted(expected[phase]));
        }
    }
    return {
        summaries: Object.fromEntries(vertices.map(({ id }) => {
            const summary = summaries.get(id);
            return [id, {
                immediate: sorted(summary.immediate),
                scheduled: sorted(summary.scheduled),
                reachable: sorted(union(summary.immediate, summary.scheduled)),
            }];
        })),
        termination: {
            vertices: vertices.length,
            labels: labels.length,
            roundsIncludingStableRound: rounds,
            labelInsertions: insertions,
            maximumLabelInsertions: insertionBound,
            reason: "A monotone iteration from bottom over two finite label sets per finite stage; each changing round inserts at least one label.",
        },
    };
}

const labels = ["read:shared", "write:shared", "write:log", "throw:failure", "OUT_OF_SCOPE"];
const writerTemplate = [effect("write:$region")];
const callbackTemplate = [invoke("$callback")];
const vertices = [
    stage("pureReturn", [], { returnedValue: "argument" }),
    specialise("writeShared", writerTemplate, { region: "shared" }),
    stage("aliasWrite", [invoke("writeShared")], { aliasRegion: "shared" }),
    stage("makeWriter", [defer("writeShared")], { returnedTarget: "writeShared" }),
    stage("invokeWriter", [invoke("makeWriter"), invoke("writeShared")]),
    specialise("applyPure", callbackTemplate, { callback: "pureReturn" }),
    specialise("applyWriter", callbackTemplate, { callback: "writeShared" }),
    stage("readCapturedState", [effect("read:shared")], { capturedRegion: "shared" }),
    stage("makeReader", [defer("readCapturedState")], { returnedTarget: "readCapturedState" }),
    stage("recursiveA", [invoke("recursiveB")]),
    stage("recursiveB", [effect("write:shared"), invoke("recursiveA")]),
    stage("emptyCycleA", [invoke("emptyCycleB")]),
    stage("emptyCycleB", [invoke("emptyCycleA")]),
    stage("mayThrow", [effect("throw:failure")]),
    stage("catchThrow", [invoke("mayThrow")], {
        catchesFailure: true,
        interpretation: "Throw events are retained; this model does not infer escaping exceptions.",
    }),
    stage("asyncContinuation", [effect("write:shared")]),
    stage("asyncEntry", [effect("read:shared"), schedule("asyncContinuation")]),
    stage("invokeAsync", [invoke("asyncEntry")]),
    stage("scheduledHelper", [schedule("asyncContinuation")]),
    stage("invokeScheduledHelper", [invoke("scheduledHelper")]),
    stage("opaqueBoundary", [effect("OUT_OF_SCOPE")]),
    stage("invokeBoundary", [invoke("opaqueBoundary")]),
    stage("writeThenLog", [effect("write:shared"), effect("write:log")]),
    stage("logThenWrite", [effect("write:log"), effect("write:shared")]),
    stage("writeTwice", [effect("write:shared"), effect("write:shared")]),
];

const solved = solve(vertices, labels);
const results = [];
const summary = (id) => solved.summaries[id];
const expect = (id, immediate, scheduled = []) => {
    assert.deepEqual(summary(id), {
        immediate: sorted(immediate),
        scheduled: sorted(scheduled),
        reachable: sorted(union(immediate, scheduled)),
    });
};
const check = (name, claim, verify, observations) => {
    verify();
    results.push({ name, claim, status: "passed", observations });
};
const sourceOperations = (id) => vertices.find((vertex) => vertex.id === id).operations;

check("pure_return", "Returning an argument contributes no modelled effect.", () => {
    expect("pureReturn", []);
}, summary("pureReturn"));

check("alias_write_propagates", "A call writing the same pre-resolved region propagates that write.", () => {
    expect("aliasWrite", ["write:shared"]);
}, summary("aliasWrite"));

check("defer_retains_latent_target", "Returning a closure retains its target without executing it.", () => {
    expect("makeWriter", []);
    assert.equal(vertices.find((vertex) => vertex.id === "makeWriter").returnedTarget, "writeShared");
    expect("writeShared", ["write:shared"]);
}, { maker: summary("makeWriter"), latent: summary("writeShared"), operations: sourceOperations("makeWriter") });

check("invoke_runs_latent_stage", "An explicit invocation edge adds the returned closure's effects.", () => {
    expect("invokeWriter", ["write:shared"]);
}, summary("invokeWriter"));

check("finite_callback_specialisation", "One callback template has different summaries for concrete pure and writing targets.", () => {
    expect("applyPure", []);
    expect("applyWriter", ["write:shared"]);
}, { pure: summary("applyPure"), writer: summary("applyWriter") });

check("captured_state_remains_latent", "A closure's read of captured state belongs to its invocation stage.", () => {
    expect("makeReader", []);
    expect("readCapturedState", ["read:shared"]);
}, { maker: summary("makeReader"), latent: summary("readCapturedState") });

check("recursive_component_propagates", "A finite recursive component reaches the writing fixed point.", () => {
    expect("recursiveA", ["write:shared"]);
    expect("recursiveB", ["write:shared"]);
}, { a: summary("recursiveA"), b: summary("recursiveB") });

check("empty_recursive_component", "An effect-free call cycle has an empty summary; no runtime termination claim follows.", () => {
    expect("emptyCycleA", []);
    expect("emptyCycleB", []);
}, { a: summary("emptyCycleA"), b: summary("emptyCycleB"), provesTermination: false });

check("catch_does_not_erase_throw_event", "A catch annotation does not subtract a throw event from the conservative event summary.", () => {
    expect("catchThrow", ["throw:failure"]);
}, summary("catchThrow"));

check("async_phases_remain_distinct", "An explicitly extracted async split retains immediate reads and scheduled writes separately.", () => {
    expect("asyncEntry", ["read:shared"], ["write:shared"]);
    expect("invokeAsync", ["read:shared"], ["write:shared"]);
}, { entry: summary("asyncEntry"), caller: summary("invokeAsync") });

check("scheduled_effects_propagate_through_calls", "Invoking a helper carries its scheduled effects without reclassifying them as immediate.", () => {
    expect("invokeScheduledHelper", [], ["write:shared"]);
}, summary("invokeScheduledHelper"));

check("boundary_is_not_silently_pure", "An encountered opaque boundary propagates OUT_OF_SCOPE; no imported behaviour is inferred.", () => {
    expect("invokeBoundary", ["OUT_OF_SCOPE"]);
}, summary("invokeBoundary"));

check("summaries_do_not_identify_traces", "Equal effect sets preserve neither operation order nor multiplicity.", () => {
    assert.deepEqual(summary("writeThenLog"), summary("logThenWrite"));
    assert.notDeepEqual(sourceOperations("writeThenLog"), sourceOperations("logThenWrite"));
    assert.deepEqual(summary("writeShared"), summary("writeTwice"));
    assert.notDeepEqual(sourceOperations("writeShared"), sourceOperations("writeTwice"));
}, {
    orderedOperations: ["writeThenLog", "logThenWrite", "writeShared", "writeTwice"]
        .map((id) => ({ id, operations: sourceOperations(id), summary: summary(id) })),
});

check("fixed_point_independent_of_vertex_order", "Synchronous iteration yields the same least fixed point after reversing vertex order.", () => {
    const reversed = solve([...vertices].reverse(), labels);
    assert.deepEqual(reversed.summaries, solved.summaries);
}, { checkedVertices: vertices.length });

check("unresolved_input_rejected", "The finite model rejects dangling targets, undeclared labels, and incomplete specialisation.", () => {
    assert.throws(() => solve([stage("bad", [invoke("missing")])], labels), /Unresolved target/);
    assert.throws(() => solve([stage("bad", [effect("write:unlisted")])], labels), /Undeclared label/);
    assert.throws(() => specialise("bad", writerTemplate, {}), /Missing substitution/);
}, { rejected: ["dangling target", "undeclared label", "missing substitution"] });

const sourceBytes = await readFile(new URL(import.meta.url));
await writeFile(new URL("effect-equations-results.json", import.meta.url), JSON.stringify({
    schemaVersion: 1,
    source: "effect-equations.mjs",
    sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"),
    nodeVersion: process.version,
    command: "nix develop path:. --command node effect-equations.mjs",
    scope: "Executable reference model of finite monotone effect equations for already extracted and specialised local stage graphs.",
    claimBoundary: [
        "No TypeScript parsing, alias analysis, callback target discovery, closure escape analysis, or graph extraction is implemented.",
        "The graph explicitly supplies an async split; the solver does not derive JavaScript scheduling, execution frequency, or happens-before relations.",
        "Summaries are conservative may-event sets. They prove neither runtime termination, result equivalence, trace equivalence, nor correctness of any action.",
        "A throw label records a possible throw event, including caught throws; it is not an escaping-exception contract.",
        "The finite set of concrete specialisations is supplied before solving; unrestricted context generation is not covered by the termination argument.",
        "OUT_OF_SCOPE denotes an encountered unanalysed boundary. It is not an external effect model or evidence of external purity.",
        "Represented operations are inert data. Runtime I/O only reads this model's source for hashing and writes this result artifact.",
    ],
    termination: solved.termination,
    assertionCount: results.length,
    passed: results.length,
    failed: 0,
    results,
    graph: { labels, stages: vertices },
    summaries: solved.summaries,
}, null, 2) + "\n");
