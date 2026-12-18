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

test("retention/retention/keep-current-PDH EARS 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-PDH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-current-PHD EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-PHD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-current-DPH EARS 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-DPH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-current-DHP EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-DHP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/keep-current-HPD EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-HPD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-current-HDP EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-current-HDP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-PDH EARS 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-PDH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-PHD EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-PHD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-DPH EARS 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-DPH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-DHP EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-DHP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-HPD EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-HPD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/keep-historical-HDP EARS 7.9.2, 7.9.3, 7.9.4, 7.9.8, 7.9.17", check(
    '{"id": "retention/keep-historical-HDP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": false, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 1, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-PDH EARS 7.5.8, 7.5.10, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-PDH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-PHD EARS 7.5.8, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-PHD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-DPH EARS 7.5.8, 7.5.10, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-DPH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-DHP EARS 7.5.8, 7.5.10, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-DHP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-HPD EARS 7.5.8, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-HPD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-current-HDP EARS 7.5.8, 7.5.10, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-current-HDP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-PDH EARS 7.5.8, 7.5.10, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-PDH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-PHD EARS 7.5.8, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-PHD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-DPH EARS 7.5.8, 7.5.10, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-DPH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-DHP EARS 7.5.8, 7.5.10, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-DHP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-HPD EARS 7.5.8, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-HPD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/previous-historical-HDP EARS 7.5.8, 7.5.10, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/previous-historical-HDP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": false, "members": ["worker-a"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": "08:00"}, "operation": "retention"}',
    '[{"active": true, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": true, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-PDH EARS 7.5.10, 7.5.14, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-PDH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-PHD EARS 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-PHD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-DPH EARS 7.5.10, 7.5.14, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-DPH", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-DHP EARS 7.5.10, 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-DHP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-HPD EARS 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-HPD", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-current-HDP EARS 7.5.10, 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-current-HDP", "input": {"closeAt": "07:30", "credit": 1, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "08:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": false, "createdAt": "2026-11-18T08:06:00.000Z", "createdBy": "peer", "delta": 1, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-PDH EARS 7.5.10, 7.5.14, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-PDH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [[], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-PHD EARS 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-PHD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [[], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-DPH EARS 7.5.10, 7.5.14, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-DPH", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["holdings:peer"], ["holdings:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-DHP EARS 7.5.10, 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-DHP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["holdings:peer"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-HPD EARS 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-HPD", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": [], "paths": true, "placements": []}, {"contributions": ["peer"], "paths": false, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": true, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["datum:peer"]], "uploads": [true]}]',
));

test("retention/retention/terminal-historical-HDP EARS 7.5.10, 7.5.14, 7.9.2, 7.9.4, 7.9.8, 7.9.16, 7.9.17", check(
    '{"id": "retention/terminal-historical-HDP", "input": {"closeAt": "07:30", "credit": null, "draft": [8, 9], "frames": [{"contributions": [], "paths": false, "placements": ["left", "right"]}, {"contributions": ["peer"], "paths": false, "placements": []}, {"contributions": [], "paths": true, "placements": []}], "join": true, "members": ["peer"], "newOpening": "08:01", "oldAt": "07:00", "peerAt": "07:06", "peerOpening": "07:01", "photo": false, "remove": true, "reopen": null}, "operation": "retention"}',
    '[{"active": false, "archived": 0, "copies": [{"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "left", "witness": "peer@example.invalid"}, {"closed": true, "createdAt": "2026-11-18T07:06:00.000Z", "createdBy": "peer", "delta": null, "note": "Panel edge", "photos": ["panel"], "readOnly": true, "sameIdentity": true, "site": "right", "witness": "peer@example.invalid"}], "isolated": true, "joining": false, "original": true, "outstanding": [], "retained": false, "separate": true, "stable": true, "trace": [["datum:peer", "node:left", "node:right"], ["node:left", "node:right"]], "uploads": [true]}]',
));

test("retention/receiveClosure/matching/saved EARS 7.9.11, 6.9.13", check(
    '{"id": "receiveClosure/matching/saved", "input": {"again": false, "current": true, "matching": true, "reopen": false, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": false, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/matching/pending EARS 7.9.11, 6.9.13", check(
    '{"id": "receiveClosure/matching/pending", "input": {"again": false, "current": true, "matching": true, "reopen": false, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": false, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/repeat/saved EARS 7.9.11, 6.9.13", check(
    '{"id": "receiveClosure/repeat/saved", "input": {"again": true, "current": true, "matching": true, "reopen": false, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": false, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/repeat/pending EARS 7.9.11, 6.9.13", check(
    '{"id": "receiveClosure/repeat/pending", "input": {"again": true, "current": true, "matching": true, "reopen": false, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": false, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/old/saved EARS 7.9.10", check(
    '{"id": "receiveClosure/old/saved", "input": {"again": false, "current": false, "matching": true, "reopen": false, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": true, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/old/pending EARS 7.9.10", check(
    '{"id": "receiveClosure/old/pending", "input": {"again": false, "current": false, "matching": true, "reopen": false, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": false, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/wrong-pin/saved EARS 7.9.9", check(
    '{"id": "receiveClosure/wrong-pin/saved", "input": {"again": false, "current": true, "matching": false, "reopen": false, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": true, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/wrong-pin/pending EARS 7.9.9", check(
    '{"id": "receiveClosure/wrong-pin/pending", "input": {"again": false, "current": true, "matching": false, "reopen": false, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": false, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/both-wrong/saved EARS 7.9.9, 7.9.10", check(
    '{"id": "receiveClosure/both-wrong/saved", "input": {"again": false, "current": false, "matching": false, "reopen": false, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": true, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/both-wrong/pending EARS 7.9.9, 7.9.10", check(
    '{"id": "receiveClosure/both-wrong/pending", "input": {"again": false, "current": false, "matching": false, "reopen": false, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": [], "closed": 0, "editable": false, "live": ["Inspected edge", "Local edge"], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/new-visit/saved EARS 7.9.11, 6.9.13, 6.9.14", check(
    '{"id": "receiveClosure/new-visit/saved", "input": {"again": false, "current": true, "matching": true, "reopen": true, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/new-visit/pending EARS 7.9.11, 6.9.13, 6.9.14", check(
    '{"id": "receiveClosure/new-visit/pending", "input": {"again": false, "current": true, "matching": true, "reopen": true, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/late-duplicate/saved EARS 7.9.10, 7.9.11, 6.9.13, 6.9.14", check(
    '{"id": "receiveClosure/late-duplicate/saved", "input": {"again": true, "current": true, "matching": true, "reopen": true, "submit": false}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/receiveClosure/late-duplicate/pending EARS 7.9.10, 7.9.11, 6.9.13, 6.9.14", check(
    '{"id": "receiveClosure/late-duplicate/pending", "input": {"again": true, "current": true, "matching": true, "reopen": true, "submit": true}, "operation": "receiveClosure"}',
    '[{"active": true, "archived": ["Inspected edge"], "closed": 1, "editable": false, "live": [], "readOnly": true, "same": true}]',
));

test("retention/stageFacts/empty EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/empty", "input": [], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": []}]',
));

test("retention/stageFacts/both-endpoints EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/both-endpoints", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": ["branch", "finding"], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "branch", "kind": "node"}, {"id": "finding", "kind": "node"}]}]',
));

test("retention/stageFacts/parent-only EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/parent-only", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": ["branch"], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "branch", "kind": "node"}]}]',
));

test("retention/stageFacts/child-only EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/child-only", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": ["finding"], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "finding", "kind": "node"}]}]',
));

test("retention/stageFacts/missing-placement EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/missing-placement", "input": [{"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": ["peer"], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "peer", "kind": "holdings"}]}]',
));

test("retention/stageFacts/missing-contribution EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/missing-contribution", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": ["peer"], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["branch", "class", "finding", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "finding", "parent": "branch"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "branch", "parent": "vehicle-a"}], "replay": [{"id": "peer", "kind": "datum"}]}]',
));

test("retention/stageFacts/single-request-for-two-references EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/single-request-for-two-references", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": ["peer"], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": ["branch", "finding"], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "peer", "kind": "datum"}, {"id": "branch", "kind": "node"}, {"id": "finding", "kind": "node"}]}]',
));

test("retention/stageFacts/staged-not-connected EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/staged-not-connected", "input": [{"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": []}]',
));

test("retention/stageFacts/unresolved-parent EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/unresolved-parent", "input": [{"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}], "holdingsDue": [], "nodes": ["class", "unit", "vehicle-a"], "nodesDue": ["branch"], "relations": [{"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}], "replay": [{"id": "branch", "kind": "node"}]}]',
));

test("retention/stageFacts/connected EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/connected", "input": [{"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["detached"], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}, {"datum": "peer", "node": "finding"}], "holdingsDue": [], "nodes": ["branch", "class", "finding", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "finding", "parent": "branch"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "branch", "parent": "vehicle-a"}], "replay": []}]',
));

test("retention/stageFacts/opposite-order EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/opposite-order", "input": [{"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": ["detached"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}, {"datum": "peer", "node": "finding"}], "holdingsDue": [], "nodes": ["branch", "class", "finding", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "finding", "parent": "branch"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "branch", "parent": "vehicle-a"}], "replay": []}]',
));

test("retention/stageFacts/repeated EARS 7.11.1, 7.11.2, 7.11.3, 7.11.4, 7.11.5, 7.11.6, 7.11.7", check(
    '{"id": "stageFacts/repeated", "input": [{"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["detached"], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}, {"datums": [], "holdings": [{"datum": "peer", "node": "finding"}], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "finding", "parent": "branch"}]}, {"datums": ["peer"], "holdings": [], "nodes": [], "relations": []}, {"datums": [], "holdings": [], "nodes": ["finding"], "relations": []}, {"datums": [], "holdings": [], "nodes": ["detached"], "relations": []}, {"datums": [], "holdings": [], "nodes": [], "relations": [{"child": "branch", "parent": "vehicle-a"}]}, {"datums": [], "holdings": [], "nodes": ["branch"], "relations": []}], "operation": "stageFacts"}',
    '[{"dataDue": [], "holdings": [{"datum": "opening", "node": "class"}, {"datum": "peer", "node": "finding"}], "holdingsDue": [], "nodes": ["branch", "class", "finding", "unit", "vehicle-a"], "nodesDue": [], "relations": [{"child": "finding", "parent": "branch"}, {"child": "unit", "parent": "class"}, {"child": "vehicle-a", "parent": "unit"}, {"child": "branch", "parent": "vehicle-a"}], "replay": []}]',
));

test("retention/retainedCredit/neutral EARS 7.11.8", check(
    '{"id": "retainedCredit/neutral", "input": {"first": 0, "next": [], "other": null}, "operation": "retainedCredit"}',
    '[{"closed": [], "gaps": [], "live": [0]}]',
));

test("retention/retainedCredit/cancelled EARS 7.11.8", check(
    '{"id": "retainedCredit/cancelled", "input": {"first": 1, "next": [], "other": -1}, "operation": "retainedCredit"}',
    '[{"closed": [], "gaps": [], "live": [1, -1]}]',
));

test("retention/retainedCredit/overridden EARS 7.11.8", check(
    '{"id": "retainedCredit/overridden", "input": {"first": 1, "next": [0], "other": null}, "operation": "retainedCredit"}',
    '[{"closed": [], "gaps": [], "live": [0]}]',
));

test("retention/retainedCredit/closed-late-zero EARS 7.11.9", check(
    '{"id": "retainedCredit/closed-late-zero", "input": {"first": null, "next": [0], "other": null}, "operation": "retainedCredit"}',
    '[{"closed": ["first"], "gaps": [], "live": []}]',
));

test("retention/retainedCredit/closed-late-advance EARS 7.11.9", check(
    '{"id": "retainedCredit/closed-late-advance", "input": {"first": null, "next": [1, -1, 1], "other": 0}, "operation": "retainedCredit"}',
    '[{"closed": ["first"], "gaps": [], "live": [0]}]',
));
