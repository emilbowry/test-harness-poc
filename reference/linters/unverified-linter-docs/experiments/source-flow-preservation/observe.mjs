import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inspectStateSourceProject } from "../pure-state-source.mjs";
import { verifyFlowCertificate } from "../source-flow-preservation.mjs";
import { numberAtom } from "../pure-number-wire.mjs";
import { domainWitness, instantiateInputCase } from "./domain.mjs";

const here = dirname(fileURLToPath(import.meta.url)), experiments = dirname(here);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const fileHash = file => hash(readFileSync(file));
const loaded = ["source-flow-preservation/observe.mjs", "source-flow-preservation/domain.mjs", "source-flow-preservation.mjs", "pure-state-source.mjs", "pure-ts-checker.mjs", "pure-number-wire.mjs"].map(file => ({ file: join(experiments, file), sha256: fileHash(join(experiments, file)) }));
let invocation = 0;
const freeze = value => { if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
class ObservationUnsupported extends Error { constructor(message) { super(message); this.code = "UNSUPPORTED_OBSERVATION"; } }
const unsupported = message => { throw new ObservationUnsupported(message); };
const files = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item => item.isDirectory() ? files(join(directory, item.name)) : [join(directory, item.name)]).sort();
const within = (root, file) => file.startsWith(`${root}/`);
const identitiesUnchanged = identities => identities.forEach(item => assert.equal(fileHash(item.file), item.sha256, `Pinned file changed: ${item.file}`));

function exactModelScalar(value) {
    if (value?.kind !== "scalar" || !["literal", "null", "undefined"].includes(value.domain?.kind)) unsupported("Model observation requires an exact scalar literal, null or undefined");
    return domainWitness(value.domain);
}
function scalarAtom(value) {
    if (value === undefined) return { tag: "undefined" };
    if (value === null) return { tag: "null" };
    if (typeof value === "number") return { tag: "number", atom: numberAtom(value) };
    if (["string", "boolean"].includes(typeof value)) return { tag: typeof value, value };
    unsupported("Observation supports only fixed plain tuples and primitive scalars");
}

// Input identities remain labelled even if a write detaches them from the
// returned graph. A caller may retain an alias to any original nested cell.
function canonicalGraph(argumentValues, result, originalInputs, inspect) {
    const cells = [], seen = new Map(), origins = new Map(originalInputs.map(item => [item.value, item.location]));
    let fresh = 0, visits = 0;
    function value(item, depth = 0) {
        if (++visits > 100000 || depth > 256) unsupported("Observation graph exceeded its explicit resource bounds");
        const node = inspect(item);
        if (node.kind === "scalar") return scalarAtom(node.value);
        const key = node.identity;
        if (seen.has(key)) return { ref: seen.get(key) };
        const inputLocation = origins.get(key), id = inputLocation === undefined ? `fresh:${fresh++}` : `input:${inputLocation}`;
        seen.set(key, id);
        const cell = { id, inputLocation: inputLocation ?? null, items: [] };
        cells.push(cell); cell.items = node.items.map(child => value(child, depth + 1));
        return { ref: id };
    }
    const roots = { arguments: argumentValues.map(item => value(item)), result: value(result),
        originalInputCells: originalInputs.map(item => ({ location: item.location, value: value(item.value) })) };
    return { roots, cells };
}

function nativeGraph(args, result, originalInputs) {
    return canonicalGraph(args, result, originalInputs, item => {
        if (!Array.isArray(item)) return { kind: "scalar", value: item };
        if (Object.getPrototypeOf(item) !== Array.prototype || Object.getOwnPropertySymbols(item).length) unsupported("Native array is outside the plain tuple observation algebra");
        const descriptors = Object.getOwnPropertyDescriptors(item), length = descriptors.length?.value;
        if (!Number.isSafeInteger(length) || length < 0 || length > 100000) unsupported("Native tuple length is outside observation bounds");
        const keys = Object.keys(descriptors).filter(key => key !== "length");
        if (keys.length !== length || keys.some((key, index) => key !== String(index))) unsupported("Native array has holes or extra fields");
        const items = keys.map(key => {
            if (!Object.hasOwn(descriptors[key], "value") || !descriptors[key].enumerable) unsupported("Native tuple has an accessor or hidden field");
            return descriptors[key].value;
        });
        return { kind: "cell", identity: item, items };
    });
}

function modelGraph(input, proof) {
    if (proof.outputs?.length !== 1 || proof.outputs[0].completion?.kind !== "value") unsupported("Observation requires exactly one concrete value completion");
    const output = proof.outputs[0], final = proof.states?.[output.state];
    if (!Array.isArray(final?.heap)) unsupported("Concrete proof has no final heap");
    const heap = new Map(final.heap.map(cell => [cell.location, cell]));
    if (heap.size !== final.heap.length) unsupported("Concrete proof has duplicate heap locations");
    const originalInputs = input.heap.filter(cell => cell.origin === "input").map(cell => ({ location: cell.location, value: cell.location }));
    // canonicalGraph identity keys are raw location strings in the model; wrap
    // retained-location roots so scalar strings cannot be mistaken for refs.
    const originals = originalInputs.map(item => ({ location: item.location, value: { kind: "ref", location: item.value } }));
    const referenceObjects = new Map();
    const canonicalRef = item => {
        if (item?.kind !== "ref") return item;
        if (!referenceObjects.has(item.location)) referenceObjects.set(item.location, { kind: "ref", location: item.location });
        return referenceObjects.get(item.location);
    };
    return canonicalGraph(input.args.map(canonicalRef), canonicalRef(output.completion.value), originals.map(item => ({ ...item, value: canonicalRef(item.value) })), item => {
        if (item?.kind !== "ref") return { kind: "scalar", value: exactModelScalar(item) };
        const found = heap.get(item.location);
        if (!found) unsupported(`Model reference ${item.location} has no final heap cell`);
        return { kind: "cell", identity: canonicalRef(item), items: found.items.map(canonicalRef) };
    });
}

export async function observeCounterexamples(project, certificate, gateEvidence) {
    const directory = resolve(project), relativeProject = relative(experiments, directory), p = certificate.payload;
    const observations = [], identities = { observerAndDependencies: loaded, source: [], configuration: [], emitted: [], runtime: { node: process.version, execPath: process.execPath, execSha256: fileHash(process.execPath) } };
    const premises = [
        "Only the retained official emitted JavaScript for fixed case60/61 exported probe fixtures is executed; check/build success and artifact hashes are supplied by the retained gate record.",
        "The full source-linked flow certificate is replay-verified before observation; native observations check concrete witnesses and never establish a universal entry property.",
        "The native call is synchronous and closed; plain tuple/scalar inputs have no getters, proxies, callbacks or ambient aliases into module storage.",
        "Caller argument elements, returned value and every original nested input cell share one identity graph. The temporary spread-call array is excluded from source-rest identity claims.",
    ];
    try {
        identitiesUnchanged(loaded);
        assert.equal(realpathSync(directory), directory, "Fixture project must have its canonical path");
        assert.match(relativeProject, /^cases\/(?:60-source-typing-obligations|61-flow-preservation-controls)\/fixtures\/[^/]+$/, "Observer is restricted to the fixed fixture families");
        assert.equal(p.directory, directory, "Certificate belongs to another project");
        if (p.status !== "refuted-by-concrete-source-transfer" || !p.counterexamples?.length) unsupported("Only actual refuted entries have counterexamples to observe");
        if (p.entry?.kind !== "exported-owned-code" || p.entry.export !== "src/probe/probe.ts#probe") unsupported("Observer requires the fixed owned probe export");
        assert.ok(Array.isArray(gateEvidence?.artifacts) && Array.isArray(gateEvidence?.gates), "Retained emitted artifacts and official gate results are required");
        for (const command of ["check", "build"]) {
            const records = gateEvidence.gates.filter(record => record.command === command);
            assert.equal(records.length, 1, `One official ${command} result is required`);
            assert.equal(records[0].exitCode, 0, `Official ${command} must pass`);
            assert.ok(records[0].signal === null || records[0].signal === undefined, `Official ${command} must not be signalled`);
        }
        const dist = join(directory, "dist");
        identities.emitted = gateEvidence.artifacts.map(item => {
            assert.ok(isAbsolute(item.file) && within(dist, item.file), "Emitted evidence must name an absolute file within this fixture dist");
            assert.equal(realpathSync(item.file), item.file, "Emitted artifact must have its canonical path");
            assert.match(item.sha256, /^[a-f0-9]{64}$/);
            return { file: item.file, sha256: item.sha256 };
        }).sort((a, b) => a.file.localeCompare(b.file));
        assert.equal(new Set(identities.emitted.map(item => item.file)).size, identities.emitted.length, "Duplicate emitted evidence");
        assert.deepEqual(files(dist).filter(file => file.endsWith(".js")), identities.emitted.filter(item => item.file.endsWith(".js")).map(item => item.file).sort(), "Every emitted JavaScript file must be covered by the official evidence");
        const metadata = p.metadata.payload.identities;
        identities.source = metadata.sourceHashes.map(item => ({ file: join(directory, item.file), sha256: item.sha256 }));
        identities.configuration = metadata.configurationHashes.map(item => ({ file: join(directory, item.file), sha256: item.sha256 }));
        identitiesUnchanged([...identities.source, ...identities.configuration, ...identities.emitted]);
        const verification = verifyFlowCertificate(certificate);
        assert.equal(verification.status, "verified-concrete-contract-counterexample");
        const builtImports = inspectStateSourceProject(directory).verifyBuiltImports();
        for (const item of builtImports.emittedHashes) assert.ok(identities.emitted.some(record => record.file === join(directory, item.file) && record.sha256 === item.sha256), "Verified emitted source is not pinned by official artifact evidence");
        const main = join(directory, "dist/probe/probe.js");
        assert.ok(identities.emitted.some(item => item.file === main));
        for (let index = 0; index < p.counterexamples.length; index++) {
            const witness = p.counterexamples[index];
            for (const cell of witness.concreteInput.heap) for (const value of cell.items) if (value.kind === "scalar") exactModelScalar(value);
            const expected = modelGraph(witness.concreteInput, witness.proof);
            const concrete = instantiateInputCase(witness.concreteInput), args = [...concrete.args];
            const originalInputs = witness.concreteInput.heap.filter(cell => cell.origin === "input").map(cell => ({ location: cell.location, value: concrete.heap.get(cell.location) }));
            const url = pathToFileURL(main); url.searchParams.set("flow-observation", `${certificate.certificateSha256}-${index}-${invocation++}`);
            const imported = await import(url.href);
            assert.equal(typeof imported.probe, "function", "Retained emitted probe must be callable");
            let returned, thrown = false, raised;
            try { returned = imported.probe(...args); } catch (error) { thrown = true; raised = error; }
            if (thrown) {
                let thrownValue;
                try { thrownValue = scalarAtom(raised); } catch { thrownValue = { unsupportedThrownObject: true }; }
                observations.push({ index, input: witness.input, status: "mismatch", expectedCompletion: "value", actualCompletion: "throw", thrownValue, expected });
            } else {
                const actual = nativeGraph(args, returned, originalInputs);
                observations.push({ index, input: witness.input, status: JSON.stringify(actual) === JSON.stringify(expected) ? "matched" : "mismatch",
                    expected, actual, graphSha256: { expected: hash(JSON.stringify(expected)), actual: hash(JSON.stringify(actual)) } });
            }
        }
        identitiesUnchanged([...loaded, ...identities.source, ...identities.configuration, ...identities.emitted]);
        return freeze({ status: observations.every(item => item.status === "matched") ? "observed" : "mismatch", certificateSha256: certificate.certificateSha256,
            entry: p.entry, project: directory, observations, identities, officialGates: gateEvidence.gates, builtImports, verification: { status: verification.status }, premises });
    } catch (error) {
        if (!(error instanceof ObservationUnsupported)) throw error;
        identitiesUnchanged([...loaded, ...identities.source, ...identities.configuration, ...identities.emitted]);
        return freeze({ status: "unsupported", certificateSha256: certificate.certificateSha256, project: directory, observations, identities,
            reason: error.message, premises });
    }
}
