import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { analyzeSourceFlow } from "../source-flow-preservation.mjs";
import { lowerPrivateRegions } from "../pure-region-lowering.mjs";
import { inspectNumberProject, verifyBuiltImports } from "../pure-adt-number.mjs";
import { inspectStateSourceProject } from "../pure-state-source.mjs";
import { stringifyWire, encodeWire } from "../pure-number-wire.mjs";

const hash = value => createHash("sha256").update(value).digest("hex");
const prelude = "type TCell = [number];\ntype TProbe = (...args: TCell) => number;\n";
const fixtures = [
    { name: "alias-write", source: prelude + "const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; const alias: TCell = cell; alias[0] += 1; return cell[0]; };\nexport { probe };\n", expected: 4 },
    { name: "fresh-copy", source: prelude + "const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; const alias: TCell = [cell[0]]; alias[0] += 1; return cell[0]; };\nexport { probe };\n", expected: 3 },
    { name: "compound-old-before-rhs", source: prelude + "const probe: TProbe = (...args) => { const cell: TCell = [args[0]]; cell[0] += (cell[0] = 2); return cell[0]; };\nexport { probe };\n", expected: 5 },
    { name: "shared-return", source: "type TCell = [number];\ntype TPair = [TCell, TCell];\ntype TProbe = (...args: TCell) => TPair;\nconst probe: TProbe = (...args) => { const cell: TCell = [args[0]]; cell[0] += 1; return [cell, cell]; };\nexport { probe };\n", expected: [[4], [4]], sharing: true },
    { name: "identity-observed", source: "type TCell = [number];\ntype TProbe = (...args: TCell) => boolean;\nconst probe: TProbe = (...args) => { const cell: TCell = [args[0]]; const other: TCell = [args[0]]; return cell === other; };\nexport { probe };\n", refused: "OBSERVABLE_IDENTITY" },
    { name: "public-write", source: "type TCell = [number];\ntype TInput = [TCell];\ntype TProbe = (...args: TInput) => number;\nconst probe: TProbe = (...args) => { args[0][0] += 1; return args[0][0]; };\nexport { probe };\n", refused: "PUBLIC_WRITE" },
    { name: "external-call", source: "type TCall = () => number;\ntype TInput = [TCall];\ntype TProbe = (...args: TInput) => number;\nconst probe: TProbe = (...args) => args[0]();\nexport { probe };\n", refused: "PRESERVATION_UNKNOWN" },
    { name: "escaping-closure", source: "type TCell = [number];\ntype TCall = (...args: []) => number;\ntype TProbe = (...args: TCell) => TCall;\nconst probe: TProbe = (...args) => { const cell: TCell = [args[0]]; return (...empty) => cell[0]; };\nexport { probe };\n", refused: "PRESERVATION_UNKNOWN" }
    ,{ name: "conditional-private-write", source: "type TCell = [number];\ntype TInput = [boolean];\ntype TProbe = (...args: TInput) => number;\nconst probe: TProbe = (...args) => { const cell: TCell = [0]; const chosen: number = args[0] ? (cell[0] = 1) : (cell[0] = 2); return cell[0]; };\nexport { probe };\n", refused: "EXPRESSION_BRANCH" }
];
function configure(directory, source, generated = null) {
    mkdirSync(join(directory, "src", generated ? "region" : "probe"), { recursive: true });
    writeFileSync(join(directory, "CONFIG.pkl"), 'amends "modulepath:/CONFIG.types.pkl"\n\nname = "region-control"\nversion = "1.0.0"\n`project-type` = "node"\n');
    writeFileSync(join(directory, "package.json"), '{"private":true,"type":"module"}\n');
    if (generated) {
        writeFileSync(join(directory, "src/region/region.ts"), generated.codeText);
        writeFileSync(join(directory, "src/region/region.types.ts"), generated.typesText);
    } else writeFileSync(join(directory, "src/probe/probe.ts"), source);
}
function gates(directory, commands) {
    return commands.map(command => {
        const result = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
        return { command, exitCode: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr };
    });
}
export async function runControls(folder, root, baseline) {
    const results = [];
    const sourceEvidence = (directory, certificate) => {
        const file = join(directory, "certificate.json");
        writeFileSync(file, JSON.stringify(certificate, null, 2) + "\n");
        const identities = certificate.payload.metadata.payload.identities;
        const inspected = inspectStateSourceProject(directory);
        assert.equal(inspected.result.accepted, true);
        return { directory: relative(root, directory), sourceHashes: identities.sourceHashes,
            configurationHashes: identities.configurationHashes,
            certificateSha256: certificate.certificateSha256,
            certificate: { file: relative(root, file), sha256: hash(readFileSync(file)) },
            buildVerification: inspected.verifyBuiltImports() };
    };
    for (const fixture of fixtures) {
        const sourceDirectory = join(folder, "controls", fixture.name, "source"), generatedDirectory = join(folder, "controls", fixture.name, "generated");
        configure(sourceDirectory, fixture.source);
        const sourceGates = gates(sourceDirectory, ["check", "build"]);
        for (const gate of sourceGates) assert.equal(gate.exitCode, 0, `${fixture.name} ${gate.command}: ${gate.stdout}${gate.stderr}`);
        const certificate = analyzeSourceFlow(sourceDirectory, { entry: { code: 0 } });
        const retainedSource = sourceEvidence(sourceDirectory, certificate);
        let output, rejection;
        try { output = await lowerPrivateRegions(sourceDirectory, [certificate], [0]); }
        catch (error) { rejection = { code: error.code ?? "INTEGRITY_REJECTION", detail: error.message }; }
        if (fixture.refused) {
            assert.equal(rejection?.code, fixture.refused, `${fixture.name}: ${JSON.stringify(rejection)}`);
            results.push({ name: fixture.name, sourceSha256: hash(fixture.source), sourceGates, sourceEvidence: retainedSource, certificateStatus: certificate.payload.status, rejected: rejection });
            continue;
        }
        assert.ok(output, JSON.stringify(rejection));
        configure(generatedDirectory, null, output);
        const generatedGates = gates(generatedDirectory, ["check", "build", "lint"]);
        assert.equal(generatedGates[0].exitCode, 0, generatedGates[0].stdout);
        assert.equal(generatedGates[1].exitCode, 0, generatedGates[1].stdout);
        const pure = inspectNumberProject(generatedDirectory);
        assert.equal(pure.result.accepted, true, JSON.stringify(pure.result.issues));
        const build = verifyBuiltImports(generatedDirectory, pure.result);
        const native = await import(pathToFileURL(join(sourceDirectory, "dist/probe/probe.js")).href + `?${hash(fixture.source)}`);
        const generated = await import(pathToFileURL(join(generatedDirectory, "dist/region/region.js")).href + `?${output.outputSha256}`);
        const nativeValue = native.probe(3), generatedValue = generated.code0(3), interpreted = pure.runWireJson("src/region/region.ts", "code0", stringifyWire([3]));
        assert.deepEqual(nativeValue, fixture.expected); assert.deepEqual(generatedValue, fixture.expected); assert.deepEqual(interpreted.output, fixture.expected);
        if (fixture.sharing) { assert.equal(nativeValue[0], nativeValue[1]); assert.equal(generatedValue[0], generatedValue[1]); assert.notEqual(generatedValue, generated.code0(3)); }
        results.push({ name: fixture.name, sourceSha256: hash(fixture.source), sourceGates, sourceEvidence: retainedSource, generatedGates, certificateStatus: certificate.payload.status,
            compilerSourceCoverage: output.sourceCoverage, pureAdmission: pure.result, build,
            generatedSources: { codeSha256: hash(output.codeText), typesSha256: hash(output.typesText) },
            nativeWire: encodeWire(nativeValue), generatedWire: encodeWire(generatedValue), interpretedWire: interpreted.outputWire,
            expectedWire: encodeWire(fixture.expected), sharingChecked: Boolean(fixture.sharing), regions: output.regions, maps: output.maps });
    }
    const actualSource = readFileSync(join(root, "cases/59-progress-state/migration/src/oracle/oracle.ts"), "utf8");
    for (const variant of [
        { name: "renamed-owned-helpers", source: actualSource.replaceAll("speedOf", "velocityFrom").replaceAll("progressOf", "snapshotFrom").replaceAll("progressDue", "reportNeeded"), same: true },
        { name: "changed-source-constant", source: actualSource.replace("MILLISECONDS_PER_SECOND = 1000", "MILLISECONDS_PER_SECOND = 1001"), same: false }
    ]) {
        const directory = join(folder, "controls", variant.name, "source"); configure(directory, variant.source);
        const sourceGates = gates(directory, ["check", "build"]);
        for (const gate of sourceGates) assert.equal(gate.exitCode, 0, gate.stdout);
        const certificates = [0, 1, 2].map(code => analyzeSourceFlow(directory, { entry: { code } }));
        const retainedSource = sourceEvidence(directory, certificates[0]);
        const output = await lowerPrivateRegions(directory, certificates, [0, 1, 2]);
        assert.equal(output.codeText === baseline.codeText, variant.same);
        if (!variant.same) { assert.ok(output.codeText.includes("* 1001")); assert.ok(output.codeText.includes("/ 1001")); }
        results.push({ name: variant.name, sourceSha256: hash(variant.source), sourceGates, sourceEvidence: retainedSource, certificateStatuses: certificates.map(item => item.payload.status),
            sameGeneratedCode: output.codeText === baseline.codeText, sourceConstantPropagates: variant.same ? null : true, outputSha256: output.outputSha256,
            sourceIRSha256: output.source.irSha256, exactPrivateWriteJoin: output.sourceCoverage.exactWriteJoin });
    }
    return results;
}
