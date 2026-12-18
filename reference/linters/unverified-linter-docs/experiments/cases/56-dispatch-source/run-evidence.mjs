import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/56-dispatch-source");
mkdirSync(out, { recursive: true });
for (const file of ["failure.json", "dispatch-results.json", "all-traces.json", "admission-calls.jsonl",
    "schema-links.json", "source-admission.json", "built-imports.json", "status.json",
    ...["check", "lint", "build", "runtime-and-admission"].flatMap(name => [`${name}.stdout.txt`, `${name}.stderr.txt`])]) {
    if (existsSync(resolve(out, file))) unlinkSync(resolve(out, file));
}
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item =>
    item.isDirectory() ? walk(resolve(directory, item.name)) : [resolve(directory, item.name)]);
const sourceFiles = walk(resolve(root, "src")).sort().map(path => ({ path: relative(root, path), sha256: hash(path) }));
const harnessFiles = ["native-oracle.mjs", "verify-dispatch.mjs", "run-evidence.mjs", "write-report.mjs", "CONFIG.pkl", "package.json"]
    .map(path => ({ path, sha256: hash(resolve(root, path)) }));
const frozenFiles = ["pure-adt-checker.mjs", "pure-ts-checker.mjs"].map(path => ({ path: resolve(experiments, path), sha256: hash(resolve(experiments, path)) }));
const records = [];
const run = (command, args, label) => {
    const started = new Date().toISOString();
    const result = spawnSync(command, args, { cwd: root, encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });
    for (const stream of ["stdout", "stderr"]) writeFileSync(resolve(out, `${label}.${stream}.txt`), result[stream] ?? "");
    const record = { command, args, label, cwd: root, started, finished: new Date().toISOString(),
        status: result.status, signal: result.signal, error: result.error?.message ?? null };
    records.push(record);
    console.log(`${label} exit=${result.status}`);
    if (result.status !== 0 && label !== "lint") console.log((result.stdout ?? "") + (result.stderr ?? ""));
    return record;
};
const check = run("check", [], "check");
run("lint", [], "lint");
const build = run("build", [], "build");
if (check.status === 0 && build.status === 0) run(process.execPath, ["verify-dispatch.mjs"], "runtime-and-admission");
const resolveCommand = name => process.env.PATH.split(":").map(path => resolve(path, name)).find(existsSync);
const sourceUnchanged = sourceFiles.every(item => hash(resolve(root, item.path)) === item.sha256);
const harnessUnchanged = harnessFiles.every(item => hash(resolve(root, item.path)) === item.sha256);
const checkerUnchanged = frozenFiles.every(item => hash(item.path) === item.sha256);
writeFileSync(resolve(out, "status.json"), JSON.stringify({
    name: "56-dispatch-source", sourceFiles, harnessFiles, frozenFiles, sourceUnchanged, harnessUnchanged, checkerUnchanged,
    runtimeIdentity: { node: process.execPath, version: process.version,
        commands: Object.fromEntries(["check", "lint", "build", "linter-ts"].map(name => [name, resolveCommand(name)])) },
    commands: records,
}, null, 2) + "\n");
if (!sourceUnchanged || !harnessUnchanged || !checkerUnchanged || records.some(item => item.status !== 0 && item.label !== "lint")) process.exitCode = 1;
