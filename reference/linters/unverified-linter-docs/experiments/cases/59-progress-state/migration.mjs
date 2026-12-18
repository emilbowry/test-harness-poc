import assert from "node:assert/strict";
import { encodeWire, stringifyWire } from "../../pure-number-wire.mjs";
import { inspectStateSourceProject } from "../../pure-state-source.mjs";
import { standaloneScenarios } from "./standalone.mjs";

export function createMigrationSession(checked, scenario, records) {
    const ids = ["progress-a", "progress-b", "file-a", "file-b"];
    const created = checked.createWorld(stringifyWire({ cells: ids.map((id, index) => ({ id, items: scenario.world[index] })), roots: ids.map(id => ({ ref: id })) }));
    let world = created.world;
    const reporters = new Map();
    const completions = new Map();
    const rootRef = id => created.roots[ids.indexOf(id)];
    const readTuple = value => checked.observe(world, value).items;
    const projectedWorld = () => created.roots.map(readTuple);
    function retain(operation, input, result, metadata = {}) {
        records.push({ index: records.length + 1, scenario: scenario.name, operation, ...metadata, inputWire: encodeWire(input), kind: result.kind, worldWire: encodeWire(result.world), valueWire: result.kind === "done" ? encodeWire(result.value) : result.kind === "raised" ? encodeWire(result.error) : encodeWire(result.request), continuationWire: result.kind === "request" ? encodeWire(result.continuation) : null, steps: result.steps, trace: result.trace });
        world = result.world;
        return result;
    }
    const call = (target, args, label) => retain(label, args, checked.call(world, target, stringifyWire(args)), { targetWire: encodeWire(target), inputWorldWire: encodeWire(world) });
    function tuple(items) {
        const allocated = checked.allocateTuple(world, stringifyWire(items));
        world = allocated.world;
        return allocated.value;
    }
    function reporter(environment) {
        const key = JSON.stringify(environment);
        if (reporters.has(key)) return reporters.get(key);
        const send = checked.exportValue(world, "src/oracle/oracle.ts#progressSend");
        const dependencies = tuple([{ capability: environment[1] }]);
        const wire = tuple([send, dependencies]);
        const factory = call("src/oracle/oracle.ts#progressReporterFor", [rootRef(environment[0]), wire, { capability: environment[2] }], "reporter-factory");
        assert.equal(factory.kind, "done");
        reporters.set(key, factory.value);
        return factory.value;
    }
    function completion(environment) {
        const key = JSON.stringify(environment);
        if (completions.has(key)) return completions.get(key);
        const boundReporter = reporter(environment[2]);
        const factory = call("src/oracle/oracle.ts#transferCompleteFor", [{ opaque: "client" }, rootRef(environment[1]), boundReporter, rootRef(environment[0])], "completion-factory");
        assert.equal(factory.kind, "done");
        completions.set(key, factory.value);
        return factory.value;
    }
    function begin(action) {
        const target = action.kind === "complete" ? completion(action.environment) : reporter(action.environment);
        return call(target, action.kind === "complete" ? [action.count] : action.input, action.kind);
    }
    function operation(result, action) {
        assert.equal(result.kind, "request");
        const request = result.request;
        const receiver = readTuple(request.receiver);
        const environment = action.kind === "complete" ? action.environment[2] : action.environment;
        if (request.capability === environment[2]) {
            assert.equal(request.arguments.length, 0);
            assert.equal(receiver.length, 3);
            assert.equal(receiver[0].ref, rootRef(environment[0]).ref);
            assert.deepEqual(receiver[2], { capability: environment[2] });
            const wire = readTuple(receiver[1]);
            assert.equal(wire[0].ref, checked.exportValue(world, "src/oracle/oracle.ts#progressSend").ref);
            assert.deepEqual(readTuple(wire[1]), [{ capability: environment[1] }]);
            return ["clock", request.capability, ["reporter-deps", environment]];
        }
        assert.equal(request.capability, environment[1]);
        assert.equal(request.arguments.length, 1);
        assert.deepEqual(receiver, [{ capability: environment[1] }]);
        return ["listener", request.capability, ["listener-deps", request.capability], readTuple(request.arguments[0])];
    }
    function reply(result, kind, response) {
        const completion = response[0] === "throw" ? { kind: "throw", value: response[1] } : { kind: "normal", value: kind === "clock" ? response[1] : { undefined: true } };
        return retain("resume", completion, checked.resume(result, world, stringifyWire(completion)), { inputWorldWire: encodeWire(world), inputContinuationWire: encodeWire(result.continuation) });
    }
    function outcome(result, action) {
        if (result.kind === "raised") return { kind: "raised", error: result.error };
        assert.equal(result.kind, "done");
        const value = readTuple(result.value);
        const deps = readTuple(value[0]);
        if (action.kind === "complete") {
            assert.equal(deps[1].ref, rootRef(action.environment[1]).ref);
            assert.equal(deps[3].ref, rootRef(action.environment[0]).ref);
            return { kind: "done", value: ["count", readTuple(value[1])[0]] };
        }
        assert.equal(deps[0].ref, rootRef(action.environment[0]).ref);
        return { kind: "done", value: ["report"] };
    }
    return { begin, operation, reply, outcome, projectedWorld };
}

export function runMigration(root, standalone) {
    const checked = inspectStateSourceProject(root);
    assert.equal(checked.result.accepted, true, JSON.stringify(checked.result.issues));
    const records = [];
    const observations = [];
    const exclusions = [];
    for (const scenario of standaloneScenarios()) {
        if (scenario.mutateFileAfterFactory) {
            exclusions.push({ name: scenario.name, reason: "The migration harness has no generic host write operation. Native/pure alias control is retained separately; no source helper or unchecked heap update was invented to manufacture migration coverage." });
            continue;
        }
        const session = createMigrationSession(checked, scenario, records);
        let cursor = 0;
        const requests = [];
        function run(action) {
            let result = session.begin(action);
            while (result.kind === "request") {
                const operation = session.operation(result, action);
                const item = scenario.script[cursor++];
                assert.ok(item); assert.equal(operation[0], item.kind); assert.equal(operation[1], item.id);
                requests.push(encodeWire({ operation, world: session.projectedWorld() }));
                for (const nested of item.actions) run(nested);
                result = session.reply(result, item.kind, item.reply);
            }
            return session.outcome(result, action);
        }
        const outcome = run(scenario.action);
        const expected = standalone.find(value => value.name === scenario.name);
        assert.ok(expected);
        assert.deepEqual(encodeWire(outcome), expected.resultWire, `${scenario.name}: source-AST outcome`);
        assert.deepEqual(encodeWire(session.projectedWorld()), expected.worldWire, `${scenario.name}: source-AST state`);
        assert.deepEqual(requests, expected.requests, `${scenario.name}: source-AST request path`);
        assert.equal(cursor, scenario.script.length);
        observations.push({ name: scenario.name, outcomeWire: encodeWire(outcome), stateWire: encodeWire(session.projectedWorld()), requests, consumed: cursor });
    }
    return { checked, report: { admission: checked.result, ir: checked.ir, builtImports: checked.verifyBuiltImports(), records, observations, exclusions } };
}
