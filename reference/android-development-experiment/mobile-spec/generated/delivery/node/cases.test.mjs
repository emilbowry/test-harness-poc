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

test("delivery/outbound/new/save EARS 7.6.2, 7.6.3", check(
    '{"id": "outbound/new/save", "input": {"complete": false, "elapsed": 0, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/complete EARS 7.7.10, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/complete", "input": {"complete": true, "elapsed": 0, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/sign-off EARS 6.7.1, 7.7.10, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/sign-off", "input": {"complete": true, "elapsed": 0, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/before-due EARS 7.6.13, 7.7.14", check(
    '{"id": "outbound/new/before-due", "input": {"complete": true, "elapsed": 1, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/retry EARS 7.6.13, 7.6.11, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/retry", "input": {"complete": true, "elapsed": 600000, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/reconnect EARS 7.6.13, 7.7.13, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/reconnect", "input": {"complete": true, "elapsed": 1, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/unavailable-photo EARS 6.7.1, 7.7.10, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.10", check(
    '{"id": "outbound/new/unavailable-photo", "input": {"complete": true, "elapsed": 0, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": false, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": []}]',
));

test("delivery/outbound/new/other-witness EARS 7.6.13, 7.6.4, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/other-witness", "input": {"complete": true, "elapsed": 1, "history": [], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "peer"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/witness EARS 6.7.3, 7.6.26", check(
    '{"id": "outbound/new/witness", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/witness-without-leaf EARS 6.7.3, 7.6.11, 7.6.8, 7.6.19, 7.6.29", check(
    '{"id": "outbound/new/witness-without-leaf", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": "worker-a@example.invalid"}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000012"], "recovery": null, "workflow": "current-inspection"}], "uploads": []}]',
));

test("delivery/outbound/new/second-submission EARS 7.6.25, 6.7.4, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/second-submission", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": true, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:06:01.000Z", "createdBy": "worker-a", "delta": 0, "id": "second", "note": "Further evidence", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "second", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/second-witness EARS 7.6.16, 7.6.26", check(
    '{"id": "outbound/new/second-witness", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": true, "secondWitness": true, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/membership-ended EARS 7.6.15, 7.6.26", check(
    '{"id": "outbound/new/membership-ended", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": false, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/restart EARS 7.6.12, 7.6.1, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/restart", "input": {"complete": true, "elapsed": 0, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": true, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/new/restart-witness EARS 7.6.12, 7.6.26", check(
    '{"id": "outbound/new/restart-witness", "input": {"complete": true, "elapsed": 120000, "history": [], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": true, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/new/neutral-complete EARS 7.7.10, 7.6.8, 7.6.23, 7.6.24, 7.6.27, 7.6.9", check(
    '{"id": "outbound/new/neutral-complete", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988801000, "author": "peer", "delta": 0, "note": "Earlier work", "root": false}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 0, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "00000000-0000-4000-8000-000000000011", "parent": "vehicle-a"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000011", "00000000-0000-4000-8000-000000000012", "class", "unit", "vehicle-a"], "recovery": {"configurationId": "current-pin", "cut": "vehicle-a", "datums": [{"createdAt": "2026-11-18T08:00:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "opening", "note": null, "photos": [], "witness": "worker-a@example.invalid"}], "edges": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "holdings": [{"datum": "opening", "node": "class"}], "nodes": ["class", "unit", "vehicle-a"]}, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/save EARS 7.6.2, 7.6.3", check(
    '{"id": "outbound/inherited/save", "input": {"complete": false, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/complete EARS 7.7.10, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/complete", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/sign-off EARS 6.7.1, 7.7.10, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/sign-off", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/before-due EARS 7.6.13, 7.7.14", check(
    '{"id": "outbound/inherited/before-due", "input": {"complete": true, "elapsed": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/retry EARS 7.6.13, 7.6.11, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/retry", "input": {"complete": true, "elapsed": 600000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/reconnect EARS 7.6.13, 7.7.13, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/reconnect", "input": {"complete": true, "elapsed": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/unavailable-photo EARS 6.7.1, 7.7.10, 7.6.8, 7.6.28, 7.6.10", check(
    '{"id": "outbound/inherited/unavailable-photo", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": false, "reset": false, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": []}]',
));

test("delivery/outbound/inherited/other-witness EARS 7.6.13, 7.6.4, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/other-witness", "input": {"complete": true, "elapsed": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "peer"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000012"], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/witness EARS 6.7.3, 7.6.26", check(
    '{"id": "outbound/inherited/witness", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/witness-without-leaf EARS 6.7.3, 7.6.11, 7.6.8, 7.6.19, 7.6.29", check(
    '{"id": "outbound/inherited/witness-without-leaf", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 1, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": "worker-a@example.invalid"}], "edges": [{"child": "00000000-0000-4000-8000-000000000012", "parent": "00000000-0000-4000-8000-000000000011"}], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": ["00000000-0000-4000-8000-000000000012"], "recovery": null, "workflow": "current-inspection"}], "uploads": []}]',
));

test("delivery/outbound/inherited/second-submission EARS 7.6.25, 6.7.4, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/second-submission", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": true, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:06:01.000Z", "createdBy": "worker-a", "delta": 0, "id": "second", "note": "Further evidence", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "second", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/second-witness EARS 7.6.16, 7.6.26", check(
    '{"id": "outbound/inherited/second-witness", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": true, "secondWitness": true, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/membership-ended EARS 7.6.15, 7.6.26", check(
    '{"id": "outbound/inherited/membership-ended", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": false, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/restart EARS 7.6.12, 7.6.1, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/inherited/restart", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": true, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/outbound/inherited/restart-witness EARS 7.6.12, 7.6.26", check(
    '{"id": "outbound/inherited/restart-witness", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": true, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [{"marker": "current-inspection", "workflow": "current-inspection"}], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/closed-history EARS 7.6.6", check(
    '{"id": "outbound/inherited/closed-history", "input": {"complete": false, "elapsed": 0, "history": [{"at": 1794981600000, "author": "workflow", "delta": null, "note": null, "root": true}, {"at": 1794981700000, "author": "worker-a", "delta": null, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": false, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/prior-visit EARS 7.6.7", check(
    '{"id": "outbound/inherited/prior-visit", "input": {"complete": false, "elapsed": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}, {"at": 1794988860000, "author": "worker-a", "delta": 1, "note": "Responded", "root": false}, {"at": 1794988860001, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988860002, "author": "reviewer", "delta": -1, "note": "Further work", "root": false}, {"at": 1794988860003, "author": "workflow", "delta": -1, "note": null, "root": true}, {"at": 1794988860004, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": false, "photo": true, "reset": false, "restart": false, "roleIndex": 1, "save": false, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/next-visit EARS 7.6.14, 7.6.26", check(
    '{"id": "outbound/inherited/next-visit", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [{"at": 1794989220000, "author": "worker-b", "delta": 1, "note": "Responded", "root": false}, {"at": 1794989220001, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794989220002, "author": "reviewer", "delta": -1, "note": "Further work", "root": false}, {"at": 1794989220003, "author": "workflow", "delta": -1, "note": null, "root": true}, {"at": 1794989220004, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "pathConfirmed": true, "photo": true, "reset": true, "restart": false, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/inherited/restart-visit EARS 6.7.2, 7.6.26", check(
    '{"id": "outbound/inherited/restart-visit", "input": {"complete": true, "elapsed": 120000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [{"at": 1794989220000, "author": "worker-b", "delta": 1, "note": "Responded", "root": false}, {"at": 1794989220001, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794989220002, "author": "reviewer", "delta": -1, "note": "Further work", "root": false}, {"at": 1794989220003, "author": "workflow", "delta": -1, "note": null, "root": true}, {"at": 1794989220004, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": true, "roleIndex": 1, "save": true, "second": false, "secondWitness": false, "sign": true, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witness": "self"}, "operation": "outbound"}',
    '[{"departures": [], "packets": [], "uploads": []}]',
));

test("delivery/outbound/later-role EARS 7.7.10, 7.6.8, 7.6.28, 7.6.9", check(
    '{"id": "outbound/later-role", "input": {"complete": true, "elapsed": 0, "history": [{"at": 1794988799992, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799993, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799994, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799995, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "pathConfirmed": true, "photo": true, "reset": false, "restart": false, "roleIndex": 4, "save": true, "second": false, "secondWitness": false, "sign": false, "stages": [{"commit": true, "key": "alpha", "propagate": true}, {"commit": true, "key": "beta", "propagate": false}, {"commit": true, "key": "gamma", "propagate": false}, {"commit": true, "key": "delta", "propagate": true}, {"commit": true, "key": "epsilon", "propagate": false}], "witness": ""}, "operation": "outbound"}',
    '[{"departures": [], "packets": [{"datums": [{"createdAt": "2026-11-18T08:05:00.000Z", "createdBy": "worker-a", "delta": 0, "id": "first", "note": "Corner abrasion 52", "photos": ["supplied-photo"], "witness": null}], "edges": [], "holdings": [{"datum": "first", "node": "00000000-0000-4000-8000-000000000012"}], "nodes": [], "recovery": null, "workflow": "current-inspection"}], "uploads": [{"photo": "supplied-photo", "workflow": "current-inspection"}]}]',
));

test("delivery/retry/join/deadlines EARS 7.6.20, 7.7.10, 7.7.11", check(
    '{"id": "retry/join/deadlines", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 999, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 6999, "joined": false, "reset": false}, {"at": 7000, "joined": false, "reset": false}, {"at": 14999, "joined": false, "reset": false}, {"at": 15000, "joined": false, "reset": false}, {"at": 30999, "joined": false, "reset": false}, {"at": 31000, "joined": false, "reset": false}, {"at": 62999, "joined": false, "reset": false}, {"at": 63000, "joined": false, "reset": false}, {"at": 126999, "joined": false, "reset": false}, {"at": 127000, "joined": false, "reset": false}, {"at": 190999, "joined": false, "reset": false}, {"at": 191000, "joined": false, "reset": false}], "kind": "join"}, "operation": "retry"}',
    '[{"counts": [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/join/reset EARS 7.6.20, 7.7.10, 7.7.13", check(
    '{"id": "retry/join/reset", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 1250, "joined": false, "reset": true}, {"at": 2249, "joined": false, "reset": false}, {"at": 2250, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 4250, "joined": false, "reset": false}], "kind": "join"}, "operation": "retry"}',
    '[{"counts": [1, 1, 1, 0, 1, 0, 0, 1], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/prefix/deadlines EARS 7.6.5, 7.6.22, 7.7.10, 7.7.11", check(
    '{"id": "retry/prefix/deadlines", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 999, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 6999, "joined": false, "reset": false}, {"at": 7000, "joined": false, "reset": false}, {"at": 14999, "joined": false, "reset": false}, {"at": 15000, "joined": false, "reset": false}, {"at": 30999, "joined": false, "reset": false}, {"at": 31000, "joined": false, "reset": false}, {"at": 62999, "joined": false, "reset": false}, {"at": 63000, "joined": false, "reset": false}, {"at": 126999, "joined": false, "reset": false}, {"at": 127000, "joined": false, "reset": false}, {"at": 190999, "joined": false, "reset": false}, {"at": 191000, "joined": false, "reset": false}], "kind": "prefix"}, "operation": "retry"}',
    '[{"counts": [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/prefix/reset EARS 7.6.5, 7.6.22, 7.7.10, 7.7.12", check(
    '{"id": "retry/prefix/reset", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 1250, "joined": false, "reset": true}, {"at": 2249, "joined": false, "reset": false}, {"at": 2250, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 4250, "joined": false, "reset": false}], "kind": "prefix"}, "operation": "retry"}',
    '[{"counts": [1, 1, 0, 0, 0, 0, 1, 0], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/repair/deadlines EARS 7.7.10, 7.7.11", check(
    '{"id": "retry/repair/deadlines", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 999, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 6999, "joined": false, "reset": false}, {"at": 7000, "joined": false, "reset": false}, {"at": 14999, "joined": false, "reset": false}, {"at": 15000, "joined": false, "reset": false}, {"at": 30999, "joined": false, "reset": false}, {"at": 31000, "joined": false, "reset": false}, {"at": 62999, "joined": false, "reset": false}, {"at": 63000, "joined": false, "reset": false}, {"at": 126999, "joined": false, "reset": false}, {"at": 127000, "joined": false, "reset": false}, {"at": 190999, "joined": false, "reset": false}, {"at": 191000, "joined": false, "reset": false}], "kind": "repair"}, "operation": "retry"}',
    '[{"counts": [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/repair/reset EARS 7.7.10, 7.7.13", check(
    '{"id": "retry/repair/reset", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 1000, "joined": false, "reset": false}, {"at": 1250, "joined": false, "reset": true}, {"at": 2249, "joined": false, "reset": false}, {"at": 2250, "joined": false, "reset": false}, {"at": 2999, "joined": false, "reset": false}, {"at": 3000, "joined": false, "reset": false}, {"at": 4250, "joined": false, "reset": false}], "kind": "repair"}, "operation": "retry"}',
    '[{"counts": [1, 1, 1, 0, 1, 0, 0, 1], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/retry/join/confirmed EARS 7.6.20, 7.6.21, 7.7.10", check(
    '{"id": "retry/join/confirmed", "input": {"calls": [{"at": 0, "joined": false, "reset": false}, {"at": 1000, "joined": true, "reset": false}, {"at": 3000, "joined": true, "reset": true}], "kind": "join"}, "operation": "retry"}',
    '[{"counts": [1, 0, 0], "foreign": [], "other": [], "submitted": []}]',
));

test("delivery/packet/below EARS 7.6.8, 7.6.9", check(
    '{"id": "packet/below", "input": {"bytes": 499999, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "wide": false}, "operation": "packet"}',
    '[{"bundles": [2], "matched": [true, true], "photoIds": ["supplied-photo", "supplied-photo"], "placed": [true, true], "uploads": ["supplied-photo"]}]',
));

test("delivery/packet/at EARS 7.6.8, 7.6.9, 7.6.18", check(
    '{"id": "packet/at", "input": {"bytes": 500000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "wide": false}, "operation": "packet"}',
    '[{"bundles": [2], "matched": [true, true], "photoIds": ["supplied-photo", "supplied-photo"], "placed": [true, true], "uploads": ["supplied-photo"]}]',
));

test("delivery/packet/at-utf8 EARS 7.6.8, 7.6.9, 7.6.18", check(
    '{"id": "packet/at-utf8", "input": {"bytes": 500000, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "wide": true}, "operation": "packet"}',
    '[{"bundles": [2], "matched": [true, true], "photoIds": ["supplied-photo", "supplied-photo"], "placed": [true, true], "uploads": ["supplied-photo"]}]',
));

test("delivery/packet/above-utf8 EARS 7.6.8, 7.6.9, 7.6.17", check(
    '{"id": "packet/above-utf8", "input": {"bytes": 500001, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "wide": true}, "operation": "packet"}',
    '[{"bundles": [1, 1], "matched": [true, true], "photoIds": ["supplied-photo", "supplied-photo"], "placed": [true, true], "uploads": ["supplied-photo"]}]',
));

test("delivery/decisionAtCommit/initial EARS 7.3.11", check(
    '{"id": "decisionAtCommit/initial", "input": {"credit": 0, "history": [], "later": [], "member": true, "roleIndex": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": false}, "operation": "decisionAtCommit"}',
    '[{"credit": 1, "drafts": 0, "intact": true, "offered": 1, "pending": 1, "shared": 0, "status": "Pending Sync"}]',
));

test("delivery/decisionAtCommit/inherited EARS 7.3.11", check(
    '{"id": "decisionAtCommit/inherited", "input": {"credit": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": false}, "operation": "decisionAtCommit"}',
    '[{"credit": 0, "drafts": 0, "intact": true, "offered": 1, "pending": 1, "shared": 0, "status": "Pending Sync"}]',
));

test("delivery/decisionAtCommit/removed EARS 6.3.8, 7.3.4", check(
    '{"id": "decisionAtCommit/removed", "input": {"credit": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": false, "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": false}, "operation": "decisionAtCommit"}',
    '[{"credit": 0, "drafts": 1, "intact": true, "offered": 0, "pending": 0, "shared": 0, "status": "Saved"}]',
));

test("delivery/decisionAtCommit/removed-initial EARS 6.3.8, 7.3.4", check(
    '{"id": "decisionAtCommit/removed-initial", "input": {"credit": 0, "history": [], "later": [], "member": false, "roleIndex": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": false}, "operation": "decisionAtCommit"}',
    '[{"credit": 0, "drafts": 1, "intact": true, "offered": 0, "pending": 0, "shared": 0, "status": "Saved"}]',
));

test("delivery/decisionAtCommit/reopened EARS 6.3.8, 7.3.4, 7.3.17", check(
    '{"id": "decisionAtCommit/reopened", "input": {"credit": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [{"at": 1794989220000, "author": "worker-b", "delta": 1, "note": "Responded", "root": false}, {"at": 1794989220001, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794989220002, "author": "reviewer", "delta": -1, "note": "Further work", "root": false}, {"at": 1794989220003, "author": "workflow", "delta": -1, "note": null, "root": true}, {"at": 1794989220004, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": false}, "operation": "decisionAtCommit"}',
    '[{"credit": 0, "drafts": 1, "intact": true, "offered": 0, "pending": 0, "shared": 0, "status": "Saved"}]',
));

test("delivery/decisionAtCommit/observed EARS 7.9.6, 7.9.7, 6.4.13, 7.3.16", check(
    '{"id": "decisionAtCommit/observed", "input": {"credit": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "later": [], "member": true, "roleIndex": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": true}, "operation": "decisionAtCommit"}',
    '[{"credit": 1, "drafts": 0, "intact": true, "offered": 0, "pending": 0, "shared": 1, "status": "Completed"}]',
));

test("delivery/decisionAtCommit/initial-observed EARS 7.9.6, 7.9.7, 7.3.16", check(
    '{"id": "decisionAtCommit/initial-observed", "input": {"credit": 1, "history": [], "later": [], "member": true, "roleIndex": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}], "witnessed": true}, "operation": "decisionAtCommit"}',
    '[{"credit": 1, "drafts": 0, "intact": true, "offered": 0, "pending": 0, "shared": 1, "status": "Completed"}]',
));
