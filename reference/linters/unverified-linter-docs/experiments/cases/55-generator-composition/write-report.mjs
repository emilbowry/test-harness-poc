import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/55-generator-composition");
const read = path => JSON.parse(readFileSync(path,"utf8"));
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = path => hash(readFileSync(path));
const status = read(resolve(out,"status.json"));
const results = read(resolve(out,"composition-results.json"));
const evidence = read(resolve(out,"all-traces.json"));
const calls = read(resolve(out,"admission-calls.json"));
const provenance = read(resolve(root,"child-provenance.json"));
for (const item of provenance) {
    const original=readFileSync(item.originalPath); const copy=readFileSync(item.copyPath);
    assert.equal(hash(original),item.originalSha256);
    assert.equal(hash(copy),item.copySha256);
    const prefix=original.subarray(0,item.prefixBytes??item.originalBytes);
    assert.ok(copy.subarray(0,prefix.length).equals(prefix));
    assert.equal(copy.subarray(prefix.length).toString(),item.scaffold);
}
for (const item of status.sourceFiles) assert.equal(fileHash(resolve(root,item.path)),item.sha256);
for (const item of results.admission.sourceHashes) assert.equal(fileHash(resolve(root,item.file)),item.sha256);
assert.equal(results.equalScenarios,evidence.length);
assert.equal(results.equalStageCalls,calls.length);
assert.ok(calls.every(c=>c.equal&&JSON.stringify(c.interpreted)===JSON.stringify(c.emitted)));
assert.equal(results.checker.sha256Before,fileHash(results.checker.path));
const scenario = name => { const value=evidence.find(e=>e.scenario.name===name); assert.ok(value,name); return value; };
const discriminator = (name, expected, predicate) => {
    const value=scenario(name); assert.ok(predicate(value.model),name); assert.ok(value.equal,name);
    return {scenario:name,expected,verified:true,observed:value.model};
};
const discriminators = [
    discriminator("delegate-return-then-next-reaches-after","return forwards stop-a with one argument and surfaces cleanup; the later next executes after-delegate with stop-a.",v=>v.boundaries[2].outcome[2]==="after"&&v.boundaries[2].events.at(-1)[1]==="stop-a"),
    discriminator("delegate-return-done-skips-after","A return while child finalizer is suspended completes directly, with no after-delegate continuation.",v=>v.boundaries[2].outcome[2]==="stop-b"&&v.boundaries[2].outcome[3]===true&&!v.boundaries.at(-1).events.some(e=>e[0]==="after-delegate")),
    discriminator("consumer-close-does-not-drain-finally","Consumer closes once with zero arguments; done:false cleanup remains suspended until direct child demand.",v=>v.boundaries[1].outcome[3]===true&&v.boundaries[1].childTrace.at(-1)[0]==="finally-enter"&&v.postChild[0].childTrace.at(-1)[0]==="finally-exit"&&v.boundaries[1].events.filter(e=>e[0]==="protocol"&&e[1]==="return").length===1&&v.boundaries[1].events.at(-1)[3]==="zero"),
    discriminator("consume-close-rejection-versus-throw","Original outer throw wins over the adapter's rejected close.",v=>v.boundaries[1].outcome[1]==="rejected"&&v.boundaries[1].outcome[2]==="boom-a"),
    discriminator("consumer-body-throw-reject-return","Original consumer-body throw wins over rejected close.",v=>v.boundaries[1].outcome[2]==="boom-a"),
    discriminator("consume-close-rejection-versus-return","Rejected close replaces outer return.",v=>v.boundaries[1].outcome[2]==="close-failure"),
    discriminator("consumer-break-reject-return","Rejected close replaces break and prevents the after-consume continuation.",v=>v.boundaries[1].outcome[2]==="close-failure"&&!v.boundaries[1].events.some(e=>e[0]==="after-consume")),
    discriminator("consume-child-next-failure","A child next rejection propagates without an added close call.",v=>v.boundaries[0].outcome[2]==="boom-a"&&!v.boundaries.at(-1).events.some(e=>e[0]==="protocol"&&e[1]==="return")),
];
const corpusPath="/Users/emilbowry/SWR-worktrees/dev/app/src/main/export/export.ts";
const source=readFileSync(corpusPath,"utf8"); const lines=source.split(/(?<=\n)/);
const anchor=(startLine,endLine,mechanic)=>({path:corpusPath,fileSha256:hash(source),startLine,endLine,spanSha256:hash(lines.slice(startLine-1,endLine).join("")),excerpt:lines.slice(startLine-1,endLine).join("").trimEnd(),mechanic});
const artifacts=[
    "CONFIG.pkl","package.json","child-provenance.json","native-child.mjs","native-oracle.mjs",
    "verify-composition.mjs","run-evidence.mjs","write-report.mjs",
    "src/child/generator.ts","src/child/generator.types.ts","src/composition/composition.ts","src/composition/composition.types.ts",
    "dist/child/generator.js","dist/composition/composition.js","tsconfig.json","tsconfig.build.json",
].map(file=>({path:resolve(root,file),sha256:fileHash(resolve(root,file))}));
const resultFiles=["status.json","composition-results.json","source-admission.json","all-traces.json","admission-calls.json","check.stdout.txt","check.stderr.txt","lint.stdout.txt","lint.stderr.txt","build.stdout.txt","build.stderr.txt","runtime-and-admission.stdout.txt","runtime-and-admission.stderr.txt"].map(file=>({path:resolve(out,file),sha256:fileHash(resolve(out,file))}));
const lintText=readFileSync(resolve(out,"lint.stdout.txt"),"utf8");
const report={
    schemaVersion:1,title:"Case55: pure generator composition distinguishes delegation from consumption",
    recordedAt:new Date().toISOString(),
    result:{scenarios:results.scenarios,namedScenarios:results.namedScenarios,boundedScenarios:results.scenarios-results.namedScenarios,nativeEqual:results.equalScenarios,decodedInterpretedEmittedCalls:results.stageCalls,equalCalls:results.equalStageCalls,modelOwnedFiles:results.admission.sourceHashes.length,admittedFunctions:results.admission.functions.length,admissionAccepted:results.admission.accepted,maxInterpreterSteps:results.maxInterpreterSteps},
    observations:results.observations,inputDiscipline:results.inputDiscipline,childStep:results.childStep,
    officialCommands:status.commands,runtimeIdentity:status.runtimeIdentity,
    productionLint:{accepted:false,exit:status.commands.find(c=>c.command==="lint").status,findings:Number(lintText.match(/(\d+) finding\(s\)/)?.[1]),interpretation:"Recorded current production policy rejection, separate from official typecheck/build success and research ADT admission. No production-lint compatibility claim."},
    grammar:{source:"src/composition/composition.ts",construction:"Closed immutable tuple sums and explicit continuation data; no native async/generator, host callable, dynamic call or mutable state in admitted model.",state:"Start, Delegating, Consuming, After and Done; request yields either settled data or a child instruction containing an explicit continuation. Child response resumes that continuation.",composition:"Copied enqueueIdle and settle give a narrow idle→immediate→settled child step. Entire admitted owned source graph includes both copied child modules and new composition modules.",scope:"One parameterized wrapper operator family over the frozen child. It is not a general compiler or proof for arbitrary generator programs."},
    protocolControlFixture:results.protocolFixture,
    childProvenance:provenance,discriminators,
    corpusMotivation:[anchor(122,140,"filesIn delegates recursively through yield*; fileContents delegates its stream through yield* inside awaited finally cleanup."),anchor(24,27,"zip consumes entries with for await."),anchor(52,66,"measured consumes entry.contents, and zip consumes compressed output, both with for await."),anchor(143,158,"archiveEntries consumes filesIn with for await and yields entries carrying the recorded callback.")],
    corpusLimit:"These anchors motivate distinct operators. This experiment does not prove those SWR implementations, resource cleanup, stream library behavior or cross-generator metadata callbacks equivalent to the model.",
    specification:results.specification,limitations:results.limitations,checker:results.checker,
    artifacts,resultFiles,
    validation:{allSourceAndResultHashesChecked:true,childPrefixesAndExportScaffoldsChecked:true,allRecordedInterpretedOutputsEqualEmitted:true,explicitDiscriminatorsChecked:discriminators.length},
};
const target=resolve(experiments,"generator-composition-report.json");
writeFileSync(target,JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({report:target,sha256:fileHash(target),result:report.result,productionLint:report.productionLint}));
