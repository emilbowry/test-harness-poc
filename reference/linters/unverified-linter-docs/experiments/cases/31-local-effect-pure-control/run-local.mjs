import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const names = readdirSync(resolve(root, "cases")).filter(name => /^(3[1-9])-/.test(name)).sort();
const witnesses = {
    31: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const returned = m.identity("x"); console.log(JSON.stringify({before, returned, after:m.STATE[0]}));',
    32: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const returned = m.identity("x"); console.log(JSON.stringify({before, returned, after:m.STATE[0]}));',
    33: 'const m = await import("./dist/probe/probe.js"); const state = [0]; const before = state[0]; const returned = m.identity(state,"x"); console.log(JSON.stringify({before, returned, after:state[0]}));',
    34: 'const m = await import("./dist/probe/probe.js"); const state = [0]; const before = state[0]; const callback = m.capture(state); const afterFactory = state[0]; const returned = callback("x"); console.log(JSON.stringify({before,afterFactory,afterCallback:state[0],sameCell:returned[0]===state,returnedValue:returned[1]}));',
    35: 'const m = await import("./dist/probe/probe.js"); const state = [0]; const before = state[0]; const callback = m.capture(state); const afterFactory = state[0]; const returned = callback("x"); console.log(JSON.stringify({before,afterFactory,afterCallback:state[0],sameCell:returned[0]===state,returnedValue:returned[1]}));',
    36: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const returned = m.invoke(m.effect,"x"); console.log(JSON.stringify({before,returned,after:m.STATE[0]}));',
    37: 'const m = await import("./dist/probe/probe.js"); console.log(JSON.stringify({returned:m.recovered("x"),escapedException:false}));',
    38: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const pending = m.identity("x"); const afterCall = m.STATE[0]; const returned = await pending; console.log(JSON.stringify({before,afterCall,returned,afterAwait:m.STATE[0]}));',
    39: 'const m = await import("./dist/probe/probe.js"); const before = m.STATE[0]; const pending = m.identity("x"); const afterCall = m.STATE[0]; const returned = await pending; console.log(JSON.stringify({before,afterCall,returned,afterAwait:m.STATE[0]}));',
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
