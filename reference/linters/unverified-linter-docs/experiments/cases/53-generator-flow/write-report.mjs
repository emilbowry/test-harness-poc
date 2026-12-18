import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=dirname(fileURLToPath(import.meta.url));
const experiments=resolve(root,"../..");
const relativeFixture="cases/53-generator-flow";
const relativeResults="results/53-generator-flow";
const out=resolve(experiments,relativeResults);
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const hash=path=>createHash("sha256").update(readFileSync(path)).digest("hex");
const file=path=>({path,sha256:hash(resolve(experiments,path))});
const status=read(resolve(out,"status.json"));
const correspondence=read(resolve(out,"correspondence.json"));
const admission=read(resolve(out,"source-admission.json"));
const variants=read(resolve(out,"variant-results.json"));
const reordering=read(resolve(out,"reordering-witness.json"));
const calls=read(resolve(out,"admission-calls.json"));
for(const entry of admission.sourceAndEmittedFiles) if(hash(resolve(root,entry.path))!==entry.sha256) throw new Error(`Changed parity file ${entry.path}`);
for(const entry of correspondence.sourceFiles) if(hash(resolve(root,entry.path))!==entry.sha256) throw new Error(`Changed runtime file ${entry.path}`);
if(hash(resolve(experiments,"pure-adt-checker.mjs"))!==admission.hashesAfter.checker || hash(resolve(experiments,"pure-adt-parametric.mjs"))!==admission.hashesAfter.adapter) throw new Error("Checker changed after run");
const callCounts={};
for(const row of calls) callCounts[row.name]=(callCounts[row.name]??0)+1;
const sourceFiles=["CONFIG.pkl","package.json","src/generator/generator.types.ts","src/generator/generator.ts","dist/generator/generator.js","dist/generator/generator.types.js","native-oracle.mjs","verify-generator.mjs","verify-admission.mjs","verify-reordering.mjs","phase-mapping.json","harness-provenance.json","variant-expectations.json","prepare-evidence.mjs","run-evidence.mjs","run-admission.mjs","run-candidate.mjs","derive.mjs","normalize-types.mjs","contextual-locals.mjs","normalize-phase.mjs","narrow-stages.mjs","write-report.mjs"];
const evidence=["status.json","correspondence.json","all-traces.json","variant-results.json","source-admission.json","admission-calls.json","admission-status.json","reordering-witness.json",... ["check","build","lint","runtime","admission"].flatMap(name=>[`${name}.stdout.txt`,`${name}.stderr.txt`])];
const candidateNames=["01-generic-ids","02-explicit-arguments","03-contextual-locals","04-settlement-composition","05-common-id-phase","06-narrow-stage-results"];
const probeNames=["01-explicit-generic","02-contextual-rest","03-contextual-query","04-conditional-inference"];
const resolveCommand=name=>process.env.PATH.split(":").map(dir=>resolve(dir,name)).find(existsSync)??null;
const report={
    schemaVersion:1,title:"Truthful generic flow and phase-range narrowing in actual TypeScript generator stages",
    recordedAt:new Date().toISOString(),fixture:relativeFixture,
    status:"Official check/build/lint, narrowed-state compiler exclusions, 72 native comparisons and 742 admitted source/emitted comparisons pass; a current-linter-accepted queue reordering exposes the remaining per-request/order specification gap.",
    results:{
        officialCheckExit:status.commands.find(row=>row.command==="check"&&row.cwd===root).status,
        officialBuildExit:status.commands.find(row=>row.command==="build"&&row.cwd===root).status,
        officialLintExit:status.commands.find(row=>row.command==="lint"&&row.cwd===root).status,
        productionLintFindings:0,nativeCases:correspondence.cases,nativeMatches:correspondence.equalCases,
        old48Matches:correspondence.oldModelEqualCases,old51Matches:correspondence.old51EqualCases,
        compilerFixtures:variants.variants.length,compilerPositiveControls:variants.variants.filter(row=>row.expectedPass).length,
        compilerRejectionControls:variants.variants.filter(row=>!row.expectedPass).length,compilerExpectationsMatched:variants.allMatched,
        researchSourceAccepted:admission.admission.accepted,ownedFunctionsChecked:admission.admission.functions.length,
        closedCorpusCertificates:Object.keys(admission.certificates).length,publicStageCalls:admission.calls,
        interpretedEmittedMatches:admission.equalCalls,admittedNativeMatches:admission.nativeEqualScenarios,
        admittedOld48Matches:admission.old48EqualScenarios,admittedOld51Matches:admission.old51EqualScenarios,
        admissionProcessExit:read(resolve(out,"admission-status.json")).status,
        reorderingCurrentLintExit:variants.variants.find(row=>row.name==="21-in-domain-reordering").extra.find(row=>row.command==="lint").status,
        reorderingMatchesNative:reordering.reorderedEqual,
    },
    representation:{
        prior:"Frozen case51 phase/queue/completion/settled invariants remain. This iteration adds actual function-level request-ID-domain quantification and retained trace projection, without adding runtime carrier data.",
        requestIds:"I occurs in input request, active phase, queue and output outcome types. It prevents constructing an arbitrary fixed ID for every I. An I that is a union denotes an admitted set; it does not equate a result ID to a particular selected input ID.",
        trace:"trace quantifies only L: TState<TRequestId,L> -> L. It projects the exact trace type in the incoming state, without an irrelevant ID binder.",
        commonId:"All active phase variants store their existing one request ID at index 1. terminal-success stores value and terminal-failure stores error; settlement reconstructs the original fulfilled/rejected outcome tuple. No duplicate ID or phantom carrier was added.",
        fixedPhases:"TImmediateForPhase<P> expresses actual phase outputs. beginNext yields first, resumeFirst yields second, resumeSecond awaits finally, completed stages and finallyNext terminate, finallyYield yields finally. Dispatchers return only their possible phase unions; settled dispatchers likewise retain their possible settled sums.",
        localTypeNames:"Typed generic intermediates use named families indexed by real `(typeof args)[...]` projections. This preserves the contextual generic binder without a repeated rest-domain annotation or a widened ReturnType constraint.",
        phaseMapping:file(`${relativeFixture}/phase-mapping.json`),
        immutability:"Tuple syntax is mutable TypeScript. The separate source grammar forbids mutation, and executable evidence passes reconstructed deeply frozen JSON data. No readonly-type theorem or arbitrary JavaScript object guarantee is claimed.",
    },
    productionGrammar:{
        originalFindings:27,
        resolved:"The 23 unquantified-stage findings were resolved by genuine input/output ID or trace relations. Four wide Boolean literal findings were resolved by exact settled constructors and singleton done positions. No assertions, suppressions, decorative echoes, default type arguments or fake generic carriers were used.",
        finalLint:file(`${relativeResults}/lint.stdout.txt`),
        observedLimitations:[
            "An explicit lexical generic arrow with its required typed rest parameter compiles, but staged-arrow rejects the repeated annotation under a named function alias. Removing only that annotation triggers TS7019 while lint accepts.",
            "A direct contextual typeof-args projection compiles and passes lint. A truthful conditional infer family also compiles, but triggers a constructive-elimination/refine parent-traversal crash; this is a tool crash, not a language rejection or admission.",
            "Composing settle directly as an argument to drainSettled compiles but the linter forbids nested calls. The final representation uses a common ID position and ordinary typed locals instead, avoiding duplicate computation or dummy data.",
        ],
    },
    sourceAdmission:{
        hashesBefore:admission.hashesBefore,hashesAfter:admission.hashesAfter,
        originalHashesUnchanged:admission.originalHashesUnchanged,snapshotHashesUnchanged:admission.snapshotHashesUnchanged,
        checkerAndAdapterUnchanged:admission.checkerAndAdapterUnchanged,
        sourceHashes:admission.admission.sourceHashes,
        recursiveCertificates:admission.admission.functions.filter(fn=>fn.recursiveEdges.length).map(fn=>({name:fn.name,decreasingSlot:fn.decreasingSlot,recursiveEdges:fn.recursiveEdges})),
        resourcePolicy:admission.admission.resourcePolicy,callCounts,maximumInterpreterStepsObserved:admission.maxInterpreterSteps,
        inputDiscipline:admission.inputDiscipline,typeClaim:admission.typeClaim,
        certificates:Object.entries(admission.certificates).map(([name,certificate])=>({name,certificate:certificate.certificate,accepted:certificate.accepted})),
        generatedWrapperScope:"Closed forwarding wrappers are isolated verification artifacts. Their production lint outcomes are recorded separately in each certificate; they are not required application wrappers and do not establish wrapper grammar compatibility. The original generator itself passes production lint.",
        evidence:file(`${relativeResults}/source-admission.json`),allCalls:file(`${relativeResults}/admission-calls.json`),
    },
    behavioralComparison:{
        harnessProvenance:read(resolve(root,"harness-provenance.json")),
        observations:correspondence.observations,
        claim:"The exact same 72 scenario construction block and native oracle bytes from case51/case48 are retained. Observations match native execution, the separately executed frozen48 model, and saved frozen51 model traces.",
        exclusions:"No yield-star delegation, arbitrary await/thenable or microtask scheduler, cross-producer callback, SWR filesystem cleanup, foreign library proof, or new generator mechanism was added.",
    },
    compilerEvidence:{
        procedure:"Each fixture is a separate scoped CONFIG.pkl project run through official check. The in-domain reordering control additionally runs official build/lint and emitted runtime comparison. No expected-error directives or casts.",
        fixtures:variants.variants.map(row=>({name:row.name,expectedPass:row.expectedPass,exit:row.status,matched:row.matched,extra:row.extra,
            files:["CONFIG.pkl","src/generator/generator.types.ts",...(row.fullGates?["src/generator/generator.ts","dist/generator/generator.js"]:["src/probe/probe.ts"])].map(path=>file(`${relativeResults}/compiler-fixtures/${row.name}/${path}`)),
            stdout:file(`${relativeResults}/variant-${row.name}.stdout.txt`),stderr:file(`${relativeResults}/variant-${row.name}.stderr.txt`)})),
    },
    reorderingCounterexample:{
        gates:"The same universally quantified ID-domain signatures typecheck and lint after queue append is changed to prepend.",
        originalIds:reordering.originalIds,reorderedIds:reordering.reorderedIds,
        originalEqual:reordering.originalEqual,reorderedEqual:reordering.reorderedEqual,
        interpretation:reordering.point,evidence:file(`${relativeResults}/reordering-witness.json`),
        scope:"This deliberate mutant is a rejected semantic implementation, not the final model. It proves that the final types/linter do not force FIFO or each request's yielded-value association; the native comparison detects the difference.",
    },
    retainedCandidates:candidateNames.map(name=>({name,status:read(resolve(out,name,"status.json")),files:["status.json","src/generator/generator.ts","src/generator/generator.types.ts","dist/generator/generator.js",...["check","build","lint"].flatMap(command=>[`${command}.stdout.txt`,`${command}.stderr.txt`])].map(path=>file(`${relativeResults}/${name}/${path}`))})),
    minimalProbes:probeNames.map(name=>({name,status:read(resolve(out,"probes",name,"status.json")),
        emittedScope:name==="02-contextual-rest"?"Build failed; its copied dist is not evidence of these source bytes and is not included in the report's retained emitted evidence.":"Official build succeeded; no runtime equivalence claim is made for this minimal syntax probe.",
        files:["CONFIG.pkl","src/probe/probe.types.ts","src/probe/probe.ts","run.mjs","status.json",...["check","build","lint"].flatMap(command=>[`${command}.stdout.txt`,`${command}.stderr.txt`])].map(path=>file(`${relativeResults}/probes/${name}/${path}`))})),
    limits:[
        "The final type-level invariant is narrower phase/result shape plus admitted ID-domain membership and exact trace-type projection. It is not unique inhabitance or a full transition-table specification.",
        "Queue order, exact selected request-to-output association, request-ID uniqueness, trace-history equality and all globally unreachable states remain outside the static specification. The reordering control demonstrates one of these limits with executable code accepted by the current linter.",
        "Three closed corpus instantiations and finite runtime comparisons do not establish universal parametricity or universal native equivalence. The checker/adapter are research gates, not a mechanically verified TypeScript compiler theorem.",
        "Explicit depth/node/interpreter resource limits remain; valid larger inputs can produce RESOURCE_LIMIT. Only JSON-reconstructible pure data is admitted at the verified execution boundary.",
    ],
    runtimeIdentity:{node:status.node,version:status.version,commands:Object.fromEntries(["check","build","lint","linter-ts"].map(name=>[name,resolveCommand(name)]))},
    retainedImplementationFiles:sourceFiles.map(path=>file(`${relativeFixture}/${path}`)),
    retainedEvidence:evidence.map(path=>file(`${relativeResults}/${path}`)),
};
writeFileSync(resolve(experiments,"generator-flow-report.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({report:"generator-flow-report.json",results:report.results}));
