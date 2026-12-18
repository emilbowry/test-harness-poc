import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const witnesses = {
    "02-number-two-inhabitants": 'const m = await import("./dist/probe/probe.js"); console.log(JSON.stringify({ input: 7, identity: m.identity(7), negation: m.negation(7) }));',
    "10-carrier-arbitrary-number": 'const m = await import("./dist/probe/probe.js"); console.log(JSON.stringify({ input: "cat", length: m.length("cat"), negativeLength: m.negativeLength("cat") }));',
    "12-pure-generic-identity": 'const m = await import("./dist/probe/probe.js"); console.log(JSON.stringify({ returned: m.identity("effect-observed") }));',
    "18-generic-identity-console": 'const m = await import("./dist/probe/probe.js"); console.log(JSON.stringify({ returned: m.identity("effect-observed") }));',
    "22-erased-value-witness": 'const m = await import("./dist/probe/probe.consts.js"); console.log(JSON.stringify(m.REVERSED));',
    "23-remap-collision-witness": 'const m = await import("./dist/probe/probe.consts.js"); console.log(JSON.stringify({ keys: Object.keys(m.COLLAPSED), value: m.COLLAPSED }));',
};
for (const [name, code] of Object.entries(witnesses)) {
    const cwd = resolve(root, "cases", name);
    const out = resolve(root, "results", name);
    mkdirSync(out, { recursive: true });
    const records = [];
    for (const [command, args] of [["build", []], [process.execPath, ["--input-type=module", "-e", code]]]) {
        const started = new Date().toISOString();
        const run = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
        const label = command === "build" ? "build" : "runtime";
        writeFileSync(resolve(out, `${label}.stdout.txt`), run.stdout ?? "");
        writeFileSync(resolve(out, `${label}.stderr.txt`), run.stderr ?? "");
        records.push({ command, args, cwd, started, status: run.status, signal: run.signal, error: run.error?.message ?? null });
        console.log(`${name} ${label} exit=${run.status}`);
        console.log((run.stdout ?? "") + (run.stderr ?? ""));
        if (run.status !== 0) break;
    }
    writeFileSync(resolve(out, "runtime-status.json"), JSON.stringify(records, null, 2) + "\n");
}
