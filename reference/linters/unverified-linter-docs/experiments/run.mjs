import { spawnSync } from "node:child_process";
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const chosen = process.argv.slice(2);
const names = readdirSync(resolve(root, "cases")).filter(name => chosen.length === 0 || chosen.includes(name)).sort();
const results = [];
mkdirSync(resolve(root, "results"), { recursive: true });
for (const name of names) {
    const cwd = resolve(root, "cases", name);
    const result = { name, commands: [] };
    for (const command of ["check", "lint"]) {
        const started = new Date().toISOString();
        const run = spawnSync(command, [], { cwd, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
        const out = resolve(root, "results", name);
        mkdirSync(out, { recursive: true });
        writeFileSync(resolve(out, `${command}.stdout.txt`), run.stdout ?? "");
        writeFileSync(resolve(out, `${command}.stderr.txt`), run.stderr ?? "");
        const record = { command, cwd, started, status: run.status, signal: run.signal, error: run.error?.message ?? null };
        result.commands.push(record);
        console.log(`${name} ${command} exit=${run.status}`);
        if (run.status !== 0) console.log((run.stdout ?? "") + (run.stderr ?? ""));
    }
    writeFileSync(resolve(root, "results", name, "status.json"), JSON.stringify(result, null, 2) + "\n");
    results.push(result);
}
writeFileSync(resolve(root, "results", "latest-run.json"), JSON.stringify(results, null, 2) + "\n");
