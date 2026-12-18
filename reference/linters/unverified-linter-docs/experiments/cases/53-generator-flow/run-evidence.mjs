import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/53-generator-flow");
const commands = [];
const run = (command,args,cwd,label) => {
    const result = spawnSync(command,args,{cwd,encoding:"utf8",maxBuffer:30*1024*1024});
    for (const stream of ["stdout","stderr"]) writeFileSync(resolve(out,`${label}.${stream}.txt`), result[stream] ?? "");
    const record = {command,args,cwd,status:result.status,signal:result.signal};
    commands.push(record); console.log(label,result.status);
    return record;
};
for (const command of ["check","build","lint"]) run(command,[],root,command);
run(process.execPath,["verify-generator.mjs"],root,"runtime");
const variants = JSON.parse(readFileSync(resolve(root,"variant-expectations.json"),"utf8")).map(item => {
    const cwd = resolve(out,"compiler-fixtures",item.name);
    const checked = run("check",[],cwd,`variant-${item.name}`);
    const extra = item.fullGates ? ["build","lint"].map(command => run(command,[],cwd,`variant-${item.name}-${command}`)) : [];
    return {...item,...checked,extra,matched:(checked.status===0)===item.expectedPass};
});
writeFileSync(resolve(out,"variant-results.json"),JSON.stringify({variants,allMatched:variants.every(row=>row.matched)},null,2)+"\n");
writeFileSync(resolve(out,"status.json"),JSON.stringify({commands,node:process.execPath,version:process.version},null,2)+"\n");
if (variants.some(row=>!row.matched) || commands.some(row=>row.status!==0 && !row.cwd.includes("compiler-fixtures"))) process.exitCode=1;
