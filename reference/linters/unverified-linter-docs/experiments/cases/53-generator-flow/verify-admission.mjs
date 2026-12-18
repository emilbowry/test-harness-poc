import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const experiments = resolve(root, "../..");
const out = resolve(experiments, "results/53-generator-flow");
const checkerPath = resolve(experiments, "pure-adt-checker.mjs");
const adapterPath = resolve(experiments, "pure-adt-parametric.mjs");
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const hashesBefore = { checker:hash(checkerPath), adapter:hash(adapterPath) };
const { inspectAdtProject, verifyBuiltImports } = await import(pathToFileURL(checkerPath));
const { certifyInstantiation } = await import(pathToFileURL(adapterPath));
const sourceFile = "src/generator/generator.ts";
const typeFile = "src/generator/generator.types.ts";
const checked = inspectAdtProject(root);
if (!checked.result.accepted) throw new Error(JSON.stringify(checked.result));
const builtImports = verifyBuiltImports(root, checked.result);
const certificates = {};
const compiled = {};
const builtSnapshots = {};
for (const name of ["enqueue", "drain", "trace"]) {
    const typeName = name === "trace" ? "TTraceList" : "TRequestId";
    const certificate = certifyInstantiation({
        sourceDirectory:root, sourceFile, exportName:name,
        typeArguments:[{type:{file:typeFile,name:typeName}}],
        certificateName:`corpus-${name}-domain`,
    });
    if (!certificate.result.accepted) throw new Error(JSON.stringify(certificate.result));
    certificates[name] = certificate;
    const snapshot = resolve(experiments, certificate.result.certificate);
    builtSnapshots[name] = verifyBuiltImports(snapshot, certificate.result.admission);
    const module = await import(pathToFileURL(resolve(snapshot,"dist/instantiation/instantiation.js")));
    compiled[name] = module.entry;
}
const { initial } = await import(pathToFileURL(resolve(root,"dist/generator/generator.js")));
const calls = [];
let currentScenario = "";
const freeze = value => {
    if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
};
const invoke = (name, args) => {
    const interpreted = certificates[name].runJson(JSON.stringify(args));
    const emitted = compiled[name](...interpreted.input);
    const equal = JSON.stringify(emitted) === JSON.stringify(interpreted.output);
    calls.push({scenario:currentScenario,name,input:interpreted.input,interpreted:interpreted.output,emitted,equal,
        steps:interpreted.steps,branchTrace:interpreted.branchTrace});
    if (!equal) throw new Error(`Source/emitted mismatch ${currentScenario}:${name}`);
    return freeze(emitted);
};
const items = list => list[0] === "nil" ? [] : [list[1],...items(list[2])];
const scenarios = JSON.parse(readFileSync(resolve(out,"all-traces.json"),"utf8"));
const evidence = [];
for (const saved of scenarios) {
    currentScenario = saved.scenario.name;
    let state = freeze(initial);
    const created = items(invoke("trace",[state]));
    const batches = [];
    for (const requests of saved.scenario.batches) {
        for (const request of requests) state = invoke("enqueue",[state,request]);
        const afterCalls = items(invoke("trace",[state]));
        const result = invoke("drain",[state,["nil"]]);
        state=result[0];
        batches.push({afterCalls,afterDrain:items(invoke("trace",[state])),outcomes:items(result[1])});
    }
    const observed = {created,batches};
    evidence.push({scenario:currentScenario,
        nativeEqual:JSON.stringify(observed)===JSON.stringify(saved.native),
        old48Equal:JSON.stringify(observed)===JSON.stringify(saved.previous),
        old51Equal:JSON.stringify(observed)===JSON.stringify(saved.previous51),
        modelEqual:JSON.stringify(observed)===JSON.stringify(saved.model)});
}
const snapshotHashesUnchanged = Object.entries(certificates).every(([name,certificate])=>
    JSON.stringify(builtSnapshots[name]) === JSON.stringify(verifyBuiltImports(resolve(experiments,certificate.result.certificate),certificate.result.admission)));
const originalHashesUnchanged = JSON.stringify(builtImports) === JSON.stringify(verifyBuiltImports(root,checked.result));
const hashesAfter = {checker:hash(checkerPath),adapter:hash(adapterPath)};
const result = {
    recordedAt:new Date().toISOString(),hashesBefore,hashesAfter,
    checkerAndAdapterUnchanged:JSON.stringify(hashesBefore)===JSON.stringify(hashesAfter),
    originalHashesUnchanged,snapshotHashesUnchanged,
    admission:checked.result,builtImports,
    certificates:Object.fromEntries(Object.entries(certificates).map(([name,certificate])=>[name,certificate.result])),
    builtSnapshots,
    inputDiscipline:"Each emitted forwarding entry is imported only after official check/build, source admission, and built-import verification. Each call receives exactly the reconstructed and frozen input from the closed certificate runJson. Snapshot and original fingerprints are verified again after the full corpus.",
    typeClaim:"Three closed instantiations: enqueue/drain at TRequestId union, trace at TTraceList. This validates ID-set membership, not equality with a selected member of the input set and not a universal parametricity theorem.",
    calls:calls.length,equalCalls:calls.filter(row=>row.equal).length,
    scenarios:evidence.length,nativeEqualScenarios:evidence.filter(row=>row.nativeEqual).length,
    old48EqualScenarios:evidence.filter(row=>row.old48Equal).length,
    old51EqualScenarios:evidence.filter(row=>row.old51Equal).length,
    modelEqualScenarios:evidence.filter(row=>row.modelEqual).length,
    maxInterpreterSteps:Math.max(...calls.map(row=>row.steps)),scenarioEvidence:evidence,
    sourceAndEmittedFiles:[sourceFile,typeFile,"dist/generator/generator.js","verify-admission.mjs"].map(path=>({path,sha256:hash(resolve(root,path))})),
};
writeFileSync(resolve(out,"admission-calls.json"),JSON.stringify(calls)+"\n");
writeFileSync(resolve(out,"source-admission.json"),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({accepted:checked.result.accepted,calls:result.calls,equalCalls:result.equalCalls,scenarios:result.scenarios,
    nativeEqual:result.nativeEqualScenarios,old48Equal:result.old48EqualScenarios,old51Equal:result.old51EqualScenarios,
    snapshotHashesUnchanged,originalHashesUnchanged}));
if (result.equalCalls!==result.calls || result.nativeEqualScenarios!==result.scenarios ||
    result.old48EqualScenarios!==result.scenarios || result.old51EqualScenarios!==result.scenarios ||
    !snapshotHashesUnchanged || !originalHashesUnchanged || !result.checkerAndAdapterUnchanged) process.exitCode=1;
