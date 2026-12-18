import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodeWire, stringifyWire } from "../../pure-number-wire.mjs";

export const hash = value => createHash("sha256").update(value).digest("hex");
export const equal = (left, right, message) => assert.deepEqual(encodeWire(left), encodeWire(right), message);
const sourcePath = "/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts";
const collectorPath = "/Users/emilbowry/SWR-worktrees/dev/app/src/main/collector/collector.ts";

export function prepareOracle(root) {
    const previous = JSON.parse(readFileSync(join(root, "../../promise-scheduling-report.json"), "utf8"));
    const source = readFileSync(sourcePath, "utf8");
    const collector = readFileSync(collectorPath, "utf8");
    assert.equal(hash(source), previous.source.sha256);
    const spans = [];
    function extract(path, text, start, end) {
        const content = text.split("\n").slice(start - 1, end).join("\n") + "\n";
        spans.push({ path, startLine: start, endLine: end, text: content, sha256: hash(content) });
        return content;
    }
    const calculations = [[527, 540], [542, 568], [570, 575], [577, 596]].map(([start, end]) => extract(sourcePath, source, start, end));
    const send = extract(collectorPath, collector, 381, 387);
    const additionalTypes = `type TTruth = boolean;
type TCell<T> = [T];
type TProgressInput = [string, string | null, number, boolean];
type TProgressOfDeps = [TProgressState, TProgressInput, number];
type TTransferProgress = [number, string, number, number, number, number, string | null, number, number | null, number];
type TProgressOfResult<D extends TProgressOfDeps> = TTransferProgress;
type TProgressOf = (...deps: TProgressOfDeps) => TTransferProgress;
type TSpeedOf = (...deps: TProgressOfDeps) => number;
type TProgressMeasures = ["speed", number, number, number];
type TProgressDueDeps = [TProgressInput, number, number];
type TProgressTiming = ["timing", number, number];
type TProgressDue = (...deps: TProgressDueDeps) => boolean;
type TEffectSink<D extends unknown[], I extends unknown[]> = (...state: [D, I]) => [D, I];
type IProgressEventListener = (progress: TTransferProgress) => unknown;
type TProgressReporterDeps<D extends unknown[]> = [TProgressState, [TEffectSink<D, [TTransferProgress]>, D], () => number];
type TProgressReporterFor = <D extends unknown[]>(...deps: TProgressReporterDeps<D>) => (...input: TProgressInput) => [TProgressReporterDeps<D>, TProgressInput];
const MILLISECONDS_PER_SECOND = 1000;
const PROGRESS_INTERVAL = 250;
`;
    const scaffold = previous.source.scaffold.replace("type TProgressState = [number, number, number, number];", "type TProgressState = [number, number, number, number, number, number, number, number];").replace("const configure = (observer: typeof observe) => { observe = observer; };", "let countObserve: (stage: string, value: number) => void = () => {};\nconst configure = (observer: typeof observe, counter: typeof countObserve = () => {}) => { observe = observer; countObserve = counter; };") + additionalTypes;
    const originals = previous.source.spans.map(span => {
        const text = extract(sourcePath, source, span.startLine, span.endLine);
        assert.equal(hash(text), span.sha256);
        return text;
    });
    const countTelemetry = [
        ['observe(["event", "transfer"]);', 'observe(["event", "transfer"]); countObserve("prior", completed[0]);'],
        ['observe(["event", "gate:create"]);', 'observe(["event", "gate:create"]); countObserve("retain", deps[1]);'],
        ['observe(["event", "gate:select"]);', 'observe(["event", "gate:select"]); countObserve("gate", gate[0][1]);'],
        ['observe(["event", "complete"]);', 'observe(["event", "complete"]); countObserve("complete", count[0]);'],
        ['observe(["event", "count:select"]);', 'observe(["event", "count:select"]); countObserve("select", result[0][1][0]);'],
        ['return count[0] + COUNT_INCREMENT;', 'countObserve("increment-input", count[0]); const incremented = count[0] + COUNT_INCREMENT; countObserve("increment-output", incremented); return incremented;'],
    ];
    const instrumented = originals.map(original => countTelemetry.reduce((text, [before, after]) => text.includes(before) ? text.replace(before, after) : text, previous.source.telemetry.reduce((text, substitution) => text.includes(substitution.before) ? text.replace(substitution.before, substitution.after) : text, original)));
    const assembled = scaffold + "\n" + calculations.join("\n") + "\n" + send + "\n" + instrumented.join("\n") + "\nexport { configure, progressReporterFor, progressSend, transferCompleteFor, transferFoldFor, gateTransfer };\n";
    writeFileSync(join(root, "oracle/src/oracle/oracle.ts"), assembled);
    const migrationScaffold = scaffold.slice(0, scaffold.indexOf("const ZERO")) + "const ZERO = 0;\nconst TRUE = true;\n" + additionalTypes;
    const migrationSource = migrationScaffold + "\n" + calculations.join("\n") + "\n" + send + "\n" + originals[4] + "\nexport { progressReporterFor, progressSend, transferCompleteFor };\n";
    writeFileSync(join(root, "migration/src/oracle/oracle.ts"), migrationSource);
    return { sourcePath, sourceSha256: hash(source), collectorPath, collectorSha256: hash(collector), spans, scaffold, scaffoldSha256: hash(scaffold), telemetry: previous.source.telemetry, countTelemetry, assembledSha256: hash(assembled), migrationScaffold, migrationScaffoldSha256: hash(migrationScaffold), migrationSourceSha256: hash(migrationSource), previousSchedulingRunnerSha256: previous.dependencyHashes["cases/57-promise-scheduling/run.mjs"] };
}

export const reporterA = ["progress-a", "listener-a", "clock-a"];
export const reporterB = ["progress-b", "listener-b", "clock-b"];
export const completionA = ["progress-a", "file-a", reporterA];
export const completionB = ["progress-b", "file-b", reporterB];
export const baseline = () => [[2, 4, 10, 8, 20, 1000, 2000, 500], [3, 1, 6, 2, 40, 100, 250, 0], ["/remote/a", "/memory/a", 3], ["/remote/b", "/memory/b", 5]];
export const clock = (value, actions = [], id = "clock-a") => ({ kind: "clock", id, reply: ["ok", value], actions });
export const listener = (actions = [], id = "listener-a") => ({ kind: "listener", id, reply: ["ok"], actions });
const failure = (kind, actions = [], id = `${kind}-a`) => ({ kind, id, reply: ["throw", `${kind}-error`], actions });
const completeAction = (environment = completionA, count = 2) => ({ kind: "complete", environment, count });
const reportAction = (input, environment = reporterA) => ({ kind: "report", environment, input });

export function standaloneScenarios() {
    const cases = [];
    function add(name, options = {}) {
        cases.push({ name, classification: "factory API control", world: baseline(), action: completeAction(), script: [clock(3500), listener()], ...options });
    }
    add("ordinary-shared-state", { classification: "connectedRun alias layout with representative finite numeric inputs" });
    const fractional = baseline(); fractional[0][1] = 0.1; fractional[0][3] = 0.1; fractional[2][2] = 0.2;
    add("fractional-rounding", { world: fractional, action: completeAction(completionA, 0.1) });
    const large = baseline(); large[0][1] = 2 ** 53; large[0][3] = 2 ** 53; large[2][2] = 1;
    add("binary64-no-integer-growth", { world: large, action: completeAction(completionA, 2 ** 53) });
    const signedZero = baseline(); signedZero[0][3] = -0; signedZero[0][7] = 0; signedZero[2][2] = -0;
    add("signed-zero-state-and-payload", { world: signedZero, script: [clock(-0), listener()] });
    const nan = baseline(); nan[0][3] = NaN;
    add("nan-propagation", { world: nan });
    const infinity = baseline(); infinity[0][3] = Infinity; infinity[0][4] = Infinity;
    add("infinite-measures", { world: infinity, script: [clock(Infinity), listener()] });
    const negativeInfinity = baseline(); negativeInfinity[0][3] = -Infinity;
    add("negative-infinite-measures", { world: negativeInfinity });
    add("clock-throws-after-counter-writes", { script: [failure("clock")] });
    add("listener-throws-after-timestamp-write", { script: [clock(3500), failure("listener")] });
    add("distinct-reporter-location", { action: completeAction(["progress-a", "file-a", reporterB]), script: [clock(3500, [], "clock-b"), listener([], "listener-b")] });
    add("clock-reentry-same-location", { script: [clock(3500, [completeAction(completionA, 9)]), clock(3000), listener(), listener()] });
    add("listener-reentry-same-location", { script: [clock(3500), listener([completeAction(completionA, 9)]), clock(4000), listener()] });
    add("listener-reentry-then-throw", { script: [clock(3500), failure("listener", [completeAction(completionA, 9)]), clock(4000), listener()] });
    add("independent-run-reentry", { script: [clock(3500), listener([completeAction(completionB, 9)]), clock(4000, [], "clock-b"), listener([], "listener-b")] });
    add("file-size-read-after-factory", { mutateFileAfterFactory: ["file-a", 12] });
    for (const [name, now] of [["below", 2249], ["at", 2250], ["above", 2251]]) add(`unforced-${name}-interval`, { action: reportAction(["transferring", "/remote/a", 2.5, false]), script: now < 2250 ? [clock(now)] : [clock(now), listener()] });
    add("clock-reentry-retains-old-due-time", { action: reportAction(["transferring", "/remote/a", 2.5, false]), script: [clock(2300, [reportAction(["transferring", null, 0, true])]), clock(2290), listener(), listener()] });
    add("clock-reentry-then-throw", { script: [failure("clock", [completeAction(completionA, 9)]), clock(3000), listener()] });
    return cases;
}

export function createPureSession(scenario, apply) {
    let world = structuredClone(scenario.world);
    let cursor = 0;
    const requests = [];
    function run(action) {
        let current = action.kind === "complete" ? apply("beginComplete", [world, action.environment, action.count]) : apply("beginReport", [world, action.environment, action.input]);
        while (current[0] === "request-clock" || current[0] === "request-listener") {
            world = current[1];
            const operation = current[2];
            const item = scenario.script[cursor++];
            assert.ok(item, `${scenario.name}: missing pure response`);
            assert.equal(item.kind, operation[0]); assert.equal(item.id, operation[1]);
            requests.push(encodeWire({ operation, world }));
            for (const nested of item.actions) run(nested);
            current = current[0] === "request-clock" ? apply("resumeClock", [world, current[3], item.reply]) : apply("resumeListener", [world, current[3], item.reply]);
        }
        world = current[1];
        return current[0] === "done" ? { kind: "done", value: current[2] } : { kind: "raised", error: current[2] };
    }
    return { run, get world() { return world; }, get requests() { return requests; }, get consumed() { return cursor; }, mutateFile(location, value) { const index = location === "file-a" ? 2 : 3; world[index][2] = value; } };
}

export function createNativeSession(scenario, oracle, observer = () => {}) {
    const world = structuredClone(scenario.world);
    let cursor = 0;
    const requests = [];
    const reporters = new Map();
    const completions = new Map();
    const progressIndex = id => id === "progress-a" ? 0 : 1;
    const fileIndex = id => id === "file-a" ? 2 : 3;
    function request(operation) {
        const item = scenario.script[cursor++];
        assert.ok(item, `${scenario.name}: missing native response`);
        assert.equal(item.kind, operation[0]); assert.equal(item.id, operation[1]);
        requests.push(encodeWire({ operation, world }));
        observer(operation[0], operation[1]);
        for (const nested of item.actions) run(nested);
        if (item.reply[0] === "throw") throw item.reply[1];
        return item.reply[1];
    }
    function reporter(environment) {
        const key = JSON.stringify(environment);
        if (reporters.has(key)) return reporters.get(key);
        const listen = function (progress) {
            assert.ok(Array.isArray(this)); assert.equal(this.length, 1); assert.equal(this[0], listen);
            return request(["listener", environment[1], ["listener-deps", environment[1]], progress]);
        };
        const now = function () {
            assert.ok(Array.isArray(this)); assert.equal(this.length, 3);
            assert.equal(this[0], world[progressIndex(environment[0])]);
            assert.equal(this[1][0], oracle.progressSend);
            assert.equal(this[1][1][0], listen); assert.equal(this[2], now);
            return request(["clock", environment[2], ["reporter-deps", environment]]);
        };
        const value = oracle.progressReporterFor(world[progressIndex(environment[0])], [oracle.progressSend, [listen]], now);
        reporters.set(key, value);
        return value;
    }
    function completion(environment) {
        const key = JSON.stringify(environment);
        if (!completions.has(key)) completions.set(key, oracle.transferCompleteFor({}, world[fileIndex(environment[1])], reporter(environment[2]), world[progressIndex(environment[0])]));
        return completions.get(key);
    }
    function run(action) {
        try {
            if (action.kind === "complete") return { kind: "done", value: ["count", completion(action.environment)(action.count)[1][0]] };
            reporter(action.environment)(...action.input);
            return { kind: "done", value: ["report"] };
        } catch (error) { return { kind: "raised", error }; }
    }
    completion(completionA); completion(completionB);
    return { run, reporter, world, requests, get consumed() { return cursor; }, mutateFile(location, value) { world[fileIndex(location)][2] = value; } };
}

export function runStandalone(inspected, emitted, oracle, parityRecords) {
    const observations = [];
    for (const scenario of standaloneScenarios()) {
        const apply = (name, input) => {
            const interpreted = inspected.runWireJson("src/progress/progress.ts", name, stringifyWire(input));
            const output = emitted[name](...interpreted.input);
            assert.deepEqual(encodeWire(output), interpreted.outputWire);
            parityRecords.push({ call: parityRecords.length + 1, scenario: scenario.name, function: name, inputWire: interpreted.inputWire, interpretedWire: interpreted.outputWire, emittedWire: encodeWire(output), steps: interpreted.steps, branchTrace: interpreted.branchTrace });
            return output;
        };
        oracle.configure(() => {});
        const pure = createPureSession(scenario, apply);
        const native = createNativeSession(scenario, oracle);
        if (scenario.mutateFileAfterFactory) { pure.mutateFile(...scenario.mutateFileAfterFactory); native.mutateFile(...scenario.mutateFileAfterFactory); }
        const pureResult = pure.run(scenario.action);
        const nativeResult = native.run(scenario.action);
        equal(pureResult, nativeResult, scenario.name);
        equal(pure.world, native.world, `${scenario.name}: final state`);
        assert.deepEqual(pure.requests, native.requests, `${scenario.name}: request sequence, receivers and live state`);
        assert.equal(pure.consumed, scenario.script.length); assert.equal(native.consumed, scenario.script.length);
        observations.push({ name: scenario.name, classification: scenario.classification, scenarioWire: encodeWire(scenario), resultWire: encodeWire(pureResult), worldWire: encodeWire(pure.world), requests: pure.requests, nativeResultWire: encodeWire(nativeResult), nativeWorldWire: encodeWire(native.world), nativeRequests: native.requests, consumed: pure.consumed });
    }
    return observations;
}
