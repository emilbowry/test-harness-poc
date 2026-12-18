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

test("presence/describe/omitted EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/omitted", "input": {}, "operation": "describe"}',
    '["missing"]',
));

test("presence/describe/undefined EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/undefined", "input": {"value": {"$": "undefined"}}, "operation": "describe"}',
    '["undefined"]',
));

test("presence/describe/null EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/null", "input": {"value": null}, "operation": "describe"}',
    '["null"]',
));

test("presence/describe/zero EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/zero", "input": {"value": 0}, "operation": "describe"}',
    '["zero"]',
));

test("presence/describe/positive EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/positive", "input": {"value": 7}, "operation": "describe"}',
    '["positive", "+"]',
));

test("presence/describe/negative EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/negative", "input": {"value": -7}, "operation": "describe"}',
    '["negative", "-"]',
));

test("presence/describe/upper EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/upper", "input": {"value": 9007199254740991}, "operation": "describe"}',
    '["positive", "+"]',
));

test("presence/describe/lower EARS 1.1, 1.2, 1.3, 1.4, 1.5, 1.6", check(
    '{"id": "describe/lower", "input": {"value": -9007199254740991}, "operation": "describe"}',
    '["negative", "-"]',
));

test("presence/negate/omitted EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/omitted", "input": {}, "operation": "negate"}',
    '[{}]',
));

test("presence/negate/undefined EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/undefined", "input": {"value": {"$": "undefined"}}, "operation": "negate"}',
    '[{"value": {"$": "undefined"}}]',
));

test("presence/negate/null EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/null", "input": {"value": null}, "operation": "negate"}',
    '[{"value": null}]',
));

test("presence/negate/zero EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/zero", "input": {"value": 0}, "operation": "negate"}',
    '[{"value": 0}]',
));

test("presence/negate/positive EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/positive", "input": {"value": 7}, "operation": "negate"}',
    '[{"value": -7}]',
));

test("presence/negate/negative EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/negative", "input": {"value": -7}, "operation": "negate"}',
    '[{"value": 7}]',
));

test("presence/negate/upper EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/upper", "input": {"value": 9007199254740991}, "operation": "negate"}',
    '[{"value": -9007199254740991}]',
));

test("presence/negate/lower EARS 2.1, 2.2, 2.3, 2.4", check(
    '{"id": "negate/lower", "input": {"value": -9007199254740991}, "operation": "negate"}',
    '[{"value": 9007199254740991}]',
));
