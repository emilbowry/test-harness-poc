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

test("policy/configuredRole/empty/-1 EARS 6.1.3.3", check(
    '{"id": "configuredRole/empty/-1", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": -1}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/empty/0 EARS 6.1.3.2", check(
    '{"id": "configuredRole/empty/0", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": 0}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/empty/1 EARS 6.1.3.3", check(
    '{"id": "configuredRole/empty/1", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": 1}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/blank/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/blank/0", "input": {"configuration": {"capabilities": {"": {"commit": true, "propagate": false}}, "configuration_id": "blank", "roles": [""]}, "position": 0}, "operation": "configuredRole"}',
    '[""]',
));

test("policy/configuredRole/singleton/-9007199254740991 EARS 6.1.3.3", check(
    '{"id": "configuredRole/singleton/-9007199254740991", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": -9007199254740991}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/singleton/-1 EARS 6.1.3.3", check(
    '{"id": "configuredRole/singleton/-1", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": -1}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/singleton/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/singleton/0", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 0}, "operation": "configuredRole"}',
    '["Closed"]',
));

test("policy/configuredRole/singleton/1 EARS 6.1.3.2", check(
    '{"id": "configuredRole/singleton/1", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 1}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/singleton/2 EARS 6.1.3.3", check(
    '{"id": "configuredRole/singleton/2", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 2}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/singleton/9007199254740991 EARS 6.1.3.3", check(
    '{"id": "configuredRole/singleton/9007199254740991", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 9007199254740991}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/four/-1 EARS 6.1.3.3", check(
    '{"id": "configuredRole/four/-1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": -1}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/four/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/four/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 0}, "operation": "configuredRole"}',
    '["amber"]',
));

test("policy/configuredRole/four/1 EARS 6.1.3.1", check(
    '{"id": "configuredRole/four/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 1}, "operation": "configuredRole"}',
    '["Service"]',
));

test("policy/configuredRole/four/2 EARS 6.1.3.1", check(
    '{"id": "configuredRole/four/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 2}, "operation": "configuredRole"}',
    '["blue"]',
));

test("policy/configuredRole/four/3 EARS 6.1.3.1", check(
    '{"id": "configuredRole/four/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 3}, "operation": "configuredRole"}',
    '["green"]',
));

test("policy/configuredRole/four/4 EARS 6.1.3.2", check(
    '{"id": "configuredRole/four/4", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 4}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/four/5 EARS 6.1.3.3", check(
    '{"id": "configuredRole/four/5", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 5}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/relabelled/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/relabelled/0", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 0}, "operation": "configuredRole"}',
    '["four"]',
));

test("policy/configuredRole/relabelled/1 EARS 6.1.3.1", check(
    '{"id": "configuredRole/relabelled/1", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 1}, "operation": "configuredRole"}',
    '["  check case  "]',
));

test("policy/configuredRole/relabelled/2 EARS 6.1.3.1", check(
    '{"id": "configuredRole/relabelled/2", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 2}, "operation": "configuredRole"}',
    '["Unknown phase"]',
));

test("policy/configuredRole/relabelled/3 EARS 6.1.3.1", check(
    '{"id": "configuredRole/relabelled/3", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 3}, "operation": "configuredRole"}',
    '["Service"]',
));

test("policy/configuredRole/relabelled/4 EARS 6.1.3.2", check(
    '{"id": "configuredRole/relabelled/4", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 4}, "operation": "configuredRole"}',
    '[{"$": "undefined"}]',
));

test("policy/configuredRole/reassigned/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reassigned/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 0}, "operation": "configuredRole"}',
    '["amber"]',
));

test("policy/configuredRole/reassigned/1 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reassigned/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 1}, "operation": "configuredRole"}',
    '["Service"]',
));

test("policy/configuredRole/reassigned/2 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reassigned/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 2}, "operation": "configuredRole"}',
    '["blue"]',
));

test("policy/configuredRole/reassigned/3 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reassigned/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 3}, "operation": "configuredRole"}',
    '["green"]',
));

test("policy/configuredRole/reordered/0 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reordered/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 0}, "operation": "configuredRole"}',
    '["blue"]',
));

test("policy/configuredRole/reordered/1 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reordered/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 1}, "operation": "configuredRole"}',
    '["green"]',
));

test("policy/configuredRole/reordered/2 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reordered/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 2}, "operation": "configuredRole"}',
    '["amber"]',
));

test("policy/configuredRole/reordered/3 EARS 6.1.3.1", check(
    '{"id": "configuredRole/reordered/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 3}, "operation": "configuredRole"}',
    '["Service"]',
));

test("policy/phasePresentation/empty/-1 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/empty/-1", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": -1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/empty/0 EARS 6.2.5.2, 6.2.5.6", check(
    '{"id": "phasePresentation/empty/0", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Closed"}]',
));

test("policy/phasePresentation/empty/1 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/empty/1", "input": {"configuration": {"capabilities": {}, "configuration_id": "empty", "roles": []}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/blank/0 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/blank/0", "input": {"configuration": {"capabilities": {"": {"commit": true, "propagate": false}}, "configuration_id": "blank", "roles": [""]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": ""}]',
));

test("policy/phasePresentation/singleton/-9007199254740991 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/singleton/-9007199254740991", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": -9007199254740991}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/singleton/-1 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/singleton/-1", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": -1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/singleton/0 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/singleton/0", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": "Closed"}]',
));

test("policy/phasePresentation/singleton/1 EARS 6.2.5.2, 6.2.5.6", check(
    '{"id": "phasePresentation/singleton/1", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Closed"}]',
));

test("policy/phasePresentation/singleton/2 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/singleton/2", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 2}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/singleton/9007199254740991 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/singleton/9007199254740991", "input": {"configuration": {"capabilities": {"Closed": {"commit": true, "propagate": false}}, "configuration_id": "singleton", "roles": ["Closed"]}, "position": 9007199254740991}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/four/-1 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/four/-1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": -1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/four/0 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/four/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "amber"}]',
));

test("policy/phasePresentation/four/1 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/four/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": "Service"}]',
));

test("policy/phasePresentation/four/2 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/four/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 2}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "blue"}]',
));

test("policy/phasePresentation/four/3 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/four/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 3}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "green"}]',
));

test("policy/phasePresentation/four/4 EARS 6.2.5.2, 6.2.5.6", check(
    '{"id": "phasePresentation/four/4", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 4}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Closed"}]',
));

test("policy/phasePresentation/four/5 EARS 6.2.5.3, 6.2.5.6", check(
    '{"id": "phasePresentation/four/5", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "four", "roles": ["amber", "Service", "blue", "green"]}, "position": 5}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/relabelled/0 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/relabelled/0", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "four"}]',
));

test("policy/phasePresentation/relabelled/1 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/relabelled/1", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": "  check case  "}]',
));

test("policy/phasePresentation/relabelled/2 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/relabelled/2", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 2}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Unknown phase"}]',
));

test("policy/phasePresentation/relabelled/3 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/relabelled/3", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 3}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Service"}]',
));

test("policy/phasePresentation/relabelled/4 EARS 6.2.5.2, 6.2.5.6", check(
    '{"id": "phasePresentation/relabelled/4", "input": {"configuration": {"capabilities": {"  check case  ": {"commit": true, "propagate": false}, "Service": {"commit": true, "propagate": true}, "Unknown phase": {"commit": false, "propagate": true}, "four": {"commit": false, "propagate": false}}, "configuration_id": "relabelled", "roles": ["four", "  check case  ", "Unknown phase", "Service"]}, "position": 4}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Closed"}]',
));

test("policy/phasePresentation/reassigned/0 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/reassigned/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": "amber"}]',
));

test("policy/phasePresentation/reassigned/1 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reassigned/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "Service"}]',
));

test("policy/phasePresentation/reassigned/2 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reassigned/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 2}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "blue"}]',
));

test("policy/phasePresentation/reassigned/3 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reassigned/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": true}, "amber": {"commit": true, "propagate": false}, "blue": {"commit": false, "propagate": false}, "green": {"commit": false, "propagate": true}}, "configuration_id": "reassigned", "roles": ["amber", "Service", "blue", "green"]}, "position": 3}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "green"}]',
));

test("policy/phasePresentation/reordered/0 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reordered/0", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 0}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "blue"}]',
));

test("policy/phasePresentation/reordered/1 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reordered/1", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 1}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "green"}]',
));

test("policy/phasePresentation/reordered/2 EARS 6.2.5.1, 6.2.5.5", check(
    '{"id": "phasePresentation/reordered/2", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 2}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": false, "text": "amber"}]',
));

test("policy/phasePresentation/reordered/3 EARS 6.2.5.1, 6.2.5.4", check(
    '{"id": "phasePresentation/reordered/3", "input": {"configuration": {"capabilities": {"Service": {"commit": true, "propagate": false}, "amber": {"commit": false, "propagate": false}, "blue": {"commit": false, "propagate": true}, "green": {"commit": true, "propagate": true}}, "configuration_id": "reordered", "roles": ["blue", "green", "amber", "Service"]}, "position": 3}, "operation": "phasePresentation"}',
    '[{"requiresRemediation": true, "text": "Service"}]',
));
