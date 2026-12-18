import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { inspectAdtProject, verifyBuiltImports } from "../../pure-adt-checker.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const here = join(root, "../..");
const oracleRoot = join(root, "oracle");
const hash = value => createHash("sha256").update(value).digest("hex");
const expectationText = readFileSync(join(root, "expectations.json"), "utf8");
const expectations = JSON.parse(expectationText);
const sourcePath = "/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.ts";
const source = readFileSync(sourcePath, "utf8");
assert.equal(hash(source), "242acfa6fe7529f9dee5e1cd1c7236955c404c11d6da8abe6cdc8dbdd98fa7e0");
const spans = [];
function extract(start, end) {
    const text = source.split("\n").slice(start - 1, end).join("\n") + "\n";
    spans.push({ startLine: start, endLine: end, sha256: hash(text), text });
    return text;
}
const progress = extract(603, 606);
const select = extract(621, 621);
const gate = extract(623, 634);
const stop = extract(636, 643);
const complete = extract(645, 651);
const transfer = extract(672, 694);
const count = extract(696, 697);
const increment = extract(699, 699);
const fold = extract(701, 710);
const telemetry = [];
function inject(text, before, after, observation) {
    assert.equal(text.split(before).length, 2);
    telemetry.push({ before, after, observation });
    return text.replace(before, after);
}
const instrumented = [
    progress,
    inject(select, "=> gate[0][1];", '=> { observe(["event", "gate:select"]); return gate[0][1]; };', "gate callback entry"),
    inject(gate, "(...deps) => {", '(...deps) => {\n    observe(["event", "gate:create"]);', "gate construction"),
    stop,
    inject(complete, "(...count) => {", '(...count) => {\n        observe(["event", "complete"]);', "completion entry before original arithmetic"),
    inject(transfer, "(...completed) => {", '(...completed) => {\n    observe(["event", "transfer"]);', "transfer reaction entry"),
    inject(count, "=>\n    result[0][1][0];", '=> { observe(["event", "count:select"]); return result[0][1][0]; };', "count projection entry"),
    inject(increment, "=> count[0] + COUNT_INCREMENT;", '=> { observe(["event", "count:increment"]); return count[0] + COUNT_INCREMENT; };', "increment entry before original arithmetic"),
    fold,
];
const scaffold = `type IAsyncPromise<T> = Promise<T>;
type IDependencies = unknown[];
type IFtpResponse = { code: number; message: string };
type TManifestFile = [string, string, number];
type TProgressState = [number, number, number, number];
type TReporter = (...args: [string, string | null, number, boolean]) => void;
type TFtpProgress<D> = (...input: [{ bytes: number }]) => unknown;
type IFtpClient = { trackProgress: (callback?: TFtpProgress<IDependencies>) => unknown; downloadTo: (destination: string, remote: string) => Promise<IFtpResponse> };
type TFtpProgressFor = (...deps: [TReporter, TManifestFile]) => TFtpProgress<IDependencies>;
type TProtocolTransferResult = string | IFtpResponse;
type TTransferGate<V extends number> = [TProtocolTransferResult, V];
type TTransferGatePromises<V extends number> = [Promise<TProtocolTransferResult>, Promise<V>];
type TTransferGateSelect = <G extends TTransferGate<number>>(...gate: [G]) => G[1];
type TGateTransfer = <V extends number>(...deps: [Promise<TProtocolTransferResult>, V]) => Promise<V>;
type TFtpProgressStopDeps = [IFtpClient];
type TEffectWire<D extends unknown[]> = [() => void, D];
type TEffectWireOf<D extends unknown[]> = (...deps: D) => TEffectWire<D>;
type TFtpDeps = [IFtpClient, TManifestFile, TReporter, TProgressState];
type TTransferComplete<D extends TFtpDeps> = <N extends number>(...count: [N]) => [D, [N]];
type TTransferCompleteFor = <D extends TFtpDeps>(...deps: D) => TTransferComplete<D>;
type TFtpTransferFor = (...deps: TFtpDeps) => (...completed: [number]) => Promise<[TFtpDeps, [number]]>;
type TTransferCountSelect = (...result: [[TFtpDeps, [number]]]) => number;
type TIncrement = (...count: [number]) => number;
type TFoldDeps = [IFtpClient, TReporter, TProgressState];
type TTransferFoldFor = (...deps: TFoldDeps) => (...step: [[Promise<number>, TFoldDeps], TManifestFile]) => [Promise<number>, TFoldDeps];
type TAnyTransfer = (...completed: [number]) => Promise<[TFtpDeps, [number]]>;
type TTransferEffectPromise<D> = Promise<[TFtpDeps, [number]]>;
type TAsyncCount = Promise<number>;
const ZERO = 0;
const TRUE = true;
const FALSE = false;
const COUNT_INCREMENT = 1;
class SftpClient {}
const sftpTransferFor: TFtpTransferFor = () => { throw new Error("Excluded SFTP branch"); };
let observe: (event: [string, string]) => void = () => {};
const configure = (observer: typeof observe) => { observe = observer; };
`;
const directControl = `const directGate: TGateTransfer = (...deps) => {
    observe(["event", "gate:create"]);
    return deps[0].then(() => { observe(["event", "gate:select"]); return deps[1]; });
};
`;
const oracleSource = scaffold + "\n" + instrumented.join("\n") + "\n" + directControl + "\nexport { configure, transferFoldFor, gateTransfer, directGate };\n";
writeFileSync(join(oracleRoot, "src/oracle/oracle.ts"), oracleSource);
const command = (directory, name) => {
    const value = spawnSync(name, [], { cwd: directory, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    return { directory: relative(here, directory), command: name, exitCode: value.status, signal: value.signal, stdout: value.stdout, stderr: value.stderr };
};
const modelCommands = ["check", "build", "lint"].map(name => command(root, name));
const oracleCommands = ["check", "build", "lint"].map(name => command(oracleRoot, name));
for (const gate of [...modelCommands.slice(0, 2), ...oracleCommands.slice(0, 2)]) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const inspected = inspectAdtProject(root);
assert.equal(inspected.result.accepted, true, JSON.stringify(inspected.result.issues));
const builtImports = verifyBuiltImports(root, inspected.result);
const emitted = await import(pathToFileURL(join(root, "dist/scheduling/scheduling.js")).href);
const oracle = await import(pathToFileURL(join(oracleRoot, "dist/oracle/oracle.js")).href);
const array = list => list[0] === "nil" ? [] : [list[1], ...array(list[2])];
const list = items => items.reduceRight((tail, head) => ["cons", head, tail], ["nil"]);
const pulses = Array.from({ length: 20 }, (_, index) => `p${index + 1}`);
const parityRecords = [];
function apply(scenario, name, input) {
    const interpreted = inspected.runJson("src/scheduling/scheduling.ts", name, JSON.stringify(input));
    const output = emitted[name](...interpreted.input);
    assert.deepEqual(output, interpreted.output);
    parityRecords.push({ call: parityRecords.length + 1, scenario, function: name, input: interpreted.input, interpreted: interpreted.output, emitted: output, steps: interpreted.steps, branchTrace: interpreted.branchTrace });
    return output;
}
const goodPrior = ["settled", ["fulfilled", "count"]];
const goodResponse = ["settled", ["fulfilled", "response"]];
const scenarios = [
    { name: "settled-success" },
    { name: "pending-prior-and-response", prior: ["at", "p1", ["fulfilled", "count"]], response: ["at", "p4", ["fulfilled", "response"]] },
    { name: "rejected-prior", prior: ["settled", ["rejected", "prior-error"]] },
    { name: "rejected-response", response: ["settled", ["rejected", "response-error"]] },
    { name: "cleanup-replaces-success", cleanup: "throw" },
    { name: "cleanup-replaces-rejection", cleanup: "throw", response: ["settled", ["rejected", "response-error"]] },
    { name: "download-throws-before-finally", download: "throw" },
    { name: "discarded-cleanup-promise", cleanup: "discard-pending" },
    { name: "completion-handler-throws", completion: "throw" },
    { name: "response-remains-pending", response: ["never"] },
    { name: "prior-remains-pending", prior: ["never"] },
    { name: "gate-settled", mode: "gate" },
    { name: "direct-gate-settled", mode: "direct-gate" },
    { name: "gate-rejected", mode: "gate", response: ["settled", ["rejected", "response-error"]] },
    { name: "direct-gate-rejected", mode: "direct-gate", response: ["settled", ["rejected", "response-error"]] },
].map(value => ({ ...value, config: [value.mode ?? "chain", value.prior ?? goodPrior, value.response ?? goodResponse, value.download ?? "return", value.cleanup ?? "unit", value.completion ?? "return", list(pulses)] }));

async function runOracle(scenario) {
    const events = [];
    const counters = [0, 4, 0, 8];
    let result = { status: "pending" };
    const record = event => events.push(event);
    oracle.configure(record);
    function input(description, success) {
        let resolve;
        let reject;
        const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
        const release = outcome => outcome[0] === "fulfilled" ? resolve(success) : reject(outcome[1]);
        if (description[0] === "settled") release(description[1]);
        return { promise, release, description };
    }
    const prior = input(scenario.config[1], 2);
    const response = input(scenario.config[2], { code: 226, message: "fixture complete" });
    const client = {
        trackProgress(callback) {
            record(["event", callback ? "track:start" : "stop"]);
            if (callback) return undefined;
            if (scenario.config[4] === "throw") throw "stop-error";
            if (scenario.config[4] === "discard-pending") return new Promise(() => {});
            return undefined;
        },
        downloadTo(destination, remote) {
            assert.equal(destination, "/in-memory/destination");
            assert.equal(remote, "/in-memory/remote");
            record(["event", "download:start"]);
            if (scenario.config[3] === "throw") throw "download-error";
            return response.promise;
        },
    };
    const reporter = (_phase, remote, _bytes, _force) => {
        record(["event", remote === null ? "report:complete" : "report:start"]);
        if (remote === null && scenario.config[5] === "throw") throw "complete-error";
    };
    const deps = [client, reporter, counters];
    const output = scenario.config[0] === "chain"
        ? oracle.transferFoldFor(...deps)([prior.promise, deps], ["/in-memory/remote", "/in-memory/destination", 3])[0]
        : scenario.config[0] === "gate" ? oracle.gateTransfer(response.promise, 2) : oracle.directGate(response.promise, 2);
    output.then(value => { result = { status: "fulfilled", value }; record(["event", "output:fulfilled"]); }, reason => { result = { status: "rejected", reason }; record(["rejected", reason]); });
    record(["event", "constructed"]);
    function pulse(index) {
        record(["pulse", pulses[index]]);
        for (const [name, owned] of [["prior", prior], ["response", response]]) if (owned.description[0] === "at" && owned.description[1] === pulses[index]) queueMicrotask(() => {
            record(["event", `host:${name}`]);
            owned.release(owned.description[2]);
        });
        if (index + 1 < pulses.length) queueMicrotask(() => pulse(index + 1));
    }
    queueMicrotask(() => pulse(0));
    await new Promise(resolve => setImmediate(resolve));
    return { events, result, counters };
}

const observations = [];
const expectedByName = Object.fromEntries(expectations.scenarios.map(value => [value.name, value]));
assert.equal(Object.keys(expectedByName).length, expectations.scenarios.length, "Expected scenario names must be unique");
assert.deepEqual(Object.keys(expectedByName).sort(), scenarios.map(value => value.name).sort(), "Finite expectation coverage must match the entire supplied scenario domain");
function milestones(events) {
    let count = 0;
    const result = [];
    for (const event of events) {
        if (event[0] === "pulse") count += 1;
        else result.push([count, event[0] === "rejected" ? `reject:${event[1]}` : event[1]]);
    }
    return result;
}
for (const scenario of scenarios) {
    let machine = apply(scenario.name, "start", [scenario.config]);
    const jobs = [];
    while (machine.jobs[0] !== "nil") {
        assert.ok(jobs.length < 100, "Finite job budget exceeded; result is not a proof of divergence");
        jobs.push(machine.jobs[1]);
        machine = apply(scenario.name, "step", [machine]);
    }
    const native = await runOracle(scenario);
    assert.deepEqual(array(machine.events), native.events, `${scenario.name}: ordered observable trace`);
    const expected = expectedByName[scenario.name];
    assert.deepEqual(milestones(native.events), expected.milestones, `${scenario.name}: independent stage/pulse expectations`);
    assert.deepEqual(native.events.filter(event => event[0] === "pulse").map(event => event[1]), pulses);
    assert.deepEqual(native.result, expected.result, `${scenario.name}: original arithmetic result or rejection`);
    assert.deepEqual(native.counters, expected.counters, `${scenario.name}: original mutation before reporting`);
    observations.push({ name: scenario.name, config: scenario.config, jobs, modelEvents: array(machine.events), native, expected, finalStore: machine.store });
}

const byName = Object.fromEntries(observations.map(value => [value.name, value]));
assert.deepEqual(byName["settled-success"].native, byName["discarded-cleanup-promise"].native);
const normalizationCounterexamples = [["gate-settled", "direct-gate-settled"], ["gate-rejected", "direct-gate-rejected"]].map(([original, alternative]) => {
    const left = byName[original].native;
    const right = byName[alternative].native;
    assert.deepEqual(left.result, right.result);
    assert.notDeepEqual(left.events, right.events);
    return { original, alternative, sameOutcome: left.result, originalTrace: left.events, alternativeTrace: right.events, conclusion: "The two retained native traces have equal settled outcomes and different pulse-relative reaction ordering. Erasure is invalid under this observation contract; no universal outcome-only equivalence is proved." };
});
const negativeControls = [];
function rejects(name, fn, input) {
    let rejected = false;
    try { inspected.runJson("src/scheduling/scheduling.ts", fn, JSON.stringify(input)); }
    catch (error) { assert.equal(error.code, "DATA_DOMAIN"); negativeControls.push({ name, function: fn, input, code: error.code, error: error.message }); rejected = true; }
    assert.equal(rejected, true);
}
const unknownMode = structuredClone(scenarios[0].config);
unknownMode[0] = "unregistered-host-scheduler";
rejects("unknown-mode", "start", [unknownMode]);
const unknownCleanup = structuredClone(scenarios[0].config);
unknownCleanup[4] = { executable: "callback" };
rejects("host-callback-as-data", "start", [unknownCleanup]);
const unknownReaction = structuredClone(parityRecords[0].interpreted);
unknownReaction.jobs = ["cons", ["reaction", [["arbitrary-callback"], "outer"], ["fulfilled", "count"]], ["nil"]];
rejects("unknown-reaction-identity", "step", [unknownReaction]);
assert.equal(readFileSync(join(root, "expectations.json"), "utf8"), expectationText, "Finite expected observations stay immutable during the run");
const interfacePath = "/Users/emilbowry/SWR-worktrees/dev/app/src/shared/contracts/contracts.interfaces.ts";
const interfaceText = readFileSync(interfacePath, "utf8");
const interfaceDeclaration = interfaceText.split("\n")[4] + "\n";
assert.equal(interfaceDeclaration, "interface IAsyncPromise<T extends unknown> extends Promise<T> {}\n");
const typePath = "/Users/emilbowry/SWR-worktrees/dev/app/src/main/download/download.types.ts";
const typeText = readFileSync(typePath, "utf8");
assert.equal(hash(typeText), "6882355a4319b109d77003c0d8f59e6fb36895a7e4c7544153a42a6ccba8722d");
const report = {
    schema: "swr-promise-scheduling-witness/1",
    source: { path: sourcePath, sha256: hash(source), spans, telemetry, scaffold, scaffoldSha256: hash(scaffold), directControl, directControlSha256: hash(directControl), nativePromiseType: { path: interfacePath, fileSha256: hash(interfaceText), line: 5, text: interfaceDeclaration, sha256: hash(interfaceDeclaration) }, typeSource: { path: typePath, sha256: hash(typeText) }, scaffoldingSubstitutions: ["Erased dependency type aliases reconstructed around the exact selected runtime declarations", "Only the FTP branch executes; inert SftpClient identity and unreachable SFTP stub replace the external import", "Actual native built-in Promise used, with controlled settled/pending inputs; no custom Promise shim", "Client.downloadTo returns the supplied in-memory Promise or synchronously throws; no filesystem/network action", "Client.trackProgress logs start/stop and may synchronously throw or return an ignored pending Promise", "Reporter logs in memory and may throw at completion; original completion and increment Number arithmetic retained", "No asynchronous FTP progress callback is delivered in these fixtures", "Named entry telemetry adds synchronous nonthrowing in-memory observations; original code spans are retained separately", "QueueMicrotask pulse observer is deliberately competing observable instrumentation; setImmediate only waits for the finite queue to drain"] },
    model: { admission: inspected.result, builtImports, commands: modelCommands, parityCount: parityRecords.length, parityRecords },
    oracle: { commands: oracleCommands, retainedArtifactHashes: Object.fromEntries(["src/oracle/oracle.ts", "dist/oracle/oracle.js", "package.json", "CONFIG.pkl", "tsconfig.json", "tsconfig.build.json"].map(file => [file, hash(readFileSync(join(oracleRoot, file)))])) },
    dependencyHashes: Object.fromEntries([["cases/57-promise-scheduling/run.mjs", readFileSync(fileURLToPath(import.meta.url))], ["pure-adt-checker.mjs", readFileSync(join(here, "pure-adt-checker.mjs"))], ["pure-ts-checker.mjs", readFileSync(join(here, "pure-ts-checker.mjs"))]].map(([name, bytes]) => [name, hash(bytes)])),
    runtime: { node: process.version, versions: process.versions, executable: process.execPath, executableSha256: hash(readFileSync(process.execPath)), platform: process.platform, architecture: process.arch, flakeHashes: Object.fromEntries(["flake.nix", "flake.lock"].map(file => [file, hash(readFileSync(join(here, file)))])) },
    independentExpectations: { path: "cases/57-promise-scheduling/expectations.json", sha256: hash(expectationText), text: expectationText, immutableDuringRun: true },
    observationContract: { compared: ["Ordered source callback/setup/stop/report events", "Ordered supplied queueMicrotask pulse labels and controlled host releases", "Fulfillment versus exact finite rejection identity"], nativeOnlyAdditionalChecks: ["Original JavaScript result number for the supplied inputs", "Original completion progress counters, including mutation before reporter throws"], opaqueModelValues: "count, response, gate-tuple, complete and incremented are stage tokens. Arithmetic and report implementation are an unresolved internal handler boundary of this witness, not sanctioned external authority or final application representation.", scheduling: "One observer microtask is enqueued after construction. Each pulse appends configured release jobs before its next pulse. A finite20pulse stream and100model-job budget are supplied; pending status is not a liveness or divergence claim." },
    primitiveBasis: ["https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise.prototype.finally", "https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-newpromisereactionjob", "https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-newpromiseresolvethenablejob", "https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-performpromiseall"],
    normalizationCounterexamples,
    negativeControls,
    observations,
    claims: ["The same frozen ADT admission grammar accepts this immutable TypeScript transition source", "For15declared configurations, all retained source-interpreted and emitted transition calls agree on JSON data", "For those15fixtures in the pinned Node runtime, the finite pulse-relative observable traces agree with the compiled source-extracted native oracle and separately authored expected observations", "Returned native Promise adoption, finally restoration/adoption, and both Promise.all subscriptions have distinct FIFO jobs in this bounded machine", "The gate-to-direct-then normalization preserves the observed settled values/errors in two controls but changes legal observer ordering"],
    limitations: ["This is a manually derived, source-connected finite mechanism witness, not automatic extraction of arbitrary Promise code or an ECMAScript conformance proof", "The source checker proves only its additional admission conditions; production lint findings remain recorded independently", "Only states reachable from start under the15supplied configurations are compared with native execution; arbitrary forged machines, all inputs, callbacks and Promise graphs are not covered", "No custom thenables, Promise subclasses/species, getter effects, async contexts, browser tasks, process.nextTick, resolver races or rejection-handling timing are modeled", "The fixed graph has one producer per Promise; general first-resolution locking during thenable adoption and self-resolution are not implemented or claimed", "Closed callback tags identify this source slice; they are not a growing whitelist authorizing unknown application handlers", "Completion arithmetic, progress-state mutation and reporter implementation remain unresolved internal handlers; symbolic result tokens do not prove numeric/state equivalence", "Actual native arithmetic is checked only at prior count2, progress file count4/bytes8, and file size3, separately from scheduler parity", "Native FTP progress callbacks are registered but not invoked by these fixtures; real I/O progress/interference remains outside this witness", "Finally cleanup returns undefined in the actual source; no claim that a returned library Promise is awaited, and no rejected-discarded-Promise/unhandled-rejection case is included", "Twenty pulse labels and a100job safety budget bound these experiments; pending external inputs do not imply completion", "FIFO reaction-job observations are instrumented Node observations, not all internal native jobs or wall-clock/host-fairness behavior", "The native oracle deliberately executes mutable callbacks and Promise machinery behind inert in-memory boundaries; it is not itself admitted as pure application source", "JSON equality excludes reference identity and arbitrary contextual observations; no whole-SWR equivalence or global minimum representation claim"]
};
writeFileSync(join(here, "promise-scheduling-report.json"), JSON.stringify(report) + "\n");
console.log(JSON.stringify({ scenarios: observations.length, parity: parityRecords.length, admission: true, gate: byName["gate-settled"].native.events, directGate: byName["direct-gate-settled"].native.events }));
