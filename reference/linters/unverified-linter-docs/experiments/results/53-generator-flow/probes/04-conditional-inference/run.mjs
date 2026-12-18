import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const records = [];
for (const command of ["check", "build", "lint"]) {
    const r = spawnSync(command, [], { encoding: "utf8" });
    writeFileSync(`${command}.stdout.txt`, r.stdout ?? "");
    writeFileSync(`${command}.stderr.txt`, r.stderr ?? "");
    records.push({ command, status: r.status, signal: r.signal });
    console.log(command, r.status, r.stdout, r.stderr);
}
writeFileSync("status.json", JSON.stringify(records, null, 2) + "\n");
