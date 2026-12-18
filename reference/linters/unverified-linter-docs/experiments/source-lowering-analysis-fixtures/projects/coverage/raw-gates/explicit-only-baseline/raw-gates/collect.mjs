import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectStateSourceProject } from "../../../../pure-state-source.mjs";
import { stringifyWire } from "../../../../pure-number-wire.mjs";

const collector = fileURLToPath(import.meta.url);
const project = resolve(dirname(collector), "..");
const experiments = resolve(project, "../../..");
const sha256 = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const hashFile = file => ({ file: relative(project, file), sha256: sha256(file) });
const walk = directory => existsSync(directory) ? readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name)]) : [];
const sourceHashes = walk(join(project, "src")).filter(file => file.endsWith(".ts")).sort().map(hashFile);
const originalConfiguration = ["CONFIG.pkl", "package.json"].map(file => hashFile(join(project, file)));
const commands = [];
for (const command of ["check", "build", "lint"]) {
    const commandPath = process.env.PATH.split(":").map(directory => join(directory, command)).find(file => existsSync(file) && statSync(file).isFile());
    assert.ok(commandPath, `Official ${command} is unavailable`);
    const startedAt = new Date().toISOString();
    const run = spawnSync(command, [], { cwd: project, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    const streams = {};
    for (const stream of ["stdout", "stderr"]) {
        const file = join(project, "raw-gates", `${command}.${stream}.txt`);
        writeFileSync(file, run[stream] ?? "");
        streams[stream] = hashFile(file);
    }
    commands.push({ command, argv: [], cwd: project, commandPath, resolvedCommandPath: realpathSync(commandPath), commandSha256: sha256(commandPath), startedAt, finishedAt: new Date().toISOString(), exitCode: run.status, signal: run.signal, error: run.error ? String(run.error) : null, ...streams });
    console.log(JSON.stringify({ command, exitCode: run.status, signal: run.signal }));
}
for (const row of [...sourceHashes, ...originalConfiguration]) assert.equal(sha256(join(project, row.file)), row.sha256, `Input changed during gates: ${row.file}`);
const migration = inspectStateSourceProject(project);
assert.equal(migration.result.accepted, true, JSON.stringify(migration.result.issues));
const admissionFile = join(project, "admission.json");
const irFile = join(project, "ir.wire.json");
writeFileSync(admissionFile, JSON.stringify(migration.result, null, 2) + "\n");
writeFileSync(irFile, stringifyWire(migration.ir));
assert.equal(sha256(irFile), migration.result.irSha256);
const report = {
    schemaVersion: 1,
    recordedAt: new Date().toISOString(),
    nodeVersion: process.version,
    collector: hashFile(collector),
    environment: ["flake.nix", "flake.lock"].map(file => hashFile(join(experiments, file))),
    commands,
    sourceHashes,
    configurationHashes: ["CONFIG.pkl", "package.json", "tsconfig.json", "tsconfig.build.json"].filter(file => existsSync(join(project, file))).map(file => hashFile(join(project, file))),
    emittedFiles: walk(join(project, "dist")).sort().map(hashFile),
    migrationArtifacts: { admission: hashFile(admissionFile), ir: hashFile(irFile), irSha256: migration.result.irSha256 },
    sourceUnchanged: true,
    sourceExecuted: false,
    scope: "Official source check, build, and full production lint are retained independently. No source function, emitted JavaScript, or source interpreter was executed. This is a structural-lowering coverage control; production compliance is not assumed.",
};
writeFileSync(join(project, "gates.json"), JSON.stringify(report, null, 2) + "\n");
