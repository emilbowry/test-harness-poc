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

test("writes/writeContribution/save-private EARS 7.3.5", check(
    '{"id": "writeContribution/save-private", "input": {"command": "save", "drafts": 0, "history": [], "member": true, "neutral": false, "revise": false, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 0, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": null, "photos": [[65]], "prior": -1, "readOnly": false, "saved": true, "text": "Scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Saved", "matchesEditor": true, "placements": 1, "uploadDeltas": []}]',
));

test("writes/writeContribution/save-before-join EARS 7.3.5", check(
    '{"id": "writeContribution/save-before-join", "input": {"command": "save", "drafts": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": false, "neutral": false, "revise": false, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 0, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": null, "photos": [[65]], "prior": -1, "readOnly": false, "saved": true, "text": "Scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Saved", "matchesEditor": true, "placements": 2, "uploadDeltas": []}]',
));

test("writes/writeContribution/edit-private EARS 7.3.5, 7.3.7", check(
    '{"id": "writeContribution/edit-private", "input": {"command": "edit", "drafts": 1, "history": [], "member": true, "neutral": false, "revise": true, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 0, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": null, "photos": [[67]], "prior": -1, "readOnly": false, "saved": true, "text": "Revised scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Saved", "matchesEditor": true, "placements": 1, "uploadDeltas": []}]',
));

test("writes/writeContribution/edit-linked EARS 7.3.5, 7.3.7", check(
    '{"id": "writeContribution/edit-linked", "input": {"command": "edit", "drafts": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": true, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 0, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": null, "photos": [[67]], "prior": -1, "readOnly": false, "saved": true, "text": "Revised scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Saved", "matchesEditor": true, "placements": 2, "uploadDeltas": []}]',
));

test("writes/writeContribution/complete-new EARS 6.4.1, 6.4.3, 6.4.4, 6.4.6, 6.4.12, 7.3.8, 7.3.9, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/complete-new", "input": {"command": "complete", "drafts": 1, "history": [], "member": true, "neutral": false, "revise": false, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 1, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/complete-two EARS 6.4.1, 6.4.3, 6.4.4, 6.4.6, 6.4.12, 7.3.8, 7.3.9, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/complete-two", "input": {"command": "complete", "drafts": 2, "history": [], "member": true, "neutral": false, "revise": false, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 2, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}, {"createdAt": "2026-11-18T09:02:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[66]], "prior": 1, "readOnly": true, "saved": false, "text": "Scuff", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 1, "uploadDeltas": [1, 1]}]',
));

test("writes/writeContribution/complete-edited EARS 6.4.1, 6.4.3, 6.4.4, 6.4.6, 6.4.12, 7.3.8, 7.3.9, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/complete-edited", "input": {"command": "complete", "drafts": 1, "history": [], "member": true, "neutral": false, "revise": true, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[67]], "prior": 0, "readOnly": true, "saved": false, "text": "Revised scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 1, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/complete-existing-zero EARS 6.4.1, 6.4.3, 6.4.5, 6.4.6, 6.4.12, 7.3.8, 7.3.10, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/complete-existing-zero", "input": {"command": "complete", "drafts": 1, "history": [{"at": 1794988801000, "author": "peer", "delta": 0, "note": "Earlier work", "root": false}], "member": true, "neutral": true, "revise": false, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0]}]',
));

test("writes/writeContribution/repair-no-draft EARS 6.4.2, 6.4.3, 6.4.5, 6.4.11, 6.4.12, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/repair-no-draft", "input": {"command": "complete", "drafts": 0, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:04:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [], "prior": -1, "readOnly": true, "saved": false, "text": "", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0]}]',
));

test("writes/writeContribution/repair-draft EARS 6.4.1, 6.4.3, 6.4.5, 6.4.6, 6.4.12, 7.3.8, 7.3.10, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/repair-draft", "input": {"command": "complete", "drafts": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0]}]',
));

test("writes/writeContribution/repair-two EARS 6.4.1, 6.4.3, 6.4.5, 6.4.6, 6.4.12, 7.3.8, 7.3.10, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/repair-two", "input": {"command": "complete", "drafts": 2, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 2, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}, {"createdAt": "2026-11-18T09:02:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[66]], "prior": 1, "readOnly": true, "saved": false, "text": "Scuff", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0, 0]}]',
));

test("writes/writeContribution/repair-edited EARS 6.4.1, 6.4.3, 6.4.5, 6.4.6, 6.4.12, 7.3.8, 7.3.10, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/repair-edited", "input": {"command": "complete", "drafts": 1, "history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": true, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[67]], "prior": 0, "readOnly": true, "saved": false, "text": "Revised scratch", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0]}]',
));

test("writes/writeContribution/pass-no-draft EARS 6.4.2, 6.4.7, 6.4.11, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/pass-no-draft", "input": {"command": "pass", "drafts": 0, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:04:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [], "prior": -1, "readOnly": true, "saved": false, "text": "", "verdict": "pass", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/fail-no-draft EARS 6.4.2, 6.4.8, 6.4.11, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/fail-no-draft", "input": {"command": "fail", "drafts": 0, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:04:00.000Z", "createdBy": "worker-a", "delta": -1, "photos": [], "prior": -1, "readOnly": true, "saved": false, "text": "", "verdict": "fail", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [-1]}]',
));

test("writes/writeContribution/pass-draft EARS 6.4.1, 6.4.7, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/pass-draft", "input": {"command": "pass", "drafts": 1, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[65]], "prior": -1, "readOnly": true, "saved": false, "text": "Scratch", "verdict": "pass", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/fail-draft EARS 6.4.1, 6.4.8, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/fail-draft", "input": {"command": "fail", "drafts": 1, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": -1, "photos": [[65]], "prior": -1, "readOnly": true, "saved": false, "text": "Scratch", "verdict": "fail", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [-1]}]',
));

test("writes/writeContribution/pass-two EARS 6.4.1, 6.4.7, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/pass-two", "input": {"command": "pass", "drafts": 2, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 2, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[65]], "prior": -1, "readOnly": true, "saved": false, "text": "Scratch", "verdict": "pass", "witnessed": false}, {"createdAt": "2026-11-18T09:02:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[66]], "prior": -1, "readOnly": true, "saved": false, "text": "Scuff", "verdict": "pass", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [1, 1]}]',
));

test("writes/writeContribution/fail-two EARS 6.4.1, 6.4.8, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/fail-two", "input": {"command": "fail", "drafts": 2, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 2, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": -1, "photos": [[65]], "prior": -1, "readOnly": true, "saved": false, "text": "Scratch", "verdict": "fail", "witnessed": false}, {"createdAt": "2026-11-18T09:02:00.000Z", "createdBy": "worker-a", "delta": -1, "photos": [[66]], "prior": -1, "readOnly": true, "saved": false, "text": "Scuff", "verdict": "fail", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [-1, -1]}]',
));

test("writes/writeContribution/pass-edited EARS 6.4.1, 6.4.7, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/pass-edited", "input": {"command": "pass", "drafts": 1, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": true, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[67]], "prior": -1, "readOnly": true, "saved": false, "text": "Revised scratch", "verdict": "pass", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/fail-edited EARS 6.4.1, 6.4.8, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/fail-edited", "input": {"command": "fail", "drafts": 1, "history": [{"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": true, "role": 2, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:03:00.000Z", "createdBy": "worker-a", "delta": -1, "photos": [[67]], "prior": -1, "readOnly": true, "saved": false, "text": "Revised scratch", "verdict": "fail", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [-1]}]',
));

test("writes/writeContribution/fourth-role-propagates EARS 6.4.1, 6.4.7, 6.4.9, 6.4.10, 6.4.12, 7.3.11, 7.3.12", check(
    '{"id": "writeContribution/fourth-role-propagates", "input": {"command": "pass", "drafts": 1, "history": [{"at": 1794988799994, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799995, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 3, "stages": [{"commit": true, "key": "alpha", "propagate": true}, {"commit": true, "key": "beta", "propagate": false}, {"commit": true, "key": "gamma", "propagate": false}, {"commit": true, "key": "delta", "propagate": true}, {"commit": true, "key": "epsilon", "propagate": false}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 1, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 1, "photos": [[65]], "prior": -1, "readOnly": true, "saved": false, "text": "Scratch", "verdict": "pass", "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [1]}]',
));

test("writes/writeContribution/fifth-role-completes EARS 6.4.1, 6.4.3, 6.4.5, 6.4.6, 6.4.12, 7.3.8, 7.3.10, 7.3.11, 7.3.12, 7.3.15", check(
    '{"id": "writeContribution/fifth-role-completes", "input": {"command": "complete", "drafts": 2, "history": [{"at": 1794988799992, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799993, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799994, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799995, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799996, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799997, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "neutral": false, "revise": false, "role": 4, "stages": [{"commit": true, "key": "alpha", "propagate": true}, {"commit": true, "key": "beta", "propagate": false}, {"commit": true, "key": "gamma", "propagate": false}, {"commit": true, "key": "delta", "propagate": true}, {"commit": true, "key": "epsilon", "propagate": false}]}, "operation": "writeContribution"}',
    '[{"copiesAgree": true, "currentTimes": true, "deliveries": 2, "evidence": [{"createdAt": "2026-11-18T09:01:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[65]], "prior": 0, "readOnly": true, "saved": false, "text": "Scratch", "verdict": null, "witnessed": false}, {"createdAt": "2026-11-18T09:02:00.000Z", "createdBy": "worker-a", "delta": 0, "photos": [[66]], "prior": 1, "readOnly": true, "saved": false, "text": "Scuff", "verdict": null, "witnessed": false}], "independentUnchanged": true, "label": "Pending Sync", "matchesEditor": true, "placements": 2, "uploadDeltas": [0, 0]}]',
));

test("writes/availableWrites/no-witness EARS 7.3.1, 4.2.2", check(
    '{"id": "availableWrites/no-witness", "input": {"history": [], "member": false, "opening": false, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "availableWrites"}',
    '[{"complete": false, "fail": false, "pass": false, "save": false}]',
));

test("writes/availableWrites/earlier-role EARS 7.3.2, 4.2.2", check(
    '{"id": "availableWrites/earlier-role", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "opening": true, "role": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "availableWrites"}',
    '[{"complete": false, "fail": false, "pass": false, "save": false}]',
));

test("writes/availableWrites/awaiting-membership EARS 7.3.3, 4.2.3", check(
    '{"id": "availableWrites/awaiting-membership", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": false, "opening": true, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "availableWrites"}',
    '[{"complete": false, "fail": false, "pass": false, "save": true}]',
));

test("writes/availableWrites/member EARS 4.2.2", check(
    '{"id": "availableWrites/member", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "member": true, "opening": true, "role": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "availableWrites"}',
    '[{"complete": true, "fail": false, "pass": false, "save": true}]',
));

test("writes/localCommit/rollback-complete EARS 7.3.6, 7.3.14, 7.4.1, 7.4.3, 7.4.4", check(
    '{"id": "localCommit/rollback-complete", "input": {"complete": true, "photo": true, "rejectBatch": true, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}}]',
));

test("writes/localCommit/rollback-complete-text EARS 7.3.6, 7.3.14, 7.4.1, 7.4.3, 7.4.4", check(
    '{"id": "localCommit/rollback-complete-text", "input": {"complete": true, "photo": false, "rejectBatch": true, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/localCommit/text EARS 7.3.6, 7.3.14, 7.4.1, 7.4.2", check(
    '{"id": "localCommit/text", "input": {"complete": false, "photo": false, "rejectBatch": false, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": false, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/localCommit/photo EARS 7.3.6, 7.3.14, 7.4.1, 7.4.2", check(
    '{"id": "localCommit/photo", "input": {"complete": false, "photo": true, "rejectBatch": false, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": false, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}}]',
));

test("writes/localCommit/revise-text EARS 7.3.6, 7.3.14, 7.4.1, 7.4.2", check(
    '{"id": "localCommit/revise-text", "input": {"complete": false, "photo": false, "rejectBatch": false, "rejectImage": false, "revise": true}, "operation": "localCommit"}',
    '[{"failed": false, "immediate": {"createdAt": "2026-11-18T08:06:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Revised", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:06:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Revised", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/localCommit/revise-photo EARS 7.3.6, 7.3.14, 7.4.1, 7.4.2", check(
    '{"id": "localCommit/revise-photo", "input": {"complete": false, "photo": true, "rejectBatch": false, "rejectImage": false, "revise": true}, "operation": "localCommit"}',
    '[{"failed": false, "immediate": {"createdAt": "2026-11-18T08:06:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Revised", "pending": 0, "photos": 1, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:06:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Revised", "pending": 0, "photos": 1, "uploads": 0}}]',
));

test("writes/localCommit/complete EARS 6.4.14, 7.3.13, 7.4.1, 7.4.2, 7.4.5", check(
    '{"id": "localCommit/complete", "input": {"complete": true, "photo": true, "rejectBatch": false, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": false, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 0, "images": 1, "intact": true, "label": "Pending Sync", "note": "Corner abrasion 52", "pending": 1, "photos": 1, "uploads": 1}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 0, "images": 1, "intact": true, "label": "Pending Sync", "note": "Corner abrasion 52", "pending": 1, "photos": 1, "uploads": 1}}]',
));

test("writes/localCommit/edit-photo-refused EARS 7.3.6, 7.3.14, 7.4.1, 7.4.3, 7.4.4, 7.4.6", check(
    '{"id": "localCommit/edit-photo-refused", "input": {"complete": false, "photo": true, "rejectBatch": false, "rejectImage": true, "revise": true}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}}]',
));

test("writes/localCommit/recover EARS 7.3.6, 7.3.14, 7.4.1, 7.4.3, 7.4.4", check(
    '{"id": "localCommit/recover", "input": {"complete": false, "photo": true, "rejectBatch": true, "rejectImage": false, "revise": true}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 1, "uploads": 0}}]',
));

test("writes/localCommit/rollback-save EARS 7.4.1, 7.4.3, 7.4.4", check(
    '{"id": "localCommit/rollback-save", "input": {"complete": false, "photo": true, "rejectBatch": true, "rejectImage": false, "revise": false}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "", "departures": 0, "drafts": 0, "images": 0, "intact": true, "label": "", "note": "", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "", "departures": 0, "drafts": 0, "images": 0, "intact": true, "label": "", "note": "", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/localCommit/photo-refused EARS 7.4.1, 7.4.3, 7.4.4, 7.4.6", check(
    '{"id": "localCommit/photo-refused", "input": {"complete": false, "photo": true, "rejectBatch": false, "rejectImage": true, "revise": false}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "", "departures": 0, "drafts": 0, "images": 0, "intact": true, "label": "", "note": "", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "", "departures": 0, "drafts": 0, "images": 0, "intact": true, "label": "", "note": "", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/localCommit/recover-text EARS 7.3.6, 7.3.14, 7.4.1, 7.4.3, 7.4.4", check(
    '{"id": "localCommit/recover-text", "input": {"complete": false, "photo": false, "rejectBatch": true, "rejectImage": false, "revise": true}, "operation": "localCommit"}',
    '[{"failed": true, "immediate": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}, "isolated": true, "reopened": {"createdAt": "2026-11-18T08:05:00.000Z", "departures": 0, "drafts": 1, "images": 0, "intact": true, "label": "Saved", "note": "Corner abrasion 52", "pending": 0, "photos": 0, "uploads": 0}}]',
));

test("writes/visitTime/before EARS 7.3.15, 7.6.7", check(
    '{"id": "visitTime/before", "input": {"history": [], "inherited": false, "offset": -1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": false, "pending": true, "sent": 1, "values": 1}, {"after": false, "editable": true, "original": true, "pending": false, "sent": 0, "values": 1}]',
));

test("writes/visitTime/equal EARS 7.3.15, 7.6.7", check(
    '{"id": "visitTime/equal", "input": {"history": [], "inherited": false, "offset": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": false, "pending": true, "sent": 1, "values": 1}, {"after": false, "editable": true, "original": true, "pending": false, "sent": 0, "values": 1}]',
));

test("writes/visitTime/after EARS 7.3.15, 7.3.8", check(
    '{"id": "visitTime/after", "input": {"history": [], "inherited": false, "offset": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": true, "pending": true, "sent": 1, "values": 1}]',
));

test("writes/visitTime/inherited-before EARS 7.3.15, 7.6.7", check(
    '{"id": "visitTime/inherited-before", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "inherited": true, "offset": -1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": false, "pending": true, "sent": 1, "values": 1}, {"after": false, "editable": true, "original": true, "pending": false, "sent": 0, "values": 1}]',
));

test("writes/visitTime/inherited-equal EARS 7.3.15, 7.6.7", check(
    '{"id": "visitTime/inherited-equal", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "inherited": true, "offset": 0, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": false, "pending": true, "sent": 1, "values": 1}, {"after": false, "editable": true, "original": true, "pending": false, "sent": 0, "values": 1}]',
));

test("writes/visitTime/inherited-after EARS 7.3.15, 7.3.8", check(
    '{"id": "visitTime/inherited-after", "input": {"history": [{"at": 1794988799998, "author": "workflow", "delta": 1, "note": null, "root": true}, {"at": 1794988799999, "author": "peer", "delta": 1, "note": "Earlier work", "root": false}, {"at": 1794988800000, "author": "workflow", "delta": 0, "note": null, "root": true}], "inherited": true, "offset": 1, "stages": [{"commit": true, "key": "opening", "propagate": true}, {"commit": true, "key": "service", "propagate": false}, {"commit": true, "key": "checking", "propagate": true}]}, "operation": "visitTime"}',
    '[{"after": true, "editable": false, "original": true, "pending": true, "sent": 1, "values": 1}]',
));

test("writes/phaseAtInstant/millisecond-control EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/millisecond-control", "input": {"cutoff": "2026-11-18T08:00:00.000Z", "earlier": "2026-11-18T08:00:00.000Z", "finding": "2026-11-18T08:00:00.500Z", "later": "2026-11-18T08:00:00.500Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00.000Z"], "upTo": ["2026-11-18T08:00:00.000Z"]}, "sqlite": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00.000Z"], "upTo": ["2026-11-18T08:00:00.000Z"]}}]',
));

test("writes/phaseAtInstant/whole-before-half EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/whole-before-half", "input": {"cutoff": "2026-11-18T08:00:00Z", "earlier": "2026-11-18T08:00:00Z", "finding": "2026-11-18T08:00:00.500Z", "later": "2026-11-18T08:00:00.500Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00Z"]}, "sqlite": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00Z"]}}]',
));

test("writes/phaseAtInstant/half-includes-whole EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/half-includes-whole", "input": {"cutoff": "2026-11-18T08:00:00.500Z", "earlier": "2026-11-18T08:00:00Z", "finding": "2026-11-18T08:00:00Z", "later": "2026-11-18T08:00:00.500Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"]}, "sqlite": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"]}}]',
));

test("writes/phaseAtInstant/whole-equals-zero EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/whole-equals-zero", "input": {"cutoff": "2026-11-18T08:00:00.000Z", "earlier": "2026-11-18T08:00:00Z", "finding": "2026-11-18T08:00:00Z", "later": "2026-11-18T08:00:00.500Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00Z"]}, "sqlite": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500Z", "2026-11-18T08:00:00Z"], "upTo": ["2026-11-18T08:00:00Z"]}}]',
));

test("writes/phaseAtInstant/nanosecond-after-half EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/nanosecond-after-half", "input": {"cutoff": "2026-11-18T08:00:00.500000000Z", "earlier": "2026-11-18T08:00:00.500Z", "finding": "2026-11-18T08:00:00.500000001Z", "later": "2026-11-18T08:00:00.500000001Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500Z"], "upTo": ["2026-11-18T08:00:00.500Z"]}, "sqlite": {"findingDeltas": [], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500Z"], "upTo": ["2026-11-18T08:00:00.500Z"]}}]',
));

test("writes/phaseAtInstant/nanosecond-equality EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/nanosecond-equality", "input": {"cutoff": "2026-11-18T08:00:00.500000000Z", "earlier": "2026-11-18T08:00:00.500Z", "finding": "2026-11-18T08:00:00.500Z", "later": "2026-11-18T08:00:00.500000001Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500Z"], "upTo": ["2026-11-18T08:00:00.500Z"]}, "sqlite": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500Z"], "upTo": ["2026-11-18T08:00:00.500Z"]}}]',
));

test("writes/phaseAtInstant/nanosecond-control EARS 6.1.1, 6.1.12", check(
    '{"id": "phaseAtInstant/nanosecond-control", "input": {"cutoff": "2026-11-18T08:00:00.999999999Z", "earlier": "2026-11-18T08:00:00.500000000Z", "finding": "2026-11-18T08:00:00.500000001Z", "later": "2026-11-18T08:00:00.500000001Z"}, "operation": "phaseAtInstant"}',
    '[{"memory": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500000000Z"], "upTo": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500000000Z"]}, "sqlite": {"findingDeltas": [1], "roots": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500000000Z"], "upTo": ["2026-11-18T08:00:00.500000001Z", "2026-11-18T08:00:00.500000000Z"]}}]',
));
