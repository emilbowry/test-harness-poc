import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const available = readdirSync(resolve(root, "cases")).filter(name => /^(4[0-5])-/.test(name)).sort();
const requested = process.argv.slice(2);
if (requested.some(name => !available.includes(name))) throw new Error("Unknown purity fixture name");
const names = requested.length ? requested : available;
const witnesses = {
    40: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const first = m.pure("x"); const second = m.pure("x"); const afterPure = m.STATE[0]; const result = m.build("x"); console.log(JSON.stringify({before,afterPure,afterBuild:m.STATE[0],pureResult:first,effectfulResult:result,structuralEquality:JSON.stringify(first)===JSON.stringify(second),sameIdentity:first===second}));',
    41: 'const m = await import("./dist/probe/probe.js"); const before = m.PROGRAM[1]; const matches = m.change("second"); console.log(JSON.stringify({before,after:m.PROGRAM[1],matches}));',
    42: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const tag = m.program.tag; const value = m.program.value; console.log(JSON.stringify({before,tag,value,afterRead:m.STATE[0]}));',
    43: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const program = m.build("x"); const afterBuild = m.STATE[0]; const result = await program[1]; console.log(JSON.stringify({before,afterBuild,afterAwait:m.STATE[0],result}));',
    44: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const program = m.build("x"); const afterBuild = m.STATE[0]; const result = program[1](program[2]); console.log(JSON.stringify({before,afterBuild,afterCallback:m.STATE[0],result}));',
    45: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const result = m.claimed("x"); console.log(JSON.stringify({before,after:m.STATE[0],result,runtimeBrand:m.claimed.__pure??null}));',
};
const resolveCommand = name => process.env.PATH.split(":").map(dir => resolve(dir, name)).find(existsSync);
const runtimeIdentity = { node:process.execPath, version:process.version, commands:Object.fromEntries(["check","lint","build","linter-ts"].map(name=>[name,resolveCommand(name)])) };
for (const name of names) {
    const cwd = resolve(root,"cases",name);
    const out = resolve(root,"results",name);
    mkdirSync(out,{recursive:true});
    const records = [];
    const files = readdirSync(resolve(cwd,"src/probe")).sort().map(file=>({path:`src/probe/${file}`,sha256:createHash("sha256").update(readFileSync(resolve(cwd,"src/probe",file))).digest("hex")}));
    const commands = [["check",[]],["lint",[]],["build",[]],[process.execPath,["--input-type=module","-e",witnesses[Number(name.slice(0,2))]]]];
    for (const [command,args] of commands) {
        if (command===process.execPath && records.find(row=>row.command==="build")?.status!==0) break;
        const started = new Date().toISOString();
        const run = spawnSync(command,args,{cwd,encoding:"utf8",maxBuffer:20*1024*1024});
        const label = command===process.execPath ? "runtime" : command;
        writeFileSync(resolve(out,`${label}.stdout.txt`),run.stdout??"");
        writeFileSync(resolve(out,`${label}.stderr.txt`),run.stderr??"");
        records.push({command,args,cwd,started,status:run.status,signal:run.signal,error:run.error?.message??null});
        console.log(`${name} ${label} exit=${run.status}`);
        if(run.status!==0 || label==="runtime") console.log((run.stdout??"")+(run.stderr??""));
    }
    writeFileSync(resolve(out,"status.json"),JSON.stringify({name,runtimeIdentity,sourceFiles:files,commands:records},null,2)+"\n");
}
