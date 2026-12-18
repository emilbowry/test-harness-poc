import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/51-generator-invariants");
mkdirSync(out, { recursive: true });
const records = [];
const run = (command, args, cwd, label) => {
    const started = new Date().toISOString();
    const result = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    writeFileSync(resolve(out, `${label}.stdout.txt`), result.stdout ?? "");
    writeFileSync(resolve(out, `${label}.stderr.txt`), result.stderr ?? "");
    const record = { command, args, cwd, started, status: result.status, signal: result.signal, error: result.error?.message ?? null };
    records.push(record);
    console.log(`${label} exit=${result.status}`);
    if (result.status !== 0 && label === "check") console.log((result.stdout ?? "") + (result.stderr ?? ""));
    return record;
};
const check = run("check", [], root, "check");
run("lint", [], root, "lint");
const build = run("build", [], root, "build");
if (build.status === 0) run(process.execPath, ["verify-generator.mjs"], root, "runtime");
const expected = JSON.parse(readFileSync(resolve(root, "variant-expectations.json"), "utf8"));
const variants = expected.map(item => {
    const result = run("check", [], resolve(out, "compiler-fixtures", item.name), `variant-${item.name}`);
    return { ...item, ...result, matched: (result.status === 0) === item.expectedPass };
});
const resolveCommand = name => process.env.PATH.split(":").map(dir => resolve(dir, name)).find(existsSync);
const files = ["src/generator/generator.types.ts", "src/generator/generator.ts"];
const sourceFiles = files.map(path => ({ path, sha256: createHash("sha256").update(readFileSync(resolve(root, path))).digest("hex") }));
writeFileSync(resolve(out, "status.json"), JSON.stringify({
    name: "51-generator-invariants", sourceFiles,
    runtimeIdentity: { node: process.execPath, version: process.version, commands: Object.fromEntries(["check", "lint", "build", "linter-ts"].map(name => [name, resolveCommand(name)])) },
    commands: records,
}, null, 2) + "\n");
writeFileSync(resolve(out, "variant-results.json"), JSON.stringify({ variants, allMatched: variants.every(item => item.matched) }, null, 2) + "\n");
if (check.status !== 0 || build.status !== 0 || variants.some(item => !item.matched)) process.exitCode = 1;
