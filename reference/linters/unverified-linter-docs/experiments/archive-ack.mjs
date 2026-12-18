import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectAdtProject, verifyBuiltImports } from "./pure-adt-checker.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "cases/54-archive-ack");
const oracleRoot = join(root, "oracle");
const sourcePath = "/Users/emilbowry/SWR-worktrees/dev/app/src/main/export/export.ts";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const source = readFileSync(sourcePath, "utf8");
const sourceSha256 = hash(source);
assert.equal(sourceSha256, "9790827b2065a8192ccc3ae8252cd54119b1e6310b4426f3575c7e1db45529b4", "SWR source changed; inspect new source before updating the oracle");
const dependencyNames = ["archive-ack.mjs", "pure-adt-checker.mjs", "pure-ts-checker.mjs"];
const dependencyHashes = Object.fromEntries(dependencyNames.map((file) => [file, hash(readFileSync(join(here, file)))]));
const fixedTime = "2026-01-02T03:04:05.000Z";
const spans = [];
function span(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.ok(start >= 0 && end > start);
    const text = source.slice(start, end).trimEnd() + "\n";
    spans.push({ startLine: source.slice(0, start).split("\n").length,
        endLine: source.slice(0, start + text.length).split("\n").length - 1,
        sha256: hash(text), text });
    return text;
}
const declarations = span("const FLAGS =", "const zipDate =");
const zipDate = span("const zipDate =", "const zip =");
const rawZip = span("const zip =", "const filesIn =");
const archiveEntries = span("const archiveEntries =", "const exportArchive =");
function instrument(text, before, after) {
    assert.equal(text.split(before).length, 2, "Instrumentation anchor must be unique");
    return text.replace(before, after);
}
let instrumentedZip = instrument(rawZip,
    '        entry.recorded(Number(bytes), hash.digest("hex"));',
    '        observe("compression-complete", entry.name);\n        entry.recorded(Number(bytes), hash.digest("hex"));');
instrumentedZip = instrument(instrumentedZip,
    "        directory.push(central);",
    '        directory.push(central);\n        observe("central-built", entry.name);');
const scaffold = `import { createHash } from "node:crypto";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { crc32, createDeflateRaw as nativeDeflate } from "node:zlib";
type TCollectionRun = {
    id: string; device: [string, string, string]; status: string;
    result: [true, string] | [false, string, string, string];
    startedAt: string; finishedAt: string | null; elapsedSeconds: number;
};
type TFixture = { root: string; relative: string; text: string; fail: boolean };
type TConfiguration = { files: TFixture[]; compressionFailure: boolean };
let fixture: TConfiguration = { files: [], compressionFailure: false };
let observe: (kind: string, id: string) => void = () => {};
const configure = (value: TConfiguration, observer: typeof observe) => {
    fixture = value; observe = observer;
};
const Date = class extends globalThis.Date {
    constructor(value?: string | number) { super(value ?? ${JSON.stringify(fixedTime)}); }
    static now() { return globalThis.Date.parse(${JSON.stringify(fixedTime)}); }
};
const filesIn = async function* (root: string): AsyncGenerator<string> {
    for (const file of fixture.files) if (file.root === root) yield file.relative;
};
const fileContents = async function* (filename: string): AsyncGenerator<Buffer> {
    const file = fixture.files.find(value => path.join(value.root, value.relative) === filename);
    if (!file) throw new Error("fixture-missing-file");
    yield Buffer.from(file.text, "utf8");
    if (file.fail) throw new Error("fixture-content-failure");
};
const createDeflateRaw = () => fixture.compressionFailure
    ? new Transform({ transform(_chunk, _encoding, callback) {
        callback(new Error("fixture-compression-failure"));
    } })
    : nativeDeflate();
`;
const oracleSource = scaffold + "\n" + declarations + "\n" + zipDate + "\n" + instrumentedZip + "\n" + archiveEntries + "\nexport { configure, zip, archiveEntries };\n";
mkdirSync(join(oracleRoot, "src/oracle"), { recursive: true });
writeFileSync(join(oracleRoot, "src/oracle/oracle.ts"), oracleSource);
const command = (directory, name) => {
    const output = spawnSync(name, [], { cwd: directory, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    return { directory: relative(here, directory), command: name, exitCode: output.status, signal: output.signal, stdout: output.stdout, stderr: output.stderr };
};
const modelCommands = ["check", "build", "lint"].map((name) => command(root, name));
const oracleCommands = ["check", "build", "lint"].map((name) => command(oracleRoot, name));
for (const gate of [...modelCommands.slice(0, 2), ...oracleCommands.slice(0, 2)]) assert.equal(gate.exitCode, 0, `${gate.command}: ${gate.stdout}\n${gate.stderr}`);
const checked = inspectAdtProject(root);
assert.equal(checked.result.accepted, true, JSON.stringify(checked.result.issues));
const modelBuiltImports = verifyBuiltImports(root, checked.result);
const model = await import(pathToFileURL(join(root, "dist/archive/archive.js")).href);
const oracle = await import(pathToFileURL(join(oracleRoot, "dist/oracle/oracle.js")).href);
let parityCount = 0;
const parityRecords = [];
function apply(name, args) {
    const interpreted = checked.runJson("src/archive/archive.ts", name, JSON.stringify(args));
    const built = model[name](...interpreted.input);
    assert.deepEqual(built, interpreted.output);
    parityCount += 1;
    parityRecords.push({
        call: parityCount,
        function: name,
        input: interpreted.input,
        interpreted: interpreted.output,
        emitted: built,
        steps: interpreted.steps,
        branchTrace: interpreted.branchTrace,
    });
    return interpreted.output;
}
const filesArray = (list) => list[0] === "nil" ? [] : [list[1], ...filesArray(list[2])];
const runs = [
    { id: "r1", device: ["dev1", "Alpha Unit", "sftp"], status: "success", result: [true, "/fixture/r1"], startedAt: fixedTime, finishedAt: fixedTime, elapsedSeconds: 1 },
    { id: "r2", device: ["dev2", "Failed", "ssh"], status: "failed", result: [false, "", "", "unavailable"], startedAt: fixedTime, finishedAt: fixedTime, elapsedSeconds: 2 },
    { id: "r3", device: ["dev3", "Beta", "sftp"], status: "success", result: [true, "/fixture/r3"], startedAt: fixedTime, finishedAt: fixedTime, elapsedSeconds: 3 },
];
const fixtures = [
    { root: "/fixture/r1", relative: "a.txt", text: "alpha\n", fail: false, entryId: "Alpha_Unit_r1/logs/a.txt", owner: "r1" },
    { root: "/fixture/r1", relative: "b.txt", text: "βeta\n", fail: false, entryId: "Alpha_Unit_r1/logs/b.txt", owner: "r1" },
    { root: "/fixture/r3", relative: "c.txt", text: "gamma\n", fail: false, entryId: "Beta_r3/logs/c.txt", owner: "r3" },
];
const expectedFiles = new Map(fixtures.map((file) => [file.entryId, {
    owner: file.owner, bytes: Buffer.byteLength(file.text, "utf8"), digest: hash(Buffer.from(file.text, "utf8")),
}]));
function expectedManifest(records, sourceRuns = runs) {
    return {
        schema: "swr.collection-export/1", createdAt: fixedTime, hashAlgorithm: "sha256",
        collections: sourceRuns.map((run) => ({
            id: run.id, device: run.device[1], protocol: run.device[2], status: run.status,
            startedAt: run.startedAt, finishedAt: run.finishedAt, elapsedSeconds: run.elapsedSeconds,
            error: run.result[0] === false ? run.result[3] : null,
            files: records.filter((record) => record[0] === run.id).map((record) => ({ path: record[1], bytes: record[2], sha256: record[3] })),
        })),
    };
}
async function runOracle(scenario) {
    const events = [];
    let current = "";
    let outputPhase = "none";
    let compressedCount = 0;
    let manifestText = "";
    let error = null;
    let cancelled = false;
    const event = (kind, id, rest = {}) => {
        events.push({ kind, id, ...rest });
        if (kind === "entry") { current = id; outputPhase = "header"; }
        if (kind === "compression-complete") outputPhase = "descriptor";
    };
    oracle.configure({ files: fixtures.map((file, index) => ({ ...file, fail: scenario.contentFailure && index === 0 })), compressionFailure: Boolean(scenario.compressionFailure) }, event);
    const observed = async function* () {
        for await (const entry of oracle.archiveEntries(runs)) {
            event("entry", entry.name);
            yield {
                ...entry,
                contents: (async function* () {
                    for await (const chunk of entry.contents) {
                        if (entry.name === "manifest.json") manifestText += chunk.toString("utf8");
                        yield chunk;
                    }
                })(),
                recorded: (bytes, digest) => {
                    const returned = entry.recorded(bytes, digest);
                    event("record-file", entry.name, { bytes, digest });
                    return returned;
                },
            };
            event("owner-resume", entry.name);
        }
    };
    const iterator = oracle.zip(observed());
    try {
        while (true) {
            const next = await iterator.next();
            if (next.done) { event("done", ""); break; }
            const bytes = next.value;
            let kind;
            if (outputPhase === "header") {
                assert.equal(bytes.readUInt32LE(0), 0x04034b50);
                kind = "header"; outputPhase = "compressed";
            } else if (outputPhase === "descriptor") {
                assert.equal(bytes.readUInt32LE(0), 0x08074b50);
                kind = "descriptor"; outputPhase = "between";
            } else if (outputPhase === "compressed") {
                kind = "compressed";
                if (current === fixtures[0].entryId) compressedCount += 1;
            } else if (bytes.readUInt32LE(0) === 0x02014b50) {
                kind = "directory-output";
                current = bytes.subarray(46, 46 + bytes.readUInt16LE(28)).toString("utf8");
            } else { assert.equal(bytes.readUInt32LE(0), 0x06064b50); kind = "end-output"; }
            event(kind, current, { length: bytes.length });
            const cut = scenario.cancel === "header" && kind === "header" && current === fixtures[0].entryId
                || scenario.cancel === "last-compressed" && kind === "compressed" && current === fixtures[0].entryId && compressedCount === scenario.lastCompressed
                || scenario.cancel === "descriptor" && kind === "descriptor" && current === fixtures[0].entryId
                || scenario.cancel === "second-header" && kind === "header" && current === fixtures[1].entryId;
            if (cut) { await iterator.return(); cancelled = true; event("cancel", current); break; }
        }
    } catch (caught) { error = caught.message; event("failure", current, { error }); }
    return { events, manifestText, compressedCount, error, cancelled };
}
function compareProtocol(observed) {
    let state = ["ready", ["nil"]];
    let expectedManifestValue = null;
    let manifestPrimitive = null;
    const transitions = [];
    const records = [];
    for (const event of observed.events) {
        const before = state;
        if (event.kind === "entry") {
            if (event.id === "manifest.json") {
                expectedManifestValue = expectedManifest(filesArray(apply("filesOf", [state])));
                const text = JSON.stringify(expectedManifestValue, null, 2) + "\n";
                manifestPrimitive = { bytes: Buffer.byteLength(text), digest: hash(Buffer.from(text)) };
            }
            const entry = event.id === "manifest.json" ? ["manifest", "", event.id] : ["file", expectedFiles.get(event.id).owner, event.id];
            state = apply("offer", [state, entry]);
        } else if (event.kind === "compression-complete") state = apply("finishContents", [state]);
        else if (event.kind === "record-file") {
            const expected = event.id === "manifest.json" ? manifestPrimitive : expectedFiles.get(event.id);
            assert.equal(event.bytes, expected.bytes, "Byte count must agree with independent fixture bytes");
            assert.equal(event.digest, expected.digest, "Digest must agree with independent fixture bytes");
            const accepted = apply("recordFile", [state, [event.id, expected.bytes, expected.digest]]);
            assert.equal(accepted[0], "accepted");
            state = accepted[1];
            if (event.id !== "manifest.json") records.push([expected.owner, event.id, expected.bytes, expected.digest]);
        } else if (event.kind === "descriptor") state = apply("emitDescriptor", [state]);
        else if (event.kind === "central-built") state = apply("buildCentral", [state]);
        else if (event.kind === "owner-resume") state = apply("resumeOwner", [state]);
        else if (event.kind === "cancel") {
            const terminal = apply("cancel", [state]);
            assert.deepEqual(filesArray(terminal[1]), records);
            transitions.push({ event, before, after: terminal });
            continue;
        } else if (event.kind === "failure") {
            const terminal = apply("fail", [state, event.error]);
            assert.deepEqual(filesArray(terminal[2]), records);
            transitions.push({ event, before, after: terminal });
            continue;
        }
        assert.deepEqual(filesArray(apply("filesOf", [state])), records);
        transitions.push({ event, before, after: state });
    }
    if (observed.manifestText) assert.deepEqual(JSON.parse(observed.manifestText), expectedManifestValue);
    return { finalLiveState: state, records, manifest: expectedManifestValue, transitions };
}
const baseline = await runOracle({ name: "normal" });
assert.equal(baseline.error, null);
assert.ok(baseline.compressedCount > 0);
const scenarios = [
    { name: "normal", observed: baseline },
];
for (const scenario of [
    { name: "content-failure", contentFailure: true },
    { name: "compression-failure", compressionFailure: true },
    { name: "cancel-at-header", cancel: "header" },
    { name: "cancel-on-last-compressed-yield", cancel: "last-compressed", lastCompressed: baseline.compressedCount },
    { name: "cancel-at-descriptor", cancel: "descriptor" },
    { name: "cancel-at-second-header", cancel: "second-header" },
]) scenarios.push({ name: scenario.name, options: scenario, observed: await runOracle(scenario) });
for (const scenario of scenarios) {
    scenario.model = compareProtocol(scenario.observed);
    const expectedCount = scenario.name === "normal" ? fixtures.length : ["cancel-at-descriptor", "cancel-at-second-header"].includes(scenario.name) ? 1 : 0;
    assert.equal(scenario.model.records.length, expectedCount);
    if (scenario.name !== "normal") assert.equal(scenario.observed.manifestText, "");
    if (scenario.name === "content-failure") assert.equal(scenario.observed.error, "fixture-content-failure");
    else if (scenario.name === "compression-failure") assert.equal(scenario.observed.error, "fixture-compression-failure");
    else assert.equal(scenario.observed.error, null);
    assert.equal(scenario.observed.cancelled, scenario.name.startsWith("cancel-"));
    if (scenario.name === "cancel-on-last-compressed-yield") assert.equal(scenario.observed.compressedCount, baseline.compressedCount);
}
assert.deepEqual(baseline.events.filter((event) => event.kind === "directory-output").map((event) => event.id), [...fixtures.map((file) => file.entryId), "manifest.json"]);
const contents = apply("offer", [["ready", ["nil"]], ["file", "r1", fixtures[0].entryId]]);
const measured = apply("finishContents", [contents]);
const first = expectedFiles.get(fixtures[0].entryId);
const ack = [fixtures[0].entryId, first.bytes, first.digest];
const recorded = apply("recordFile", [measured, ack])[1];
const wrongId = apply("recordFile", [measured, ["wrong-entry", first.bytes, first.digest]]);
assert.equal(wrongId[0], "wrong-entry");
const rejects = (name, args) => assert.throws(() => checked.runJson("src/archive/archive.ts", name, JSON.stringify(args)), (error) => error.code === "DATA_DOMAIN");
rejects("recordFile", [contents, ack]);
rejects("recordFile", [recorded, ack]);
rejects("offer", [recorded, ["file", "r1", fixtures[1].entryId]]);
rejects("offer", [apply("emitDescriptor", [recorded]), ["file", "r1", fixtures[1].entryId]]);
assert.deepEqual(apply("recordFile", [measured, ack])[1], recorded, "Old immutable states remain reusable: no linear ownership claim");

// Direct legacy consumers can retain/repeat the callback, including after the
// owner has moved on to another run. This behavior is outside closed zip use.
oracle.configure({ files: [fixtures[0], fixtures[2]], compressionFailure: false }, () => {});
const legacyOwner = oracle.archiveEntries([runs[0], runs[2]]);
const oldEntry = (await legacyOwner.next()).value;
oldEntry.recorded(1, "before-resume");
const laterEntry = (await legacyOwner.next()).value;
oldEntry.recorded(2, "after-resume");
laterEntry.recorded(3, "other-run");
const manifestEntry = (await legacyOwner.next()).value;
let escapedManifest = "";
for await (const chunk of manifestEntry.contents) escapedManifest += chunk.toString("utf8");
const legacyManifest = JSON.parse(escapedManifest);
assert.deepEqual(legacyManifest.collections[0].files.map((file) => file.sha256), ["before-resume", "after-resume"]);
assert.deepEqual(legacyManifest.collections[1].files.map((file) => file.sha256), ["other-run"]);
await legacyOwner.return();
for (const [file, before] of Object.entries(dependencyHashes)) assert.equal(hash(readFileSync(join(here, file))), before, `Dependency changed: ${file}`);
assert.equal(hash(readFileSync(sourcePath)), sourceSha256);
for (const item of checked.result.sourceHashes) assert.equal(hash(readFileSync(join(root, item.file))), item.sha256);
const output = {
    schemaVersion: 1, command: "nix develop path:. --command node archive-ack.mjs", nodeVersion: process.version,
    dependencyHashes,
    source: { path: sourcePath, sha256: sourceSha256, spans },
    oracle: { sourceSha256: hash(oracleSource), compiledSha256: hash(readFileSync(join(oracleRoot, "dist/oracle/oracle.js"))), commands: oracleCommands,
        retainedArtifactHashes: ["src/oracle/oracle.ts", "dist/oracle/oracle.js", "CONFIG.pkl", "package.json", "tsconfig.json", "tsconfig.build.json"]
            .map((file) => ({ file, sha256: hash(readFileSync(join(oracleRoot, file))) })),
        substitutions: [
            "Original zipDate, zip, archiveEntries, constants and entry/file types are retained from exact source spans.",
            "The surrounding TCollectionRun import is replaced by the fields those spans access; input values come from explicit fixture runs.",
            "Filesystem enumeration and file contents are replaced by ordered in-memory fixtures, including a controlled content failure; original filesIn/fileContents filesystem code is not included or executed.",
            "Date construction and Date.now use one explicit fixed timestamp.",
            "Normal compression/hash/CRC/Buffer operations use Node's real in-memory primitives. The compression-failure case substitutes a Transform that reports a controlled error.",
            "Two observational calls are inserted: immediately before recorded, after compressed iteration ends; and immediately after directory.push(central). Source anchors are checked unique.",
            "An outer entry wrapper delegates recorded first and then logs its completed call; it logs producer resumption after yield and copies manifest bytes without changing them.",
            "ZIP output classification follows instrumented phase and checks signatures; cancellation is explicit iterator.return at a specified yielded output.",
        ] },
    model: { commands: modelCommands, admission: checked.result, builtImports: modelBuiltImports,
        interpretedCompiledParityCalls: parityCount, parityRecords },
    fixtures: { runs, files: fixtures, primitiveExpectations: Object.fromEntries(expectedFiles), fixedTime,
        clockBoundary: { epochMilliseconds: Date.parse(fixedTime), processTimeZone: process.env.TZ ?? null,
            sourceDateFields: "zipDate uses UTC getters; manifest uses toISOString. Fixed explicit UTC instants remove local timezone dependence from these source observations." } },
    scenarios,
    restrictions: { wrongEntryRejected: wrongId, earlyAckRejected: true, repeatedCurrentStateAckRejected: true,
        nextEntryBeforeCentralRejected: true, oldImmutableStateCanBeReplayed: true,
        legacyEscapingCallbacks: { manifest: legacyManifest, repeatsAfterOwnerResumeObserved: true } },
    claims: [
        "The actual source's recorded call occurs after compressed iteration completes, before descriptor yield. Pure stage types retain that order and require central construction before owner resumption/next entry.",
        "The pure model appends an explicit RecordFile acknowledgement to an immutable owner-indexed record list; manifest acknowledgement changes no file record.",
        "Expected file byte counts and digests are computed independently from fixture UTF-8 contents, not copied from oracle acknowledgement values. Manifest bytes are independently reconstructed from model records and fixed metadata.",
        "Normal final manifest contents, run/file order, and directory output order agree. Failure and cancellation prefixes preserve whether acknowledgement has happened; cancellation on the final observed compressed yield still has no acknowledgement.",
        "All model transitions execute both the admitted ADT interpreter and the compiled TypeScript against the same freshly decoded data.",
    ],
    limits: [
        "The equivalence scope is the closed source composition zip(archiveEntries(runs)) under the finite fixtures and primitive contracts. Arbitrary consumers of archiveEntries may repeat retained callbacks, as the explicit legacy probe demonstrates.",
        "Once-only is per threaded protocol path. Structural TypeScript has no linear ownership: a retained immutable pre-ack state can be replayed/forked. The model does not claim to prevent that globally.",
        "The model receives completion and primitive results as explicit data. It does not reimplement ZIP bytes, hashing, compression, Node stream scheduling, or filesystem traversal.",
        "Node streams may prefetch contents. No one-source-chunk-per-consumer-next relation is assumed or proved; cancellation cuts are at observed outer yields.",
        "File byte counts in these fixtures are safe integers. This does not prove precision for the legacy Number(bytes) conversion on enormous archives.",
        "The observer wrappers/instrumentation are trusted nonthrowing telemetry, and the compiler/ADT checker/runtime remain trusted. No unrestricted JavaScript observational-equivalence theorem is claimed.",
        "No original filesystem or network operations run. Runner filesystem use is limited to reading sources and writing/building research artifacts.",
        "Production lint is recorded separately from ADT admission and compilation; no rule is suppressed or changed.",
    ],
};
writeFileSync(join(here, "archive-ack.json"), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify({ scenarios: scenarios.length, parityCalls: parityCount, modelAdmitted: checked.result.accepted,
    modelLint: modelCommands[2].exitCode, oracleLint: oracleCommands[2].exitCode, sourceSha256: dependencyHashes["archive-ack.mjs"] }));
