import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FIFO_SPEC, inspectFifoProject, replayFifoProof } from "../../fifo-source.mjs";
import { certifyInstantiation } from "../../pure-adt-parametric.mjs";
import { verifyBuiltImports } from "../../pure-adt-checker.mjs";
const root=dirname(fileURLToPath(import.meta.url));
const experiments=resolve(root,"../..");
const out=resolve(experiments,"results/58-fifo-source");
mkdirSync(out,{recursive:true});
const hash=path=>createHash("sha256").update(readFileSync(path)).digest("hex");
const hashPaths=[resolve(experiments,"fifo-source.mjs"),resolve(experiments,"pure-adt-checker.mjs"),resolve(experiments,"pure-adt-parametric.mjs")];
const initialHashes=hashPaths.map(path=>({path,sha256:hash(path)}));
const beforeSpec=JSON.stringify(FIFO_SPEC);
assert.throws(()=>{FIFO_SPEC.equations[0]="not the relation";},TypeError);
assert.throws(()=>{FIFO_SPEC.constructors.cons[1]="changed";},TypeError);
assert.equal(JSON.stringify(FIFO_SPEC),beforeSpec);
const manifest=JSON.parse(readFileSync(resolve(root,"fixtures.json"),"utf8"));
const selected=process.argv[2]?manifest.fixtures.filter(row=>row.name===process.argv[2]):manifest.fixtures;
assert.ok(selected.length);
const referenceAppend=(queue,item)=>queue[0]==="nil"?["cons",item,["nil"]]:["cons",queue[1],referenceAppend(queue[2],item)];
const list=items=>items.reduceRight((tail,item)=>["cons",item,tail],["nil"]);
const phases=[["yield-first","q0"],["yield-second","q0"],["yield-finally","q0",["return","stop-a"]],["await-finally","q0","body-return"],["terminal-success","q0","stop-b"],["terminal-failure","q0","boom-a"]];
const queues=[[],[["q1","next","next-a"]],[["q1","next","next-a"],["q2","return","stop-a"]]];
const requests=[["q3","next","next-b"],["q3","return","stop-b"],["q3","throw","boom-b"]];
const inputs=phases.flatMap(phase=>queues.flatMap(queue=>requests.map(request=>[["active",phase,list(queue),["cons",["start"],["nil"]]],request])));
const records=[];
for(const fixture of selected){
    const directory=resolve(root,"fixtures",fixture.name);
    const target=resolve(out,fixture.name);mkdirSync(target,{recursive:true});
    const gates=[];
    for(const command of ["check","build","lint"]){
        const run=spawnSync(command,[],{cwd:directory,encoding:"utf8",maxBuffer:15*1024*1024});
        for(const stream of ["stdout","stderr"])writeFileSync(resolve(target,`${command}.${stream}.txt`),run[stream]??"");
        gates.push({command,status:run.status,signal:run.signal});
        console.log(fixture.name,command,run.status);
    }
    assert.equal(gates.find(row=>row.command==="check").status,0,"Source must typecheck");
    assert.equal(gates.find(row=>row.command==="build").status,0,"Source must build");
    const proof=inspectFifoProject({directory,file:"src/generator/generator.ts",name:"enqueue"});
    writeFileSync(resolve(target,"proof.json"),JSON.stringify(proof,null,2)+"\n");
    assert.equal(proof.admission.accepted,true,JSON.stringify(proof.admission.issues));
    assert.equal(proof.verdict,fixture.expected,fixture.name);
    assert.throws(()=>{proof.specification.equations[0]="changed after inspection";},TypeError);
    assert.throws(()=>{proof.activeObligation.established=false;},TypeError);
    const replay=replayFifoProof(directory,JSON.stringify(proof));
    if(fixture.name==="01-original"){
        const altered=JSON.parse(JSON.stringify(proof));
        altered.activeObligation.expected={kind:"tuple",items:[]};
        assert.throws(()=>replayFifoProof(directory,JSON.stringify(altered)),/Replayed source obligations differ/);
    }
    const certificate=certifyInstantiation({sourceDirectory:directory,sourceFile:"src/generator/generator.ts",exportName:"enqueue",typeArguments:[{type:{file:"src/generator/generator.types.ts",name:"TRequestId"}}],certificateName:`fifo58-${fixture.name}`});
    assert.equal(certificate.result.accepted,true);
    const snapshot=resolve(experiments,certificate.result.certificate);
    const builtBefore=verifyBuiltImports(snapshot,certificate.result.admission);
    const {entry}=await import(pathToFileURL(resolve(snapshot,"dist/instantiation/instantiation.js")));
    const witnesses=[];
    for(const input of inputs){
        const interpreted=certificate.runJson(JSON.stringify(input));
        const emitted=entry(...interpreted.input);
        const actualInput=interpreted.input;
        const expected=["active",actualInput[0][1],referenceAppend(actualInput[0][2],actualInput[1]),actualInput[0][3]];
        const emittedEqual=JSON.stringify(emitted)===JSON.stringify(interpreted.output);
        const relationEqual=JSON.stringify(emitted)===JSON.stringify(expected);
        assert.equal(emittedEqual,true,"Source/emitted witness differs");
        witnesses.push({input:actualInput,expected,interpreted:interpreted.output,emitted,emittedEqual,relationEqual,steps:interpreted.steps});
    }
    const counterexample=witnesses.find(row=>!row.relationEqual)??null;
    assert.equal(Boolean(counterexample),fixture.counterexample,`${fixture.name} counterexample expectation`);
    assert.deepEqual(verifyBuiltImports(snapshot,certificate.result.admission),builtBefore,"Snapshot changed after runtime comparisons");
    assert.deepEqual(verifyBuiltImports(directory,proof.admission),proof.builtImports,"Actual source/build changed after proof");
    const record={name:fixture.name,expected:fixture.expected,gates,proofVerdict:proof.verdict,
        proofSha256:hash(resolve(target,"proof.json")),provedListLemmas:proof.lemmas.filter(row=>row.verdict==="proved").length,
        sourceAdmission:proof.admission.accepted,sourceHashes:proof.sourceHashes,
        runtimeComparisons:witnesses.length,sourceEmittedMatches:witnesses.filter(row=>row.emittedEqual).length,
        relationMatches:witnesses.filter(row=>row.relationEqual).length,counterexample,
        semanticVerdict:proof.verdict==="proved"?"proved-in-fragment":counterexample?"refuted-by-source-and-emitted-witness":"unknown-with-matching-finite-witnesses",
        certificate:certificate.result,builtBefore,unchangedAfter:true,replay};
    writeFileSync(resolve(target,"witnesses.json"),JSON.stringify(witnesses,null,2)+"\n");
    writeFileSync(resolve(target,"result.json"),JSON.stringify(record,null,2)+"\n");
    records.push(record);
    console.log(fixture.name,proof.verdict,record.semanticVerdict,`${record.sourceEmittedMatches}/${record.runtimeComparisons}`);
}
for(const entry of initialHashes)assert.equal(hash(entry.path),entry.sha256,"Checker changed during run");
assert.equal(JSON.stringify(FIFO_SPEC),beforeSpec);
if(!process.argv[2]){
    const connections=[
        {name:"frozen53",directory:resolve(root,"../53-generator-flow"),expected:"proved"},
        {name:"frozen53-prepend-mutant",directory:resolve(experiments,"results/53-generator-flow/compiler-fixtures/21-in-domain-reordering"),expected:"unknown"},
    ].map(connection=>{
        const proof=inspectFifoProject({directory:connection.directory,file:"src/generator/generator.ts",name:"enqueue"});
        assert.equal(proof.verdict,connection.expected);
        const path=resolve(out,`${connection.name}-proof.json`);writeFileSync(path,JSON.stringify(proof,null,2)+"\n");
        return {name:connection.name,directory:connection.directory,verdict:proof.verdict,proofPath:path,proofSha256:hash(path),sourceHashes:proof.sourceHashes};
    });
    const result={schemaVersion:1,recordedAt:new Date().toISOString(),initialHashes,sourceAndCheckerUnchanged:true,
        specificationMutationRejected:true,reportMutationRejected:true,tamperedObligationReplayRejected:true,fixtures:records,connections,
        summary:{fixtures:records.length,proved:records.filter(row=>row.proofVerdict==="proved").length,
            unknown:records.filter(row=>row.proofVerdict==="unknown").length,
            refutedByConcreteWitness:records.filter(row=>row.counterexample).length,
            sourceEmittedComparisons:records.reduce((sum,row)=>sum+row.runtimeComparisons,0),
            sourceEmittedMatches:records.reduce((sum,row)=>sum+row.sourceEmittedMatches,0)},
        manifest,runnerSha256:hash(fileURLToPath(import.meta.url)),
        sourceGateDiscipline:"All source fixtures use ordinary official check/build/lint, with each outcome retained independently. The proof refuses sources not admitted by the frozen purity checker and requires exact source/build mapping; source typing remains the recorded official check premise.",
        runtimeDiscipline:"Only after certificate admission and built-import verification is the emitted entry dynamically imported. Each emitted call receives the exact decoded frozen data from certificate.runJson. Source/build fingerprints are checked afterward.",
    };
    writeFileSync(resolve(out,"run-results.json"),JSON.stringify(result,null,2)+"\n");
    console.log(JSON.stringify(result.summary));
}
