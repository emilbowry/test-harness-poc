const runtime = "node";
const command = [process.execPath];
// Generated node:test registrations follow the harness below. The target gets
// only the requested inputs. Expected outcomes stay in the parent test process.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {after, before, test} from "node:test";
import {fileURLToPath} from "node:url";
import {isDeepStrictEqual} from "node:util";

const {NATIVE_OBSERVATIONS: capture, NODE_TEST_CONTEXT, ...environment} = process.env;
const consumer = fileURLToPath(new URL(runtime === "node" ? "consumer.mjs" : "observer.js", import.meta.url));
const requests = [];
const observations = [];
let batch;
let mismatches = 0;

function observe(inputs) {
    // jsc readline() treats every input byte as a code unit. ASCII JSON
    // escapes preserve all Unicode values, including surrogate pairs.
    const wire = JSON.stringify(inputs).replace(/[^\x00-\x7f]/g,
        c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
    const child = spawnSync(command[0], [...command.slice(1), consumer], {
        input: wire, env: environment, encoding: "utf8",
        timeout: 45000, maxBuffer: 64 * 1024 * 1024,
    });
    if (child.error) throw child.error;
    assert.equal(child.status, 0, child.stderr || "observer terminated");
    const rows = JSON.parse(child.stdout);
    assert.ok(Array.isArray(rows) && rows.length === inputs.length, "incomplete observation batch");
    for (const [i, row] of rows.entries()) {
        assert.deepEqual(Object.keys(row).sort(), ["actual", "id"]);
        assert.equal(row.id, inputs[i].id, "observation order changed");
    }
    return rows;
}

// A complete run uses one ordered batch. For an interactive filter, let
// node:test select the callbacks and send only those requests to the target.
before(async () => {
    // The root hook can start synchronously. Let this module finish all
    // registrations before snapshotting its request array.
    await Promise.resolve();
    const filtered = process.execArgv.some(flag => /^--test-(name-pattern|skip-pattern|only)(=|$)/.test(flag));
    if (!filtered) batch = observe(requests);
});

function check(stimulus, outcomes) {
    const request = JSON.parse(stimulus);
    const allowed = JSON.parse(outcomes);
    const index = requests.push(request) - 1;
    return () => {
        const row = batch ? batch[index] : observe([request])[0];
        observations.push(row);
        if (!allowed.some(value => isDeepStrictEqual(value, row.actual))) {
            mismatches++;
            throw new assert.AssertionError({
                message: request.id + " returned a disallowed observation",
                actual: row.actual, expected: allowed, operator: "one of",
            });
        }
    };
}

after(() => {
    if (capture && observations.length === requests.length) {
        writeFileSync(capture, JSON.stringify({observations, mismatches}), {flag: "wx", mode: 0o600});
    }
});

test("history/compareCreatedAt/same EARS 6.1.15.2", check(
    '{"id": "compareCreatedAt/same", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareCreatedAt"}',
    '[0]',
));

test("history/compareCreatedAt/whole-and-milliseconds EARS 6.1.15.2", check(
    '{"id": "compareCreatedAt/whole-and-milliseconds", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00.000Z"}}, "operation": "compareCreatedAt"}',
    '[0]',
));

test("history/compareCreatedAt/suffix EARS 6.1.15.2", check(
    '{"id": "compareCreatedAt/suffix", "input": {"left": {"createdAt": "2025-01-01T00:00:00"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareCreatedAt"}',
    '[0]',
));

test("history/compareCreatedAt/trailing-zero EARS 6.1.15.2", check(
    '{"id": "compareCreatedAt/trailing-zero", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100"}, "right": {"createdAt": "2025-01-01T00:00:00.1Z"}}, "operation": "compareCreatedAt"}',
    '[0]',
));

test("history/compareCreatedAt/one-nanosecond EARS 6.1.15.1", check(
    '{"id": "compareCreatedAt/one-nanosecond", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00.000000001Z"}}, "operation": "compareCreatedAt"}',
    '[-1]',
));

test("history/compareCreatedAt/nanosecond-reversed EARS 6.1.15.3", check(
    '{"id": "compareCreatedAt/nanosecond-reversed", "input": {"left": {"createdAt": "2025-01-01T00:00:00.000000001Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareCreatedAt"}',
    '[1]',
));

test("history/compareCreatedAt/prefix EARS 6.1.15.1", check(
    '{"id": "compareCreatedAt/prefix", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100"}, "right": {"createdAt": "2025-01-01T00:00:00.100000001Z"}}, "operation": "compareCreatedAt"}',
    '[-1]',
));

test("history/compareCreatedAt/prefix-reversed EARS 6.1.15.3", check(
    '{"id": "compareCreatedAt/prefix-reversed", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100000001Z"}, "right": {"createdAt": "2025-01-01T00:00:00.1Z"}}, "operation": "compareCreatedAt"}',
    '[1]',
));

test("history/compareCreatedAt/fractional-magnitude EARS 6.1.15.3", check(
    '{"id": "compareCreatedAt/fractional-magnitude", "input": {"left": {"createdAt": "2025-01-01T00:00:00.1Z"}, "right": {"createdAt": "2025-01-01T00:00:00.09Z"}}, "operation": "compareCreatedAt"}',
    '[1]',
));

test("history/compareCreatedAt/second-carry EARS 6.1.15.1", check(
    '{"id": "compareCreatedAt/second-carry", "input": {"left": {"createdAt": "2025-01-01T00:00:00.1Z"}, "right": {"createdAt": "2025-01-01T00:00:01Z"}}, "operation": "compareCreatedAt"}',
    '[-1]',
));

test("history/compareCreatedAt/later-month EARS 6.1.15.3", check(
    '{"id": "compareCreatedAt/later-month", "input": {"left": {"createdAt": "2025-03-01T07:08:09Z"}, "right": {"createdAt": "2025-01-01T00:00:01Z"}}, "operation": "compareCreatedAt"}',
    '[1]',
));

test("history/compareCreatedAt/year-transition EARS 6.1.15.1", check(
    '{"id": "compareCreatedAt/year-transition", "input": {"left": {"createdAt": "2024-12-31T23:59:59.999999999Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareCreatedAt"}',
    '[-1]',
));

test("history/compareDatumPresentationOrder/same EARS 6.1.15.2", check(
    '{"id": "compareDatumPresentationOrder/same", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[0]',
));

test("history/compareDatumPresentationOrder/whole-and-milliseconds EARS 6.1.15.2", check(
    '{"id": "compareDatumPresentationOrder/whole-and-milliseconds", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00.000Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[0]',
));

test("history/compareDatumPresentationOrder/suffix EARS 6.1.15.2", check(
    '{"id": "compareDatumPresentationOrder/suffix", "input": {"left": {"createdAt": "2025-01-01T00:00:00"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[0]',
));

test("history/compareDatumPresentationOrder/trailing-zero EARS 6.1.15.2", check(
    '{"id": "compareDatumPresentationOrder/trailing-zero", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100"}, "right": {"createdAt": "2025-01-01T00:00:00.1Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[0]',
));

test("history/compareDatumPresentationOrder/one-nanosecond EARS 6.1.15.1", check(
    '{"id": "compareDatumPresentationOrder/one-nanosecond", "input": {"left": {"createdAt": "2025-01-01T00:00:00Z"}, "right": {"createdAt": "2025-01-01T00:00:00.000000001Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[-1]',
));

test("history/compareDatumPresentationOrder/nanosecond-reversed EARS 6.1.15.3", check(
    '{"id": "compareDatumPresentationOrder/nanosecond-reversed", "input": {"left": {"createdAt": "2025-01-01T00:00:00.000000001Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[1]',
));

test("history/compareDatumPresentationOrder/prefix EARS 6.1.15.1", check(
    '{"id": "compareDatumPresentationOrder/prefix", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100"}, "right": {"createdAt": "2025-01-01T00:00:00.100000001Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[-1]',
));

test("history/compareDatumPresentationOrder/prefix-reversed EARS 6.1.15.3", check(
    '{"id": "compareDatumPresentationOrder/prefix-reversed", "input": {"left": {"createdAt": "2025-01-01T00:00:00.100000001Z"}, "right": {"createdAt": "2025-01-01T00:00:00.1Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[1]',
));

test("history/compareDatumPresentationOrder/fractional-magnitude EARS 6.1.15.3", check(
    '{"id": "compareDatumPresentationOrder/fractional-magnitude", "input": {"left": {"createdAt": "2025-01-01T00:00:00.1Z"}, "right": {"createdAt": "2025-01-01T00:00:00.09Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[1]',
));

test("history/compareDatumPresentationOrder/second-carry EARS 6.1.15.1", check(
    '{"id": "compareDatumPresentationOrder/second-carry", "input": {"left": {"createdAt": "2025-01-01T00:00:00.1Z"}, "right": {"createdAt": "2025-01-01T00:00:01Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[-1]',
));

test("history/compareDatumPresentationOrder/later-month EARS 6.1.15.3", check(
    '{"id": "compareDatumPresentationOrder/later-month", "input": {"left": {"createdAt": "2025-03-01T07:08:09Z"}, "right": {"createdAt": "2025-01-01T00:00:01Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[1]',
));

test("history/compareDatumPresentationOrder/year-transition EARS 6.1.15.1", check(
    '{"id": "compareDatumPresentationOrder/year-transition", "input": {"left": {"createdAt": "2024-12-31T23:59:59.999999999Z"}, "right": {"createdAt": "2025-01-01T00:00:00Z"}}, "operation": "compareDatumPresentationOrder"}',
    '[-1]',
));

test("history/settledAt/singleton EARS 6.9.18.1, 6.9.18.2", check(
    '{"id": "settledAt/singleton", "input": [{"createdAt": "2025-01-01T00:00:00"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00"]',
));

test("history/settledAt/latest-first EARS 6.9.18.1, 6.9.18.2", check(
    '{"id": "settledAt/latest-first", "input": [{"createdAt": "2025-03-01T07:08:09Z"}, {"createdAt": "2025-01-01T00:00:01Z"}, {"createdAt": "2024-12-31T23:59:59.999999999Z"}, {"createdAt": "2025-01-01T00:00:00.1Z"}], "operation": "settledAt"}',
    '["2025-03-01T07:08:09Z"]',
));

test("history/settledAt/latest-middle EARS 6.9.18.1, 6.9.18.2", check(
    '{"id": "settledAt/latest-middle", "input": [{"createdAt": "2025-01-01T00:00:00Z"}, {"createdAt": "2025-01-01T00:00:00.1Z"}, {"createdAt": "2025-01-01T00:00:00.000000001Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.1Z"]',
));

test("history/settledAt/latest-last EARS 6.9.18.1, 6.9.18.2", check(
    '{"id": "settledAt/latest-last", "input": [{"createdAt": "2024-12-31T23:59:59.999999999Z"}, {"createdAt": "2025-01-01T00:00:00.000Z"}, {"createdAt": "2025-01-01T00:00:00.000000001Z"}, {"createdAt": "2025-01-01T00:00:01Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:01Z"]',
));

test("history/settledAt/equal-late EARS 6.9.18.1, 6.9.18.3", check(
    '{"id": "settledAt/equal-late", "input": [{"createdAt": "2025-01-01T00:00:00.1Z"}, {"createdAt": "2025-01-01T00:00:00.100"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.100", "2025-01-01T00:00:00.1Z"]',
));

test("history/settledAt/equal-reversed EARS 6.9.18.1, 6.9.18.3", check(
    '{"id": "settledAt/equal-reversed", "input": [{"createdAt": "2025-01-01T00:00:00.100"}, {"createdAt": "2025-01-01T00:00:00.1Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.1Z", "2025-01-01T00:00:00.100"]',
));

test("history/settledAt/separated-equals EARS 6.9.18.1, 6.9.18.3", check(
    '{"id": "settledAt/separated-equals", "input": [{"createdAt": "2025-01-01T00:00:00Z"}, {"createdAt": "2025-01-01T00:00:00.000000001Z"}, {"createdAt": "2025-01-01T00:00:00.100"}, {"createdAt": "2024-12-31T23:59:59.999999999Z"}, {"createdAt": "2025-01-01T00:00:00.1Z"}, {"createdAt": "2025-01-01T00:00:00Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.1Z", "2025-01-01T00:00:00.100"]',
));

test("history/settledAt/equal-whole EARS 6.9.18.1, 6.9.18.3", check(
    '{"id": "settledAt/equal-whole", "input": [{"createdAt": "2025-01-01T00:00:00"}, {"createdAt": "2025-01-01T00:00:00Z"}, {"createdAt": "2025-01-01T00:00:00.000Z"}, {"createdAt": "2024-12-31T23:59:59.999999999Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.000Z", "2025-01-01T00:00:00", "2025-01-01T00:00:00Z"]',
));

test("history/settledAt/non-maximal-tie EARS 6.9.18.1, 6.9.18.2", check(
    '{"id": "settledAt/non-maximal-tie", "input": [{"createdAt": "2025-01-01T00:00:00.100"}, {"createdAt": "2025-01-01T00:00:00.1Z"}, {"createdAt": "2025-01-01T00:00:00.100000001Z"}, {"createdAt": "2024-12-31T23:59:59.999999999Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:00.100000001Z"]',
));

test("history/settledAt/replayed-boundary EARS 6.9.18.1, 6.9.18.3", check(
    '{"id": "settledAt/replayed-boundary", "input": [{"createdAt": "2025-01-01T00:00:01Z"}, {"createdAt": "2025-01-01T00:00:00.1Z"}, {"createdAt": "2025-01-01T00:00:01Z"}], "operation": "settledAt"}',
    '["2025-01-01T00:00:01Z"]',
));

test("history/phaseIndex/empty EARS 6.1.16.1", check(
    '{"id": "phaseIndex/empty", "input": [], "operation": "phaseIndex"}',
    '[-1]',
));

test("history/phaseIndex/first EARS 6.1.16.2", check(
    '{"id": "phaseIndex/first", "input": ["a"], "operation": "phaseIndex"}',
    '[0]',
));

test("history/phaseIndex/replay EARS 6.1.16.2", check(
    '{"id": "phaseIndex/replay", "input": ["a", "a"], "operation": "phaseIndex"}',
    '[0]',
));

test("history/phaseIndex/two EARS 6.1.16.2", check(
    '{"id": "phaseIndex/two", "input": ["b", "a"], "operation": "phaseIndex"}',
    '[1]',
));

test("history/phaseIndex/repeated-non-adjacent EARS 6.1.16.2", check(
    '{"id": "phaseIndex/repeated-non-adjacent", "input": ["a", "b", "a"], "operation": "phaseIndex"}',
    '[1]',
));

test("history/phaseIndex/three EARS 6.1.16.2", check(
    '{"id": "phaseIndex/three", "input": ["a", "b", "a", "c", "b"], "operation": "phaseIndex"}',
    '[2]',
));

test("history/phaseIndex/reordered EARS 6.1.16.2", check(
    '{"id": "phaseIndex/reordered", "input": ["c", "a", "b", "b", "a"], "operation": "phaseIndex"}',
    '[2]',
));

test("history/phaseIndex/case-sensitive EARS 6.1.16.2", check(
    '{"id": "phaseIndex/case-sensitive", "input": ["a", "A", "a"], "operation": "phaseIndex"}',
    '[1]',
));

test("history/heldTotals/two-placements EARS 6.1.10", check(
    '{"id": "heldTotals/two-placements", "input": {"nodes": ["alpha", "beta"], "rows": [{"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "common", "delta": 1, "node": "beta"}]}, "operation": "heldTotals"}',
    '[[1, 1]]',
));

test("history/heldTotals/replayed-at-one EARS 6.1.10", check(
    '{"id": "heldTotals/replayed-at-one", "input": {"nodes": ["alpha", "beta"], "rows": [{"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "common", "delta": 1, "node": "beta"}, {"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "extra", "delta": 1, "node": "alpha"}]}, "operation": "heldTotals"}',
    '[[2, 1]]',
));

test("history/heldTotals/replayed-at-both EARS 6.1.10", check(
    '{"id": "heldTotals/replayed-at-both", "input": {"nodes": ["alpha", "beta"], "rows": [{"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "extra", "delta": 1, "node": "alpha"}, {"datum": "common", "delta": 1, "node": "beta"}, {"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "common", "delta": 1, "node": "beta"}, {"datum": "correction", "delta": -1, "node": "beta"}, {"datum": "correction", "delta": -1, "node": "beta"}]}, "operation": "heldTotals"}',
    '[[2, 0]]',
));

test("history/heldTotals/different-order EARS 6.1.10", check(
    '{"id": "heldTotals/different-order", "input": {"nodes": ["alpha", "beta"], "rows": [{"datum": "correction", "delta": -1, "node": "beta"}, {"datum": "common", "delta": 1, "node": "beta"}, {"datum": "extra", "delta": 1, "node": "alpha"}, {"datum": "common", "delta": 1, "node": "beta"}, {"datum": "common", "delta": 1, "node": "alpha"}, {"datum": "correction", "delta": -1, "node": "beta"}, {"datum": "common", "delta": 1, "node": "alpha"}]}, "operation": "heldTotals"}',
    '[[2, 0]]',
));
