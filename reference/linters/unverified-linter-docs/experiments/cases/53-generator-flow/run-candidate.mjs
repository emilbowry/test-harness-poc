import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/53-generator-flow", process.argv[2] ?? "current");
mkdirSync(out, { recursive:true });
const records = [];
for (const command of ["check", "build", "lint"]) {
 const r = spawnSync(command, [], {cwd:root,encoding:"utf8",maxBuffer:20*1024*1024});
 for (const stream of ["stdout", "stderr"]) writeFileSync(resolve(out, command+"."+stream+".txt"),r[stream] ?? "");
 records.push({command,status:r.status,signal:r.signal});
 console.log(command,r.status,r.stdout,r.stderr);
}
const files = ["src/generator/generator.types.ts", "src/generator/generator.ts", "dist/generator/generator.js"];
const hashes = files.map(path => { const bytes=readFileSync(resolve(root,path)); mkdirSync(dirname(resolve(out,path)),{recursive:true}); copyFileSync(resolve(root,path),resolve(out,path)); return {path,sha256:createHash("sha256").update(bytes).digest("hex")}; });
writeFileSync(resolve(out,"status.json"),JSON.stringify({records,hashes,node:process.execPath,version:process.version},null,2)+"\n");
