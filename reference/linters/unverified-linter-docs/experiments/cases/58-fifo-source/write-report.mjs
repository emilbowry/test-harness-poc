import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=dirname(fileURLToPath(import.meta.url));
const experiments=resolve(root,"../..");
const out=resolve(experiments,"results/58-fifo-source");
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const hash=path=>createHash("sha256").update(readFileSync(path)).digest("hex");
const file=path=>({path:relative(experiments,path),sha256:hash(path)});
const walk=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(resolve(directory,item.name)):[resolve(directory,item.name)]);
const manifest=read(resolve(root,"fixtures.json"));
const originalRun=read(resolve(out,"run-results.json"));
for(const item of originalRun.initialHashes)assert.equal(hash(item.path),item.sha256,"Kernel changed since run");
const records=manifest.fixtures.map(fixture=>{
    const target=resolve(out,fixture.name);
    const record=read(resolve(target,"result.json"));
    const proof=read(resolve(target,"proof.json"));
    const witness=read(resolve(target,"witnesses.json"));
    assert.equal(record.proofSha256,hash(resolve(target,"proof.json")));
    assert.equal(record.proofVerdict,fixture.expected);
    assert.equal(record.runtimeComparisons,witness.length);
    assert.ok(witness.every(row=>row.emittedEqual));
    assert.equal(Boolean(record.counterexample),fixture.counterexample);
    assert.ok(record.replay.replayed);
    for(const item of record.sourceHashes)assert.equal(hash(resolve(root,"fixtures",fixture.name,item.file)),item.sha256,"Fixture changed since proof");
    assert.equal(proof.proofCheckerSha256,hash(resolve(experiments,"fifo-source.mjs")));
    return record;
});
const summary={fixtures:records.length,proved:records.filter(row=>row.proofVerdict==="proved").length,
    unknown:records.filter(row=>row.proofVerdict==="unknown").length,
    refutedByConcreteWitness:records.filter(row=>row.counterexample).length,
    sourceEmittedComparisons:records.reduce((sum,row)=>sum+row.runtimeComparisons,0),
    sourceEmittedMatches:records.reduce((sum,row)=>sum+row.sourceEmittedMatches,0)};
const collected={...originalRun,collectedAt:new Date().toISOString(),collection:"Current independently saved per-fixture records, including targeted reruns of shortened alpha names and the same-named prepend helper; no rerun of unchanged fixtures was required.",fixtures:records,summary,manifest};
writeFileSync(resolve(out,"run-results.json"),JSON.stringify(collected,null,2)+"\n");
const firstProof=read(resolve(out,"01-original/proof.json"));
const report={
    schemaVersion:1,title:"A source-bound FIFO insertion relation with structural induction obligations",
    recordedAt:new Date().toISOString(),fixture:"cases/58-fifo-source",
    status:"The trusted symbolic checker establishes FIFO insertion for the original, alpha-renamed and factored/staged TypeScript. Six semantic mutations are unestablished and refuted by source/emitted witnesses; one equivalent unsupported condition remains unknown.",
    results:{...summary,
        officialCheckPasses:records.filter(row=>row.gates.find(g=>g.command==="check").status===0).length,
        officialBuildPasses:records.filter(row=>row.gates.find(g=>g.command==="build").status===0).length,
        officialLintPasses:records.filter(row=>row.gates.find(g=>g.command==="lint").status===0).length,
        allSourceAdmitted:records.every(row=>row.sourceAdmission),allCertificatesReplayed:records.every(row=>row.replay.replayed),
        immutableSpecificationRegression:collected.specificationMutationRejected,
        immutableEvidenceRegression:collected.reportMutationRejected,
        tamperedObligationReplayRejected:collected.tamperedObligationReplayRejected,
        actualFrozen53Verdict:collected.connections.find(row=>row.name==="frozen53").verdict,
        actualFrozen53PrependMutantVerdict:collected.connections.find(row=>row.name==="frozen53-prepend-mutant").verdict,
    },
    independentlyStatedRelation:firstProof.specification,
    specificationSha256:firstProof.specificationSha256,
    claim:{
        quantified:"In ideal finite constructor semantics, for every finite list Q of requests, request R, existing active phase P and trace L admitted by the source schema, enqueue(Active(P,Q,L),R) = Active(P,snoc(Q,R),L). Actual emitted behavior is connected only under successful execution and the recorded compiler/runtime premises.",
        obligationMethod:"The selected source list function is reduced on Nil,X and Cons(H,T),X. The first result must be Cons(X,Nil). The second must be Cons(H,snoc(T,X)). The only induction hypothesis replaces a call to that identical compiler-bound function on the exact constructor tail T with unchanged X. Active enqueue is then reduced using that established lemma.",
        sourceBinding:"All callable/local/parameter references resolve through TypeScript compiler symbols. Helpers are reduced or independently certified; their spelling carries no authority. Recorded source hashes cover the entire admitted tree and the actual source/build mapping.",
        schemaBinding:"Nil/Cons arities, head/item equality, recursive tail and function result are checked against source-derived schemas. Schema IDs are rigid; only aliases with identical union constructor-node ID sets are equated. Generic variables are neither identified by printed name nor replaced with their bounds.",
        proofBoundary:"These are replayable obligations from a small trusted JavaScript symbolic kernel, not a Lean-verified extractor, verified TypeScript compiler, or universal native-execution guarantee.",
    },
    cases:records.map(row=>{
        const dir=resolve(root,"fixtures",row.name),target=resolve(out,row.name);
        const proof=read(resolve(target,"proof.json"));
        return {name:row.name,sourceGates:row.gates,proofVerdict:row.proofVerdict,semanticVerdict:row.semanticVerdict,
            provedListLemmas:row.provedListLemmas,
            obligations:proof.lemmas.map(lemma=>({function:lemma.function,verdict:lemma.verdict,certificateSha256:lemma.certificateSha256,
                cases:lemma.obligations.map(obligation=>({constructor:obligation.constructor,established:obligation.established,reason:obligation.reason??null,issue:obligation.issue??null})),dependencies:lemma.dependencies})),
            activeObligation:{established:proof.activeObligation?.established??false,reason:proof.activeObligation?.reason??null,issue:proof.activeObligation?.issue??null},
            sourceAdmission:row.sourceAdmission,replay:row.replay,
            runtimeComparisons:row.runtimeComparisons,sourceEmittedMatches:row.sourceEmittedMatches,relationMatches:row.relationMatches,
            counterexample:row.counterexample,
            proof:file(resolve(target,"proof.json")),witnesses:file(resolve(target,"witnesses.json")),result:file(resolve(target,"result.json")),
            certificate:row.certificate.certificate,
            sourceFiles:walk(resolve(dir,"src")).map(file),
            emittedFiles:walk(resolve(dir,"dist")).filter(path=>path.endsWith(".js")).map(file),
            rawGates:["check","build","lint"].flatMap(command=>[file(resolve(target,`${command}.stdout.txt`)),file(resolve(target,`${command}.stderr.txt`))]),
        };
    }),
    frozenConnections:collected.connections.map(row=>({...row,proof:file(row.proofPath)})),
    distinctionFromMembership:"All final source fixtures pass TypeScript and production lint, including reorder/drop/duplicate/ignored-item mutations. Those gates preserve the declared ID/data domains but do not imply FIFO insertion. The independently stated source relation distinguishes these mutations without naming them or enumerating witness inputs in its proof algorithm.",
    unknownControl:"The unsupported equivalent condition branches on the symbolic phase tag and returns the same existing phase on either branch. It passes the ordinary gates and all 54 concrete insertion comparisons, but the small reducer deliberately returns unknown rather than treating unrecognized reduction as disproof.",
    replay:"replayFifoProof accepts primitive JSON text, checks proof-kernel/specification identity, recomputes obligations from the exact current source and build graph, and compares the complete recorded certificate. Altering the recorded expected normal form fails replay.",
    trustedPremises:firstProof.trust,
    runtimeDiscipline:collected.runtimeDiscipline,
    generatedWrappers:"Runtime witnesses use frozen explicit generic-instantiation certificates. Generated verification-only wrapper lint outcomes remain in each certificate, separately from the original source fixture lint outcomes; the wrappers are not application requirements or new effect privileges.",
    limits:[
        "Only insertion into an already active queue is established. No proof of drain consumption, total request ordering through the whole generator, request-ID uniqueness, native async scheduling, SWR reachability, or external-library effects is made.",
        "Structural induction is over ideal finite constructor trees. It does not guarantee successful Node recursion for every finite input: host stack/memory and JSON/interpreter resource limits still apply. Runtime evidence consists of 540 bounded JSON-data comparisons.",
        "The symbolic fragment is deliberately incomplete. Unknown may mean a real violation, unsupported valid factoring, an unmatched schema, or a resource boundary; only an actual decoded source/emitted counterexample is labelled a refutation.",
        "The proof kernel, compiler binder/schema extraction, existing purity gate, hashing, official compiler and runtime remain trusted. No mechanically verified metatheorem or full observational/reference-identity equivalence is claimed.",
    ],
    historicalAttempts:[
        {name:"initial-exact-schema-ID",scope:"Original append obligations passed, but active lifting was unknown because two transparent list aliases had different node IDs and identical constructor-node sets. The retained kernel/proof precede the narrow alias-identity repair.",files:[file(resolve(out,"attempt-01-alias-identity/fifo-source.mjs")),file(resolve(out,"attempt-01-alias-identity/proof.json"))]},
        {name:"initial-fixture-wording",scope:"Long alpha names produced only line-length findings; the first foreign same-name helper ignored its item and triggered a dead-slot finding. Final alpha names are shorter and the foreign helper now prepends using both inputs. Earlier source/emitted bytes and result diagnostics remain retained; original certificate paths in historical results are historical records and may now contain the regenerated final certificate.",
            files:walk(resolve(out,"attempt-02-initial-fixtures")).filter(path=>path.endsWith(".ts")||path.endsWith(".js")||path.endsWith(".json")||path.endsWith(".txt")).map(file)},
    ],
    retainedImplementationFiles:[resolve(experiments,"fifo-source.mjs"),... ["CONFIG.pkl","package.json","prepare.mjs","run.mjs","write-report.mjs","fixtures.json"].map(path=>resolve(root,path))].map(file),
    retainedEvidence:[file(resolve(out,"run-results.json"))],
    priorResearchReport:file(resolve(experiments,"generator-flow-report.json")),
};
writeFileSync(resolve(experiments,"fifo-source-results.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({report:"fifo-source-results.json",results:report.results}));
