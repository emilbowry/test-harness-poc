import assert from "node:assert/strict";
import { encodeWire, stringifyWire } from "../../pure-number-wire.mjs";
import { baseline, completionA, clock, listener, createNativeSession, equal } from "./standalone.mjs";
import { createMigrationSession } from "./migration.mjs";

const list = values => values.reduceRight((tail, head) => ["cons", head, tail], ["nil"]);
const array = list => list[0] === "nil" ? [] : [list[1], ...array(list[2])];
const pulses = Array.from({ length: 20 }, (_, index) => `p${index + 1}`);
const fail = kind => ({ kind, id: `${kind}-a`, reply: ["throw", `${kind}-error`], actions: [] });
const prior = ["settled", ["fulfilled", "count"]];
const response = ["settled", ["fulfilled", "response"]];

function scenarios() {
    const values = [
        { name: "pipeline-normal", script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-start-clock-throw", script: [fail("clock")] },
        { name: "pipeline-start-listener-throw", script: [clock(2100), fail("listener")] },
        { name: "pipeline-complete-clock-throw", script: [clock(2100), listener(), fail("clock")] },
        { name: "pipeline-complete-listener-throw", script: [clock(2100), listener(), clock(3500), fail("listener")] },
        { name: "pipeline-response-rejected", response: ["settled", ["rejected", "response-error"]], script: [clock(2100), listener()] },
        { name: "pipeline-pending-replies", prior: ["at", "p1", ["fulfilled", "count"]], response: ["at", "p4", ["fulfilled", "response"]], script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-count-fraction", count: 0.1, script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-count-large", count: 2 ** 53, script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-count-nan", count: NaN, script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-count-infinity", count: Infinity, script: [clock(2100), listener(), clock(3500), listener()] },
        { name: "pipeline-count-negative-zero", count: -0, script: [clock(2100), listener(), clock(3500), listener()] },
    ];
    return values.map(value => ({ ...value, world: baseline(), environment: completionA, config: ["chain", value.prior ?? prior, value.response ?? response, "return", "unit", Object.hasOwn(value, "count") ? value.count : 2, list(pulses)] }));
}

async function nativePipeline(scenario, oracle) {
    const events = [];
    const flows = [];
    const observe = event => events.push(event);
    oracle.configure(observe, (stage, value) => flows.push([stage, value]));
    const session = createNativeSession(scenario, oracle, kind => observe(["event", `${kind}:request`]));
    function input(description, value) {
        let resolve;
        let reject;
        const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
        const release = result => result[0] === "fulfilled" ? resolve(value) : reject(result[1]);
        if (description[0] === "settled") release(description[1]);
        return { promise, release, description };
    }
    const previous = input(scenario.config[1], scenario.config[5]);
    const response = input(scenario.config[2], { code: 226, message: "in-memory" });
    const client = {
        trackProgress(callback) { observe(["event", callback ? "track:start" : "stop"]); },
        downloadTo(destination, remote) { assert.equal(destination, session.world[2][1]); assert.equal(remote, session.world[2][0]); observe(["event", "download:start"]); return response.promise; },
    };
    const deps = [client, session.reporter(scenario.environment[2]), session.world[0]];
    let result = { status: "pending" };
    const output = oracle.transferFoldFor(...deps)([previous.promise, deps], session.world[2])[0];
    output.then(value => { result = { status: "fulfilled", value }; flows.push(["output", value]); observe(["event", "output:fulfilled"]); }, reason => { result = { status: "rejected", reason }; observe(["rejected", reason]); });
    observe(["event", "constructed"]);
    function pulse(index) {
        observe(["pulse", pulses[index]]);
        for (const [name, owned] of [["prior", previous], ["response", response]]) if (owned.description[0] === "at" && owned.description[1] === pulses[index]) queueMicrotask(() => { observe(["event", `host:${name}`]); owned.release(owned.description[2]); });
        if (index + 1 < pulses.length) queueMicrotask(() => pulse(index + 1));
    }
    queueMicrotask(() => pulse(0));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(session.consumed, scenario.script.length);
    return { events, flows, result, world: session.world, requests: session.requests };
}

export async function runPipelines(inspected, emitted, oracle, parityRecords, sourceChecked) {
    const observations = [];
    const sourceRecords = [];
    const sourceJoins = [];
    const controls = [];
    function model(scenario, mutation = null) {
        const apply = (name, input) => {
            const interpreted = inspected.runWireJson("src/scheduling/scheduling.ts", name, stringifyWire(input));
            const output = emitted[name](...interpreted.input);
            assert.deepEqual(encodeWire(output), interpreted.outputWire);
            parityRecords.push({ call: parityRecords.length + 1, scenario: scenario.name, function: name, inputWire: interpreted.inputWire, interpretedWire: interpreted.outputWire, emittedWire: encodeWire(output), steps: interpreted.steps, branchTrace: interpreted.branchTrace });
            return output;
        };
        const source = createMigrationSession(sourceChecked, scenario, sourceRecords);
        let machine = apply("start", [scenario.config, scenario.world, scenario.environment]);
        let cursor = 0;
        const requests = [];
        const jobs = [];
        const mutations = [];
        while (machine.jobs[0] !== "nil") {
            assert.ok(jobs.length < 100);
            const job = machine.jobs[1];
            jobs.push(job);
            let action = null;
            if (job[0] === "reaction" && job[2][0] === "fulfilled") {
                if (job[1][0][0] === "transfer") {
                    const file = machine.world[scenario.environment[1] === "file-a" ? 2 : 3];
                    action = { kind: "report", environment: scenario.environment[2], input: ["transferring", file[0], 0, true] };
                }
                if (job[1][0][0] === "complete") action = { kind: "complete", environment: scenario.environment, count: machine.count };
            }
            const firstRecord = sourceRecords.length + 1;
            let sourceResult = action ? source.begin(action) : null;
            let drive = apply("step", [machine]);
            while (drive[0] !== "ready") {
                assert.ok(action, "Only the owned report/complete graph can suspend here");
                assert.equal(sourceResult.kind, "request");
                const sourceOperation = source.operation(sourceResult, action);
                equal(sourceOperation, drive[2], `${scenario.name}: source-derived synchronous request`);
                equal(source.projectedWorld(), drive[1].world, `${scenario.name}: source-derived suspension state`);
                const item = scenario.script[cursor++];
                assert.ok(item); assert.equal(item.kind, drive[0]); assert.equal(item.id, drive[2][1]); assert.equal(item.actions.length, 0);
                requests.push(encodeWire({ operation: drive[2], world: drive[1].world }));
                sourceJoins.push({ scenario: scenario.name, job: jobs.length, phase: "request", actionWire: encodeWire(action), requestWire: encodeWire(drive[2]), sourceRequestWire: encodeWire(sourceOperation), worldWire: encodeWire(drive[1].world), sourceWorldWire: encodeWire(source.projectedWorld()), sourceRecord: sourceRecords.length, pureCall: parityRecords.length });
                sourceResult = source.reply(sourceResult, item.kind, item.reply);
                drive = apply(drive[0] === "clock" ? "respondClock" : "respondListener", [drive, drive[1].world, item.reply]);
            }
            machine = drive[1];
            if (action) {
                const outcome = source.outcome(sourceResult, action);
                equal(source.projectedWorld(), machine.world, `${scenario.name}: source-derived resumed state`);
                const target = action.kind === "report" ? machine.store[9] : machine.store[8];
                if (outcome.kind === "raised") assert.deepEqual(target[0], ["settled", ["rejected", outcome.error]]);
                else if (action.kind === "complete") {
                    equal(outcome.value, ["count", machine.count]);
                    assert.deepEqual(target[0], ["settled", ["fulfilled", "complete"]]);
                } else assert.deepEqual(outcome.value, ["report"]);
                sourceJoins.push({ scenario: scenario.name, job: jobs.length, phase: "return", actionWire: encodeWire(action), sourceOutcomeWire: encodeWire(outcome), worldWire: encodeWire(machine.world), sourceWorldWire: encodeWire(source.projectedWorld()), firstSourceRecord: firstRecord, lastSourceRecord: sourceRecords.length, pureCall: parityRecords.length });
            }
            if (mutation && job[0] === "reaction" && job[1][0][0] === "gate-select" && job[2][0] === "fulfilled") {
                mutations.push({ stage: "after-gate-before-complete", originalWire: encodeWire(machine.count), replacementWire: encodeWire(mutation.value) });
                machine = { ...machine, count: mutation.value };
            }
        }
        assert.equal(cursor, scenario.script.length);
        const last = array(machine.events).filter(event => event[0] !== "pulse").at(-1);
        const result = last[0] === "rejected" ? { status: "rejected", reason: last[1] } : { status: "fulfilled", value: machine.count };
        return { machine, requests, jobs, result, mutations };
    }
    for (const scenario of scenarios()) {
        const { machine, requests, jobs, result } = model(scenario);
        const native = await nativePipeline(scenario, oracle);
        assert.deepEqual(array(machine.events), native.events, `${scenario.name}: FIFO observable trace`);
        equal(array(machine.flows), native.flows, `${scenario.name}: actual Number count flow`);
        equal(machine.world, native.world, `${scenario.name}: state`);
        assert.deepEqual(requests, native.requests, `${scenario.name}: synchronous request state and payload`);
        equal(result, native.result, `${scenario.name}: numeric outcome`);
        observations.push({ name: scenario.name, scenarioWire: encodeWire(scenario), jobs, events: native.events, flowsWire: encodeWire(native.flows), resultWire: encodeWire(result), finalWorldWire: encodeWire(machine.world), requests, nativeWire: encodeWire(native) });
        if (scenario.name === "pipeline-normal") {
            const mutant = model({ ...scenario, name: "control-mutated-count-stage" }, { value: 99 });
            assert.equal(mutant.mutations.length, 1);
            assert.deepEqual(array(mutant.machine.events), native.events);
            equal(mutant.machine.world, native.world);
            assert.notDeepEqual(encodeWire(array(mutant.machine.flows)), encodeWire(native.flows));
            assert.notDeepEqual(encodeWire(mutant.result), encodeWire(native.result));
            controls.push({ name: "count-payload-mutation-preserves-token-trace-but-fails-numeric-correspondence", verdict: "rejected", mutation: mutant.mutations[0], sameEvents: native.events, sameWorldWire: encodeWire(native.world), mutatedFlowsWire: encodeWire(array(mutant.machine.flows)), nativeFlowsWire: encodeWire(native.flows), mutatedOutcomeWire: encodeWire(mutant.result), nativeOutcomeWire: encodeWire(native.result) });
        }
    }
    return { observations, sourceRecords, sourceJoins, controls };
}
