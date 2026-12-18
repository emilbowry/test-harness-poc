const runtime = "javascriptcore";
const command = [process.env.JSC || 'jsc'];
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

test("phase/phase/empty EARS 6.1.14", check(
    '{"id": "phase/empty", "input": [], "operation": "phase"}',
    '[0]',
));

test("phase/phase/only-absent EARS 6.1.14", check(
    '{"id": "phase/only-absent", "input": [{"datum": "m", "node": "B"}], "operation": "phase"}',
    '[0]',
));

test("phase/phase/only-undefined EARS 6.1.14", check(
    '{"id": "phase/only-undefined", "input": [{"datum": "m", "delta": {"$": "undefined"}, "node": "B"}], "operation": "phase"}',
    '[0]',
));

test("phase/phase/single EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/single", "input": [{"datum": "x", "delta": 1, "node": "A"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/zero-alone EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/zero-alone", "input": [{"datum": "z", "delta": 0, "node": "B"}], "operation": "phase"}',
    '[0]',
));

test("phase/phase/negative-alone EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/negative-alone", "input": [{"datum": "d", "delta": -1, "node": "B"}], "operation": "phase"}',
    '[-1]',
));

test("phase/phase/sum-within-node EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/sum-within-node", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "y", "delta": 1, "node": "A"}], "operation": "phase"}',
    '[2]',
));

test("phase/phase/replay-single-node EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/replay-single-node", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "A"}, {"datum": "y", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "A"}], "operation": "phase"}',
    '[2]',
));

test("phase/phase/shared-contribution EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/shared-contribution", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "y", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "B"}, {"datum": "x", "delta": 1, "node": "B"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/shared-reordered EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/shared-reordered", "input": [{"datum": "x", "delta": 1, "node": "B"}, {"datum": "y", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "B"}, {"datum": "x", "delta": 1, "node": "A"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/shared-unreplayed EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/shared-unreplayed", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "y", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "B"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/absent-elsewhere EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/absent-elsewhere", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "m", "node": "B"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/undefined-elsewhere EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/undefined-elsewhere", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "m", "delta": {"$": "undefined"}, "node": "B"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/zero-elsewhere EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/zero-elsewhere", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "z", "delta": 0, "node": "B"}], "operation": "phase"}',
    '[0]',
));

test("phase/phase/empty-before-weight EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/empty-before-weight", "input": [{"datum": "x", "node": "A"}, {"datum": "x", "delta": 1, "node": "A"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/empty-after-weight EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/empty-after-weight", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "x", "delta": {"$": "undefined"}, "node": "A"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/cancel EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/cancel", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "d", "delta": -1, "node": "A"}], "operation": "phase"}',
    '[0]',
));

test("phase/phase/negative-minimum EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/negative-minimum", "input": [{"datum": "d", "delta": -1, "node": "B"}, {"datum": "x", "delta": 1, "node": "A"}, {"datum": "y", "delta": 1, "node": "A"}, {"datum": "d", "delta": -1, "node": "B"}], "operation": "phase"}',
    '[-1]',
));

test("phase/phase/weighted EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/weighted", "input": [{"datum": "big", "delta": 5, "node": "A"}, {"datum": "q", "delta": -2, "node": "A"}, {"datum": "y", "delta": 4, "node": "B"}], "operation": "phase"}',
    '[3]',
));

test("phase/phase/independent-keys EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/independent-keys", "input": [{"datum": "c", "delta": 3, "node": "ab"}, {"datum": "bc", "delta": 2, "node": "a"}], "operation": "phase"}',
    '[2]',
));

test("phase/phase/prototype-keys EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/prototype-keys", "input": [{"datum": "constructor", "delta": 2, "node": "__proto__"}, {"datum": "__proto__", "delta": 4, "node": "toString"}], "operation": "phase"}',
    '[2]',
));

test("phase/phase/separate-namespaces EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/separate-namespaces", "input": [{"datum": "x", "delta": 1, "node": "x"}, {"datum": "x", "delta": 1, "node": "y"}, {"datum": "y", "delta": 2, "node": "y"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/equal-minima EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/equal-minima", "input": [{"datum": "x", "delta": 1, "node": "A"}, {"datum": "x", "delta": 1, "node": "B"}], "operation": "phase"}',
    '[1]',
));

test("phase/phase/safe-maximum EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/safe-maximum", "input": [{"datum": "max", "delta": 9007199254740991, "node": "A"}], "operation": "phase"}',
    '[9007199254740991]',
));

test("phase/phase/safe-minimum EARS 6.1.11.1, 6.1.11.2", check(
    '{"id": "phase/safe-minimum", "input": [{"datum": "min", "delta": -9007199254740991, "node": "A"}], "operation": "phase"}',
    '[-9007199254740991]',
));
