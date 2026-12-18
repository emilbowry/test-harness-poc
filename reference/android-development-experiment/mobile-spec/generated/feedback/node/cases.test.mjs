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

test("feedback/feedbackField/bug/name/absent EARS 8.5.10", check(
    '{"id": "feedbackField/bug/name/absent", "input": {"count": 0, "field": "name", "kind": "bug", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/null EARS 8.5.10", check(
    '{"id": "feedbackField/bug/name/null", "input": {"count": 0, "field": "name", "kind": "bug", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/number EARS 8.5.10", check(
    '{"id": "feedbackField/bug/name/number", "input": {"count": 0, "field": "name", "kind": "bug", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/empty EARS 8.5.10", check(
    '{"id": "feedbackField/bug/name/empty", "input": {"count": 0, "field": "name", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/bug/name/whitespace", "input": {"count": 1, "field": "name", "kind": "bug", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/bug/name/one-below", "input": {"count": 199, "field": "name", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 199}]',
));

test("feedback/feedbackField/bug/name/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/name/at-limit", "input": {"count": 200, "field": "name", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/bug/name/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/bug/name/one-above", "input": {"count": 201, "field": "name", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/bug/name/with-space", "input": {"count": 199, "field": "name", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 199}]',
));

test("feedback/feedbackField/bug/name/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/bug/name/trailing-overflow", "input": {"count": 200, "field": "name", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/name/astral-limit", "input": {"count": 100, "field": "name", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/bug/name/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/name/astral-over", "input": {"count": 101, "field": "name", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/name/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/name/combining-limit", "input": {"count": 100, "field": "name", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/bug/name/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/name/combining-over", "input": {"count": 101, "field": "name", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/absent EARS 8.5.10", check(
    '{"id": "feedbackField/feature/title/absent", "input": {"count": 0, "field": "title", "kind": "feature", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/null EARS 8.5.10", check(
    '{"id": "feedbackField/feature/title/null", "input": {"count": 0, "field": "title", "kind": "feature", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/number EARS 8.5.10", check(
    '{"id": "feedbackField/feature/title/number", "input": {"count": 0, "field": "title", "kind": "feature", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/empty EARS 8.5.10", check(
    '{"id": "feedbackField/feature/title/empty", "input": {"count": 0, "field": "title", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/feature/title/whitespace", "input": {"count": 1, "field": "title", "kind": "feature", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/feature/title/one-below", "input": {"count": 199, "field": "title", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 199}]',
));

test("feedback/feedbackField/feature/title/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/title/at-limit", "input": {"count": 200, "field": "title", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/feature/title/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/feature/title/one-above", "input": {"count": 201, "field": "title", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/feature/title/with-space", "input": {"count": 199, "field": "title", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 199}]',
));

test("feedback/feedbackField/feature/title/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/feature/title/trailing-overflow", "input": {"count": 200, "field": "title", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/title/astral-limit", "input": {"count": 100, "field": "title", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/feature/title/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/title/astral-over", "input": {"count": 101, "field": "title", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/title/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/title/combining-limit", "input": {"count": 100, "field": "title", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 200}]',
));

test("feedback/feedbackField/feature/title/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/title/combining-over", "input": {"count": 101, "field": "title", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/absent EARS 8.5.10", check(
    '{"id": "feedbackField/general/description/absent", "input": {"count": 0, "field": "description", "kind": "general", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/null EARS 8.5.10", check(
    '{"id": "feedbackField/general/description/null", "input": {"count": 0, "field": "description", "kind": "general", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/number EARS 8.5.10", check(
    '{"id": "feedbackField/general/description/number", "input": {"count": 0, "field": "description", "kind": "general", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/empty EARS 8.5.10", check(
    '{"id": "feedbackField/general/description/empty", "input": {"count": 0, "field": "description", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/general/description/whitespace", "input": {"count": 1, "field": "description", "kind": "general", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/general/description/one-below", "input": {"count": 9999, "field": "description", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/description/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/description/at-limit", "input": {"count": 10000, "field": "description", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/description/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/general/description/one-above", "input": {"count": 10001, "field": "description", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/general/description/with-space", "input": {"count": 9999, "field": "description", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/description/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/general/description/trailing-overflow", "input": {"count": 10000, "field": "description", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/description/astral-limit", "input": {"count": 5000, "field": "description", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/description/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/description/astral-over", "input": {"count": 5001, "field": "description", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/description/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/description/combining-limit", "input": {"count": 5000, "field": "description", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/description/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/description/combining-over", "input": {"count": 5001, "field": "description", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/absent EARS 8.5.10", check(
    '{"id": "feedbackField/bug/client/absent", "input": {"count": 0, "field": "client", "kind": "bug", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/null EARS 8.5.10", check(
    '{"id": "feedbackField/bug/client/null", "input": {"count": 0, "field": "client", "kind": "bug", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/number EARS 8.5.10", check(
    '{"id": "feedbackField/bug/client/number", "input": {"count": 0, "field": "client", "kind": "bug", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/empty EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/empty", "input": {"count": 0, "field": "client", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/bug/client/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/whitespace", "input": {"count": 1, "field": "client", "kind": "bug", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/bug/client/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/one-below", "input": {"count": 999, "field": "client", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 999}]',
));

test("feedback/feedbackField/bug/client/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/at-limit", "input": {"count": 1000, "field": "client", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 1000}]',
));

test("feedback/feedbackField/bug/client/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/bug/client/one-above", "input": {"count": 1001, "field": "client", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/with-space", "input": {"count": 999, "field": "client", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 999}]',
));

test("feedback/feedbackField/bug/client/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/bug/client/trailing-overflow", "input": {"count": 1000, "field": "client", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/astral-limit", "input": {"count": 500, "field": "client", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 1000}]',
));

test("feedback/feedbackField/bug/client/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/client/astral-over", "input": {"count": 501, "field": "client", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/client/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/client/combining-limit", "input": {"count": 500, "field": "client", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 1000}]',
));

test("feedback/feedbackField/bug/client/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/client/combining-over", "input": {"count": 501, "field": "client", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/absent EARS 8.5.10", check(
    '{"id": "feedbackField/bug/steps/absent", "input": {"count": 0, "field": "steps", "kind": "bug", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/null EARS 8.5.10", check(
    '{"id": "feedbackField/bug/steps/null", "input": {"count": 0, "field": "steps", "kind": "bug", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/number EARS 8.5.10", check(
    '{"id": "feedbackField/bug/steps/number", "input": {"count": 0, "field": "steps", "kind": "bug", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/empty EARS 8.5.10", check(
    '{"id": "feedbackField/bug/steps/empty", "input": {"count": 0, "field": "steps", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/bug/steps/whitespace", "input": {"count": 1, "field": "steps", "kind": "bug", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/bug/steps/one-below", "input": {"count": 9999, "field": "steps", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/steps/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/steps/at-limit", "input": {"count": 10000, "field": "steps", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/steps/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/bug/steps/one-above", "input": {"count": 10001, "field": "steps", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/bug/steps/with-space", "input": {"count": 9999, "field": "steps", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/steps/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/bug/steps/trailing-overflow", "input": {"count": 10000, "field": "steps", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/steps/astral-limit", "input": {"count": 5000, "field": "steps", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/steps/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/steps/astral-over", "input": {"count": 5001, "field": "steps", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/steps/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/steps/combining-limit", "input": {"count": 5000, "field": "steps", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/steps/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/steps/combining-over", "input": {"count": 5001, "field": "steps", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/absent EARS 8.5.10", check(
    '{"id": "feedbackField/bug/expected/absent", "input": {"count": 0, "field": "expected", "kind": "bug", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/null EARS 8.5.10", check(
    '{"id": "feedbackField/bug/expected/null", "input": {"count": 0, "field": "expected", "kind": "bug", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/number EARS 8.5.10", check(
    '{"id": "feedbackField/bug/expected/number", "input": {"count": 0, "field": "expected", "kind": "bug", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/empty EARS 8.5.10", check(
    '{"id": "feedbackField/bug/expected/empty", "input": {"count": 0, "field": "expected", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/bug/expected/whitespace", "input": {"count": 1, "field": "expected", "kind": "bug", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/bug/expected/one-below", "input": {"count": 9999, "field": "expected", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/expected/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/expected/at-limit", "input": {"count": 10000, "field": "expected", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/expected/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/bug/expected/one-above", "input": {"count": 10001, "field": "expected", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/bug/expected/with-space", "input": {"count": 9999, "field": "expected", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/expected/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/bug/expected/trailing-overflow", "input": {"count": 10000, "field": "expected", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/expected/astral-limit", "input": {"count": 5000, "field": "expected", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/expected/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/expected/astral-over", "input": {"count": 5001, "field": "expected", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/expected/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/expected/combining-limit", "input": {"count": 5000, "field": "expected", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/expected/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/expected/combining-over", "input": {"count": 5001, "field": "expected", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/absent EARS 8.5.10", check(
    '{"id": "feedbackField/bug/actual/absent", "input": {"count": 0, "field": "actual", "kind": "bug", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/null EARS 8.5.10", check(
    '{"id": "feedbackField/bug/actual/null", "input": {"count": 0, "field": "actual", "kind": "bug", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/number EARS 8.5.10", check(
    '{"id": "feedbackField/bug/actual/number", "input": {"count": 0, "field": "actual", "kind": "bug", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/empty EARS 8.5.10", check(
    '{"id": "feedbackField/bug/actual/empty", "input": {"count": 0, "field": "actual", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/whitespace EARS 8.5.10", check(
    '{"id": "feedbackField/bug/actual/whitespace", "input": {"count": 1, "field": "actual", "kind": "bug", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/bug/actual/one-below", "input": {"count": 9999, "field": "actual", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/actual/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/actual/at-limit", "input": {"count": 10000, "field": "actual", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/actual/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/bug/actual/one-above", "input": {"count": 10001, "field": "actual", "kind": "bug", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/bug/actual/with-space", "input": {"count": 9999, "field": "actual", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/bug/actual/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/bug/actual/trailing-overflow", "input": {"count": 10000, "field": "actual", "kind": "bug", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/actual/astral-limit", "input": {"count": 5000, "field": "actual", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/actual/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/actual/astral-over", "input": {"count": 5001, "field": "actual", "kind": "bug", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/bug/actual/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/bug/actual/combining-limit", "input": {"count": 5000, "field": "actual", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/bug/actual/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/bug/actual/combining-over", "input": {"count": 5001, "field": "actual", "kind": "bug", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/absent EARS 8.5.10", check(
    '{"id": "feedbackField/feature/steps/absent", "input": {"count": 0, "field": "steps", "kind": "feature", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/null EARS 8.5.10", check(
    '{"id": "feedbackField/feature/steps/null", "input": {"count": 0, "field": "steps", "kind": "feature", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/number EARS 8.5.10", check(
    '{"id": "feedbackField/feature/steps/number", "input": {"count": 0, "field": "steps", "kind": "feature", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/empty EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/empty", "input": {"count": 0, "field": "steps", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/steps/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/whitespace", "input": {"count": 1, "field": "steps", "kind": "feature", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/steps/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/one-below", "input": {"count": 9999, "field": "steps", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/steps/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/at-limit", "input": {"count": 10000, "field": "steps", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/steps/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/feature/steps/one-above", "input": {"count": 10001, "field": "steps", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/with-space", "input": {"count": 9999, "field": "steps", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/steps/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/feature/steps/trailing-overflow", "input": {"count": 10000, "field": "steps", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/astral-limit", "input": {"count": 5000, "field": "steps", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/steps/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/steps/astral-over", "input": {"count": 5001, "field": "steps", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/steps/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/steps/combining-limit", "input": {"count": 5000, "field": "steps", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/steps/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/steps/combining-over", "input": {"count": 5001, "field": "steps", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/absent EARS 8.5.10", check(
    '{"id": "feedbackField/feature/expected/absent", "input": {"count": 0, "field": "expected", "kind": "feature", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/null EARS 8.5.10", check(
    '{"id": "feedbackField/feature/expected/null", "input": {"count": 0, "field": "expected", "kind": "feature", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/number EARS 8.5.10", check(
    '{"id": "feedbackField/feature/expected/number", "input": {"count": 0, "field": "expected", "kind": "feature", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/empty EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/empty", "input": {"count": 0, "field": "expected", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/expected/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/whitespace", "input": {"count": 1, "field": "expected", "kind": "feature", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/expected/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/one-below", "input": {"count": 9999, "field": "expected", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/expected/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/at-limit", "input": {"count": 10000, "field": "expected", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/expected/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/feature/expected/one-above", "input": {"count": 10001, "field": "expected", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/with-space", "input": {"count": 9999, "field": "expected", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/expected/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/feature/expected/trailing-overflow", "input": {"count": 10000, "field": "expected", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/astral-limit", "input": {"count": 5000, "field": "expected", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/expected/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/expected/astral-over", "input": {"count": 5001, "field": "expected", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/expected/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/expected/combining-limit", "input": {"count": 5000, "field": "expected", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/expected/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/expected/combining-over", "input": {"count": 5001, "field": "expected", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/absent EARS 8.5.10", check(
    '{"id": "feedbackField/feature/actual/absent", "input": {"count": 0, "field": "actual", "kind": "feature", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/null EARS 8.5.10", check(
    '{"id": "feedbackField/feature/actual/null", "input": {"count": 0, "field": "actual", "kind": "feature", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/number EARS 8.5.10", check(
    '{"id": "feedbackField/feature/actual/number", "input": {"count": 0, "field": "actual", "kind": "feature", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/empty EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/empty", "input": {"count": 0, "field": "actual", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/actual/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/whitespace", "input": {"count": 1, "field": "actual", "kind": "feature", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/feature/actual/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/one-below", "input": {"count": 9999, "field": "actual", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/actual/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/at-limit", "input": {"count": 10000, "field": "actual", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/actual/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/feature/actual/one-above", "input": {"count": 10001, "field": "actual", "kind": "feature", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/with-space", "input": {"count": 9999, "field": "actual", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/feature/actual/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/feature/actual/trailing-overflow", "input": {"count": 10000, "field": "actual", "kind": "feature", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/astral-limit", "input": {"count": 5000, "field": "actual", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/actual/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/actual/astral-over", "input": {"count": 5001, "field": "actual", "kind": "feature", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/feature/actual/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/feature/actual/combining-limit", "input": {"count": 5000, "field": "actual", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/feature/actual/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/feature/actual/combining-over", "input": {"count": 5001, "field": "actual", "kind": "feature", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/absent EARS 8.5.10", check(
    '{"id": "feedbackField/general/steps/absent", "input": {"count": 0, "field": "steps", "kind": "general", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/null EARS 8.5.10", check(
    '{"id": "feedbackField/general/steps/null", "input": {"count": 0, "field": "steps", "kind": "general", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/number EARS 8.5.10", check(
    '{"id": "feedbackField/general/steps/number", "input": {"count": 0, "field": "steps", "kind": "general", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/empty EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/empty", "input": {"count": 0, "field": "steps", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/steps/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/whitespace", "input": {"count": 1, "field": "steps", "kind": "general", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/steps/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/one-below", "input": {"count": 9999, "field": "steps", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/steps/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/at-limit", "input": {"count": 10000, "field": "steps", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/steps/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/general/steps/one-above", "input": {"count": 10001, "field": "steps", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/with-space", "input": {"count": 9999, "field": "steps", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/steps/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/general/steps/trailing-overflow", "input": {"count": 10000, "field": "steps", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/astral-limit", "input": {"count": 5000, "field": "steps", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/steps/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/steps/astral-over", "input": {"count": 5001, "field": "steps", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/steps/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/steps/combining-limit", "input": {"count": 5000, "field": "steps", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/steps/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/steps/combining-over", "input": {"count": 5001, "field": "steps", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/absent EARS 8.5.10", check(
    '{"id": "feedbackField/general/expected/absent", "input": {"count": 0, "field": "expected", "kind": "general", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/null EARS 8.5.10", check(
    '{"id": "feedbackField/general/expected/null", "input": {"count": 0, "field": "expected", "kind": "general", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/number EARS 8.5.10", check(
    '{"id": "feedbackField/general/expected/number", "input": {"count": 0, "field": "expected", "kind": "general", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/empty EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/empty", "input": {"count": 0, "field": "expected", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/expected/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/whitespace", "input": {"count": 1, "field": "expected", "kind": "general", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/expected/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/one-below", "input": {"count": 9999, "field": "expected", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/expected/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/at-limit", "input": {"count": 10000, "field": "expected", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/expected/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/general/expected/one-above", "input": {"count": 10001, "field": "expected", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/with-space", "input": {"count": 9999, "field": "expected", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/expected/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/general/expected/trailing-overflow", "input": {"count": 10000, "field": "expected", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/astral-limit", "input": {"count": 5000, "field": "expected", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/expected/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/expected/astral-over", "input": {"count": 5001, "field": "expected", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/expected/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/expected/combining-limit", "input": {"count": 5000, "field": "expected", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/expected/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/expected/combining-over", "input": {"count": 5001, "field": "expected", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/absent EARS 8.5.10", check(
    '{"id": "feedbackField/general/actual/absent", "input": {"count": 0, "field": "actual", "kind": "general", "space": false, "unit": "", "variant": "omit"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/null EARS 8.5.10", check(
    '{"id": "feedbackField/general/actual/null", "input": {"count": 0, "field": "actual", "kind": "general", "space": false, "unit": "", "variant": "null"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/number EARS 8.5.10", check(
    '{"id": "feedbackField/general/actual/number", "input": {"count": 0, "field": "actual", "kind": "general", "space": false, "unit": "", "variant": "number"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/empty EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/empty", "input": {"count": 0, "field": "actual", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/actual/whitespace EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/whitespace", "input": {"count": 1, "field": "actual", "kind": "general", "space": false, "unit": " \\t\\n", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 0}]',
));

test("feedback/feedbackField/general/actual/one-below EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/one-below", "input": {"count": 9999, "field": "actual", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/actual/at-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/at-limit", "input": {"count": 10000, "field": "actual", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/actual/one-above EARS 8.5.11", check(
    '{"id": "feedbackField/general/actual/one-above", "input": {"count": 10001, "field": "actual", "kind": "general", "space": false, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/with-space EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/with-space", "input": {"count": 9999, "field": "actual", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 9999}]',
));

test("feedback/feedbackField/general/actual/trailing-overflow EARS 8.5.11", check(
    '{"id": "feedbackField/general/actual/trailing-overflow", "input": {"count": 10000, "field": "actual", "kind": "general", "space": true, "unit": "x", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/astral-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/astral-limit", "input": {"count": 5000, "field": "actual", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/actual/astral-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/actual/astral-over", "input": {"count": 5001, "field": "actual", "kind": "general", "space": false, "unit": "\\ud83d\\ude00", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackField/general/actual/combining-limit EARS 8.5.12", check(
    '{"id": "feedbackField/general/actual/combining-limit", "input": {"count": 5000, "field": "actual", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": true, "decoded": true, "retained": 10000}]',
));

test("feedback/feedbackField/general/actual/combining-over EARS 8.5.11", check(
    '{"id": "feedbackField/general/actual/combining-over", "input": {"count": 5001, "field": "actual", "kind": "general", "space": false, "unit": "e\\u0301", "variant": "text"}, "operation": "feedbackField"}',
    '[{"composed": false, "decoded": false, "retained": -1}]',
));

test("feedback/feedbackReport/bug EARS 8.5.12", check(
    '{"id": "feedbackReport/bug", "input": {"actual": " \\tSpinner\\n ", "client": " \\t2.0 (17); TestOS\\n ", "description": " \\tOpen Work\\nSelect a unit\\n ", "expected": " \\tChecklist\\n ", "kind": "bug", "name": " \\tTest worker\\n ", "photos": [{"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-2.jpg"}], "steps": " \\tPress Load\\n ", "title": " \\tCannot load\\n "}, "operation": "feedbackReport"}',
    '[{"attachments": ["/9j/Ag==", "/9j/AQ=="], "received": {"actual": "Spinner", "client": "2.0 (17); TestOS", "description": "Open Work\\nSelect a unit", "expected": "Checklist", "kind": "bug", "name": "Test worker", "photos": [{"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-2.jpg"}], "steps": "Press Load", "title": "Cannot load"}}]',
));

test("feedback/feedbackReport/outer-spaces EARS 8.5.12", check(
    '{"id": "feedbackReport/outer-spaces", "input": {"actual": "  Blank  ", "client": "  2.0 (17); SampleOS  ", "description": "  Line one\\nLine two  ", "expected": "  Done  ", "kind": "bug", "name": " Alice ", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}], "steps": "  Step 1  ", "title": " Trim title "}, "operation": "feedbackReport"}',
    '[{"attachments": ["/9j/AQ=="], "received": {"actual": "Blank", "client": "2.0 (17); SampleOS", "description": "Line one\\nLine two", "expected": "Done", "kind": "bug", "name": "Alice", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}], "steps": "Step 1", "title": "Trim title"}}]',
));

test("feedback/feedbackReport/general-hidden-text EARS 8.5.12", check(
    '{"id": "feedbackReport/general-hidden-text", "input": {"actual": " \\tSpinner\\n ", "client": " \\t2.0 (17); TestOS\\n ", "description": " \\tOpen Work\\nSelect a unit\\n ", "expected": " \\tChecklist\\n ", "kind": "general", "name": " \\tTest worker\\n ", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-2.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-3.jpg"}], "steps": " \\tPress Load\\n ", "title": " \\tCannot load\\n "}, "operation": "feedbackReport"}',
    '[{"attachments": ["/9j/AQ==", "/9j/Ag==", "/9j/AQ=="], "received": {"actual": "Spinner", "client": "2.0 (17); TestOS", "description": "Open Work\\nSelect a unit", "expected": "Checklist", "kind": "general", "name": "Test worker", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-2.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-3.jpg"}], "steps": "Press Load", "title": "Cannot load"}}]',
));

test("feedback/feedbackReport/feature-blank EARS 8.5.12", check(
    '{"id": "feedbackReport/feature-blank", "input": {"actual": " \\t\\n ", "client": " \\t2.0 (17); TestOS\\n ", "description": " \\tOpen Work\\nSelect a unit\\n ", "expected": " \\t\\n ", "kind": "feature", "name": " \\tTest worker\\n ", "photos": [], "steps": " \\t\\n ", "title": " \\tCannot load\\n "}, "operation": "feedbackReport"}',
    '[{"attachments": [], "received": {"actual": "", "client": "2.0 (17); TestOS", "description": "Open Work\\nSelect a unit", "expected": "", "kind": "feature", "name": "Test worker", "photos": [], "steps": "", "title": "Cannot load"}}]',
));

test("feedback/feedbackReport/feature-hidden-text EARS 8.5.12", check(
    '{"id": "feedbackReport/feature-hidden-text", "input": {"actual": " \\tSpinner\\n ", "client": " \\t2.0 (17); TestOS\\n ", "description": " \\tOpen Work\\nSelect a unit\\n ", "expected": " \\tChecklist\\n ", "kind": "feature", "name": " \\tTest worker\\n ", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}], "steps": " \\tPress Load\\n ", "title": " \\tCannot load\\n "}, "operation": "feedbackReport"}',
    '[{"attachments": ["/9j/AQ=="], "received": {"actual": "Spinner", "client": "2.0 (17); TestOS", "description": "Open Work\\nSelect a unit", "expected": "Checklist", "kind": "feature", "name": "Test worker", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}], "steps": "Press Load", "title": "Cannot load"}}]',
));

test("feedback/feedbackReport/general-blank EARS 8.5.12", check(
    '{"id": "feedbackReport/general-blank", "input": {"actual": " \\t\\n ", "client": " \\t2.0 (17); TestOS\\n ", "description": " \\tOpen Work\\nSelect a unit\\n ", "expected": " \\t\\n ", "kind": "general", "name": " \\tTest worker\\n ", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-2.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-3.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-4.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-5.jpg"}], "steps": " \\t\\n ", "title": " \\tCannot load\\n "}, "operation": "feedbackReport"}',
    '[{"attachments": ["/9j/AQ==", "/9j/Ag==", "/9j/AQ==", "/9j/Ag==", "/9j/AQ=="], "received": {"actual": "", "client": "2.0 (17); TestOS", "description": "Open Work\\nSelect a unit", "expected": "", "kind": "general", "name": "Test worker", "photos": [{"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-1.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-2.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-3.jpg"}, {"base64": "/9j/Ag==", "contentType": "image/jpeg", "name": "photo-4.jpg"}, {"base64": "/9j/AQ==", "contentType": "image/jpeg", "name": "photo-5.jpg"}], "steps": "", "title": "Cannot load"}}]',
));

test("feedback/feedbackAttachments/empty-list EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/empty-list", "input": [], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 0, "decoded": true}]',
));

test("feedback/feedbackAttachments/three-supported-types EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/three-supported-types", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/webp", "count": 5, "octets": [82, 73, 70, 70, 9, 11, 0, 0, 87, 69, 66, 80], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 3, "decoded": true}]',
));

test("feedback/feedbackAttachments/five-photos-accepted EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/five-photos-accepted", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/webp", "count": 5, "octets": [82, 73, 70, 70, 9, 11, 0, 0, 87, 69, 66, 80], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 5, "decoded": true}]',
));

test("feedback/feedbackAttachments/six-photos-rejected EARS 8.5.13", check(
    '{"id": "feedbackAttachments/six-photos-rejected", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/webp", "count": 5, "octets": [82, 73, 70, 70, 9, 11, 0, 0, 87, 69, 66, 80], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/webp", "count": 5, "octets": [82, 73, 70, 70, 9, 11, 0, 0, 87, 69, 66, 80], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/unsupported-mime EARS 8.5.14", check(
    '{"id": "feedbackAttachments/unsupported-mime", "input": [{"contentType": "image/gif", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/filename-at-limit EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/filename-at-limit", "input": [{"contentType": "image/jpeg", "count": 200, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/filename-over-limit EARS 8.5.14", check(
    '{"id": "feedbackAttachments/filename-over-limit", "input": [{"contentType": "image/jpeg", "count": 201, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/filename-cr EARS 8.5.14", check(
    '{"id": "feedbackAttachments/filename-cr", "input": [{"contentType": "image/jpeg", "count": 1, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a\\rb"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/filename-lf EARS 8.5.14", check(
    '{"id": "feedbackAttachments/filename-lf", "input": [{"contentType": "image/jpeg", "count": 1, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a\\nb"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/empty-base64 EARS 8.5.14", check(
    '{"id": "feedbackAttachments/empty-base64", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/bad-base64 EARS 8.5.14", check(
    '{"id": "feedbackAttachments/bad-base64", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [], "padding": 0, "raw": "!???", "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/missing-padding EARS 8.5.14", check(
    '{"id": "feedbackAttachments/missing-padding", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [], "padding": 0, "raw": "/9g", "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/one-byte-jpeg EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/one-byte-jpeg", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/two-byte-jpeg EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/two-byte-jpeg", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/corrupt-jpeg-first EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/corrupt-jpeg-first", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [0, 216, 255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/corrupt-jpeg-middle EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/corrupt-jpeg-middle", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 0, 255], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/corrupt-jpeg-last EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/corrupt-jpeg-last", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 0], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/png-truncated EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/png-truncated", "input": [{"contentType": "image/png", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/png-labelled-jpeg EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/png-labelled-jpeg", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 0, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [137, 80, 78, 71, 13, 10, 26, 10], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 2, "decoded": true}]',
));

test("feedback/feedbackAttachments/webp-truncated EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/webp-truncated", "input": [{"contentType": "image/webp", "count": 5, "octets": [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/webp-missing-riff EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/webp-missing-riff", "input": [{"contentType": "image/webp", "count": 5, "octets": [0, 0, 0, 0, 0, 0, 0, 0, 87, 69, 66, 80], "padding": 0, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/single-photo-at-limit EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/single-photo-at-limit", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749997, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 1, "decoded": true}]',
));

test("feedback/feedbackAttachments/single-photo-over-limit EARS 8.5.15", check(
    '{"id": "feedbackAttachments/single-photo-over-limit", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749998, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackAttachments/four-photos-at-total-limit EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/four-photos-at-total-limit", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 749997, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 4, "decoded": true}]',
));

test("feedback/feedbackAttachments/five-photos-at-total-limit EARS 8.5.12, 8.5.16", check(
    '{"id": "feedbackAttachments/five-photos-at-total-limit", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": true, "count": 5, "decoded": true}]',
));

test("feedback/feedbackAttachments/five-photos-over-total-limit EARS 8.5.15", check(
    '{"id": "feedbackAttachments/five-photos-over-total-limit", "input": [{"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599998, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}, {"contentType": "image/jpeg", "count": 5, "octets": [255, 216, 255], "padding": 599997, "raw": null, "unit": "a"}], "operation": "feedbackAttachments"}',
    '[{"composed": false, "count": -1, "decoded": false}]',
));

test("feedback/feedbackBody/below EARS 8.5.17", check(
    '{"id": "feedbackBody/below", "input": {"malformed": false, "units": 4199999}, "operation": "feedbackBody"}',
    '[{"calls": 1, "message": "", "status": 200}]',
));

test("feedback/feedbackBody/at EARS 8.5.17", check(
    '{"id": "feedbackBody/at", "input": {"malformed": false, "units": 4200000}, "operation": "feedbackBody"}',
    '[{"calls": 1, "message": "", "status": 200}]',
));

test("feedback/feedbackBody/over EARS 8.5.17", check(
    '{"id": "feedbackBody/over", "input": {"malformed": false, "units": 4200001}, "operation": "feedbackBody"}',
    '[{"calls": 0, "message": "The report is too large.", "status": 400}]',
));

test("feedback/feedbackBody/before-parsing EARS 8.5.17", check(
    '{"id": "feedbackBody/before-parsing", "input": {"malformed": true, "units": 4200001}, "operation": "feedbackBody"}',
    '[{"calls": 0, "message": "The report is too large.", "status": 400}]',
));
