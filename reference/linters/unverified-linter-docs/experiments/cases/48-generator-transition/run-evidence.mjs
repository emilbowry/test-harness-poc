import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/48-generator-transition");
mkdirSync(out, { recursive: true });
const records = [];
for (const [command, args, label] of [["check", [], "check"], ["lint", [], "lint"], ["build", [], "build"], [process.execPath, ["verify-generator.mjs"], "runtime"]]) {
    if (label === "runtime" && records.find(row => row.command === "build")?.status !== 0) break;
    const started = new Date().toISOString();
    const result = spawnSync(command, args, { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
    writeFileSync(resolve(out, `${label}.stdout.txt`), result.stdout ?? "");
    writeFileSync(resolve(out, `${label}.stderr.txt`), result.stderr ?? "");
    records.push({ command, args, cwd: root, started, status: result.status, signal: result.signal, error: result.error?.message ?? null });
    console.log(`${label} exit=${result.status}`);
    if (result.status !== 0 || label === "runtime") console.log((result.stdout ?? "") + (result.stderr ?? ""));
}
const resolveCommand = name => process.env.PATH.split(":").map(dir => resolve(dir, name)).find(existsSync);
const files = ["src/generator/generator.types.ts", "src/generator/generator.ts"];
writeFileSync(resolve(out, "status.json"), JSON.stringify({
    name: "48-generator-transition",
    runtimeIdentity: { node: process.execPath, version: process.version, commands: Object.fromEntries(["check", "lint", "build", "linter-ts"].map(name => [name, resolveCommand(name)])) },
    sourceFiles: files.map(path => ({ path, sha256: createHash("sha256").update(readFileSync(resolve(root, path))).digest("hex") })),
    commands: records,
}, null, 2) + "\n");
