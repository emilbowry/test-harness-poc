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

test("readiness/reviewVisit/empty/stage-0 EARS 6.5.1, 6.5.11, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/empty/stage-0", "input": {"highOnly": false, "lots": [], "openings": [0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 0}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 0, "total": 0, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/empty/stage-1 EARS 6.5.1, 6.5.11, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/empty/stage-1", "input": {"highOnly": false, "lots": [], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 0, "total": 0, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/empty/stage-2 EARS 6.5.1, 6.5.11, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/empty/stage-2", "input": {"highOnly": false, "lots": [], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 0, "total": 0, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-0/two-saved-one-filtered EARS 6.5.1, 6.5.11, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-0/two-saved-one-filtered", "input": {"highOnly": true, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [], "reply": "save", "severity": "low"}], "openings": [0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 0}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": ["Cover \\u00b7 Loose", "Light \\u00b7 Paint Chip"], "severities": ["High", "Low"], "shown": 1, "total": 2, "visible": true}, "first": {"button": false, "copies": [1, 1], "drafts": ["pending +1", "pending +1"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [1, 1], "drafts": ["pending +1", "pending +1"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [1, 1], "drafts": ["pending +1", "pending +1"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/unanswered EARS 6.5.1, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-1/unanswered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-1/saved EARS 6.5.1, 6.5.2, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/saved", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": ["Cover \\u00b7 Loose"], "severities": ["High"], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/two-saved-on-one-linked-path EARS 6.5.1, 6.5.2, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/selection/two-saved-on-one-linked-path", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save-twice", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": ["Cover \\u00b7 Loose", "Cover \\u00b7 Loose"], "severities": ["High", "High"], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [2, 2], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [2, 2], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [2, 2], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/pending-zero EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/pending-zero", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "complete", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/peer-response EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/peer-response", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "repair", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/one-placement-answers-group EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/selection/one-placement-answers-group", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "one-repair", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/split EARS 6.5.1, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-1/split", "input": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "repair", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "none", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 2, "total": 2, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-1/hidden-due EARS 6.5.1, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-1/hidden-due", "input": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "none", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": ["Cover \\u00b7 Loose"], "severities": ["High"], "shown": 1, "total": 2, "visible": true}, "first": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-1/peer-and-saved EARS 6.5.1, 6.5.2, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/peer-and-saved", "input": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "repair", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": ["Light \\u00b7 Paint Chip"], "severities": ["Low"], "shown": 1, "total": 2, "visible": true}, "first": {"button": false, "copies": [1], "drafts": ["pending 0"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [1], "drafts": ["pending 0"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [1], "drafts": ["pending 0"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/batch-across-filter EARS 6.5.1, 6.5.2, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/batch-across-filter", "input": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": ["Cover \\u00b7 Loose", "Light \\u00b7 Paint Chip"], "severities": ["High", "Low"], "shown": 1, "total": 2, "visible": true}, "first": {"button": false, "copies": [2, 1], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [2, 1], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [2, 1], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/previous-repair-before-fail EARS 6.9.9, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-1/previous-repair-before-fail", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "none", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": -1, "verdict": "fail"}], "reply": "none", "severity": "low"}], "openings": [1, 1, -1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 2, "total": 2, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-1/answered-again EARS 6.9.9, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/answered-again", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "none", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": -1, "verdict": "fail"}], "reply": "complete", "severity": "low"}], "openings": [1, 1, -1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 2, "total": 2, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-1/split-lot-unanswered EARS 6.9.9, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-1/split-lot-unanswered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [[{"delta": 1, "verdict": "pass"}], [{"delta": -1, "verdict": "fail"}]], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 1, -1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-1/split-lot-one-repair EARS 6.9.9, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-1/split-lot-one-repair", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [[{"delta": 1, "verdict": "pass"}], [{"delta": -1, "verdict": "fail"}]], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "one-repair", "severity": "high"}], "openings": [1, 1, -1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/linked-unanswered EARS 6.5.5, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/linked-unanswered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/linked-fail EARS 6.5.5, 6.5.9, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/linked-fail", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "fail", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/one-verdict-leaves-other-placement EARS 6.5.5, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/selection/one-verdict-leaves-other-placement", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "one-pass", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/split-lot-due-first-answered EARS 6.9.10, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/split-lot-due-first-answered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [[{"delta": -1, "verdict": "fail"}, {"delta": 1, "verdict": ""}], [{"delta": 1, "verdict": "pass"}]], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "one-pass", "severity": "high"}], "openings": [1, 1, -1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/split-lot-due-second-missed EARS 6.9.10, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/split-lot-due-second-missed", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [[{"delta": 1, "verdict": "pass"}], [{"delta": -1, "verdict": "fail"}, {"delta": 1, "verdict": ""}]], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "one-pass", "severity": "high"}], "openings": [1, 1, -1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/split-lot-due-second-answered EARS 6.9.10, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/split-lot-due-second-answered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [[{"delta": 1, "verdict": "pass"}], [{"delta": -1, "verdict": "fail"}, {"delta": 1, "verdict": ""}]], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "peer-pass", "severity": "high"}], "openings": [1, 1, -1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/pending-and-hidden-due EARS 6.5.5, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/pending-and-hidden-due", "input": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 2, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/pending-and-colleague EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/pending-and-colleague", "input": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "peer-fail", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 2, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/colleague-pass EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/colleague-pass", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "peer-pass", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/saved-on-reviewed-visit EARS 6.5.5, 6.5.4, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/saved-on-reviewed-visit", "input": {"highOnly": true, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [], "reply": "save", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": ["Light \\u00b7 Paint Chip"], "severities": ["Low"], "shown": 1, "total": 2, "visible": true}, "first": {"button": true, "copies": [1], "drafts": ["private"], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [1], "drafts": ["private"], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [1], "drafts": ["private"], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/private-on-due EARS 6.5.5, 6.5.4, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/private-on-due", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": ["Cover \\u00b7 Loose"], "severities": ["High"], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [2], "drafts": ["private"], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/selection/peer-without-verdict EARS 6.5.5, 6.5.7, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/selection/peer-without-verdict", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "plain", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/grants/plain-group EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/grants/plain-group", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "plain", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "plain-review", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/grants/plain-group-unanswered EARS 6.5.1, 6.5.3, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/grants/plain-group-unanswered", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "plain-review", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/grants/group-pending-zero EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/grants/group-pending-zero", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "complete", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "plain-review", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/grants/group-saved EARS 6.5.1, 6.5.2, 6.5.12, 6.6.2.1, 6.6.2.2, 6.6.8, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/grants/group-saved", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "plain-review", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": true, "ready": true, "saved": ["Cover \\u00b7 Loose"], "severities": ["High"], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [2], "drafts": ["pending 0"], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/plain-one-placement EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/selection/plain-one-placement", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "one-repair", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "plain-review", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/renamed-propagating-plain EARS 6.5.5, 6.5.7, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/selection/renamed-propagating-plain", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "plain", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"audit": {"commit": true, "propagate": true}, "build": {"commit": true, "propagate": true}, "mend": {"commit": true, "propagate": false}}, "configuration_id": "renamed", "roles": ["build", "mend", "audit"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/grants/renamed-plain EARS 6.5.1, 6.5.2, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/grants/renamed-plain", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "plain", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"audit": {"commit": true, "propagate": false}, "build": {"commit": true, "propagate": true}, "mend": {"commit": true, "propagate": false}}, "configuration_id": "renamed-plain", "roles": ["build", "mend", "audit"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": false, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/grants/renamed-propagating-verdict EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/grants/renamed-propagating-verdict", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "peer-pass", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"audit": {"commit": true, "propagate": true}, "build": {"commit": true, "propagate": true}, "mend": {"commit": true, "propagate": false}}, "configuration_id": "renamed", "roles": ["build", "mend", "audit"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/selection/vehicle-due EARS 6.5.5, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/selection/vehicle-due", "input": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "", "dispatch": true, "extra": [], "name": "Vehicle", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/selection/vehicle-needs-verdict EARS 6.5.5, 6.5.7, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/selection/vehicle-needs-verdict", "input": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "", "dispatch": true, "extra": [], "name": "Vehicle", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "plain", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/selection/vehicle-failed EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/selection/vehicle-failed", "input": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "high"}, {"copies": 1, "defect": "", "dispatch": true, "extra": [], "name": "Vehicle", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "peer-fail", "severity": "low"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/stage-2/prior-verdict-expired EARS 6.9.10, 6.5.6, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/stage-2/prior-verdict-expired", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "none", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": -1, "verdict": "fail"}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "low"}], "openings": [1, 1, -1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 2, "total": 2, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/stage-2/new-verdict EARS 6.9.10, 6.5.9, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/stage-2/new-verdict", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "none", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": -1, "verdict": "fail"}, {"delta": 1, "verdict": ""}], "reply": "pass", "severity": "low"}], "openings": [1, 1, -1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": true, "ready": true, "saved": [], "severities": [], "shown": 2, "total": 2, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/capability/stage-1-propagating-plain EARS 6.5.5, 6.5.7, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/capability/stage-1-propagating-plain", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "plain", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"closing": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "review": {"commit": true, "propagate": true}}, "configuration_id": "prop-at-one", "roles": ["opening", "review", "closing"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/capability/stage-1-propagating-pass EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/capability/stage-1-propagating-pass", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "peer-pass", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"closing": {"commit": true, "propagate": false}, "opening": {"commit": true, "propagate": true}, "review": {"commit": true, "propagate": true}}, "configuration_id": "prop-at-one", "roles": ["opening", "review", "closing"]}, "role": 1}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/reviewVisit/capability/stage-3-propagating-plain EARS 6.5.5, 6.5.7, 6.5.12, 6.6.2.1, 6.6.2.2", check(
    '{"id": "reviewVisit/capability/stage-3-propagating-plain", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "plain", "severity": "high"}], "openings": [1, 1, 1, 0], "pin": {"capabilities": {"audit": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}, "triage": {"commit": true, "propagate": false}}, "configuration_id": "four-stage", "roles": ["opening", "service", "triage", "audit"]}, "role": 3}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": false, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "reopened": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}, "repeated": {"button": true, "copies": [], "drafts": [], "preserved": true, "signed": false}}]',
));

test("readiness/reviewVisit/capability/stage-3-propagating-pass EARS 6.5.5, 6.5.8, 6.5.12, 6.6.1, 6.6.2.1, 6.6.2.2, 6.6.11, 6.6.12, 6.6.13", check(
    '{"id": "reviewVisit/capability/stage-3-propagating-pass", "input": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}, {"delta": 1, "verdict": "pass"}], "reply": "peer-pass", "severity": "high"}], "openings": [1, 1, 1, 0], "pin": {"capabilities": {"audit": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}, "triage": {"commit": true, "propagate": false}}, "configuration_id": "four-stage", "roles": ["opening", "service", "triage", "audit"]}, "role": 3}, "operation": "reviewVisit"}',
    '[{"before": {"individual": true, "initialReady": false, "ready": true, "saved": [], "severities": [], "shown": 1, "total": 1, "visible": true}, "first": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "reopened": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}, "repeated": {"button": false, "copies": [], "drafts": [], "preserved": true, "signed": true}}]',
));

test("readiness/membershipChange/departure-before-confirmation EARS 6.6.6, 6.7.5", check(
    '{"id": "membershipChange/departure-before-confirmation", "input": {"events": ["departure", "sign-off"], "visit": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "membershipChange"}',
    '[{"canComplete": false, "private": true, "ready": true, "requestMembership": true, "signedHere": false}]',
));

test("readiness/membershipChange/departure-after-sign-off EARS 6.6.10, 6.7.5", check(
    '{"id": "membershipChange/departure-after-sign-off", "input": {"events": ["sign-off", "departure"], "visit": {"highOnly": false, "lots": [], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "membershipChange"}',
    '[{"canComplete": false, "private": false, "ready": true, "requestMembership": false, "signedHere": true}]',
));

test("readiness/commitGroup/linked-hidden/abort EARS 6.6.9", check(
    '{"id": "commitGroup/linked-hidden/abort", "input": {"reject": true, "visit": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "commitGroup"}',
    '[{"button": true, "copies": [2, 1], "drafts": ["private", "private"], "preserved": true, "signed": false}]',
));

test("readiness/commitGroup/linked-hidden/commit EARS 6.6.8", check(
    '{"id": "commitGroup/linked-hidden/commit", "input": {"reject": false, "visit": {"highOnly": true, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [{"delta": 1, "verdict": ""}], "reply": "save", "severity": "low"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "commitGroup"}',
    '[{"button": false, "copies": [2, 1], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}]',
));

test("readiness/commitGroup/separate/abort EARS 6.6.9", check(
    '{"id": "commitGroup/separate/abort", "input": {"reject": true, "visit": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [], "reply": "save", "severity": "low"}], "openings": [0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 0}}, "operation": "commitGroup"}',
    '[{"button": true, "copies": [1, 1], "drafts": ["private", "private"], "preserved": true, "signed": false}]',
));

test("readiness/commitGroup/separate/commit EARS 6.6.8", check(
    '{"id": "commitGroup/separate/commit", "input": {"reject": false, "visit": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [], "reply": "save", "severity": "high"}, {"copies": 1, "defect": "Paint Chip", "dispatch": false, "extra": [], "name": "Light", "prior": [], "reply": "save", "severity": "low"}], "openings": [0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 0}}, "operation": "commitGroup"}',
    '[{"button": false, "copies": [1, 1], "drafts": ["pending +1", "pending +1"], "preserved": true, "signed": true}]',
));

test("readiness/commitGroup/same-title/abort EARS 6.6.9", check(
    '{"id": "commitGroup/same-title/abort", "input": {"reject": true, "visit": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save-twice", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "commitGroup"}',
    '[{"button": true, "copies": [2, 2], "drafts": ["private", "private"], "preserved": true, "signed": false}]',
));

test("readiness/commitGroup/same-title/commit EARS 6.6.8", check(
    '{"id": "commitGroup/same-title/commit", "input": {"reject": false, "visit": {"highOnly": false, "lots": [{"copies": 2, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}], "reply": "save-twice", "severity": "high"}], "openings": [1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 1}}, "operation": "commitGroup"}',
    '[{"button": false, "copies": [2, 2], "drafts": ["pending 0", "pending 0"], "preserved": true, "signed": true}]',
));

test("readiness/successorEvidence/two-authors EARS 5.7.4, 6.9.8, 6.9.16", check(
    '{"id": "successorEvidence/two-authors", "input": {"contributions": [{"author": "reporter", "createdAt": "2026-11-18T08:02:00.000Z", "note": "Original", "photos": [[7, 15]]}, {"author": "responder", "createdAt": "2026-11-18T08:12:00.000Z", "note": "Secured", "photos": [[12, 8]]}], "visit": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}}, "operation": "successorEvidence"}',
    '[{"notes": [{"author": "responder@example.invalid", "note": "Secured"}, {"author": "reporter@example.invalid", "note": "Original"}], "photos": [{"author": "responder@example.invalid", "bytes": [12, 8]}, {"author": "reporter@example.invalid", "bytes": [7, 15]}], "times": ["2026-11-18T08:12:00.000Z", "2026-11-18T08:02:00.000Z"]}]',
));

test("readiness/successorEvidence/repeated-caption EARS 5.7.4, 6.9.8, 6.9.16", check(
    '{"id": "successorEvidence/repeated-caption", "input": {"contributions": [{"author": "first", "createdAt": "2026-11-18T08:02:00.000Z", "note": "Observation", "photos": [[0, 23]]}, {"author": "second", "createdAt": "2026-11-18T08:12:00.000Z", "note": "Observation", "photos": [[8, 0]]}], "visit": {"highOnly": false, "lots": [{"copies": 1, "defect": "Loose", "dispatch": false, "extra": [], "name": "Cover", "prior": [{"delta": 1, "verdict": ""}, {"delta": 1, "verdict": ""}], "reply": "none", "severity": "high"}], "openings": [1, 1, 0], "pin": {"capabilities": {"checking": {"commit": true, "propagate": true}, "opening": {"commit": true, "propagate": true}, "service": {"commit": true, "propagate": false}}, "configuration_id": "policy-standard", "roles": ["opening", "service", "checking"]}, "role": 2}}, "operation": "successorEvidence"}',
    '[{"notes": [{"author": "second@example.invalid", "note": "Observation"}, {"author": "first@example.invalid", "note": "Observation"}], "photos": [{"author": "second@example.invalid", "bytes": [8, 0]}, {"author": "first@example.invalid", "bytes": [0, 23]}], "times": ["2026-11-18T08:12:00.000Z", "2026-11-18T08:02:00.000Z"]}]',
));
