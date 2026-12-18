import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hash } from "./standalone.mjs";
import { artifactHashes, independentAssertions, lintEvidence, schedulerLineage } from "./evidence.mjs";

export function completeReport(root, partial) {
    const { standalone, pipelines, migration, parityRecords, commands, admission } = partial;
    const mutant = "control-mutated-count-stage";
    const positive = rows => rows.filter(row => row.scenario !== mutant).length;
    const control = rows => rows.filter(row => row.scenario === mutant).length;
    const expectations = independentAssertions(standalone, pipelines);
    const counts = {
        standaloneScenarios: standalone.length,
        standaloneSourceMigrationScenarios: migration.observations.length,
        standaloneSourceMigrationExcluded: migration.exclusions.length,
        standaloneSourceMigrationCalls: migration.records.length,
        pipelineScenarios: pipelines.observations.length,
        countMutationControls: pipelines.controls.length,
        pureSourceInterpretedEmittedCalls: parityRecords.length,
        purePositiveCalls: positive(parityRecords),
        pureMutationControlCalls: control(parityRecords),
        pipelineSourceCalls: pipelines.sourceRecords.length,
        pipelinePositiveSourceCalls: positive(pipelines.sourceRecords),
        pipelineMutationSourceCalls: control(pipelines.sourceRecords),
        pipelineSourceJoins: pipelines.sourceJoins.length,
        pipelinePositiveSourceJoins: positive(pipelines.sourceJoins),
        pipelineMutationSourceJoins: control(pipelines.sourceJoins),
        independentAssertions: expectations.length,
    };
    const dependencies = ["pure-adt-number.mjs", "pure-number-wire.mjs", "pure-adt-checker.mjs", "pure-ts-checker.mjs", "pure-state-source.mjs", "pure-adt-number-results.json", "pure-state-source-results.json", "promise-scheduling-report.json"];
    return {
        schema: "progress-state-integration/1", status: "frozen-for-independent-review", counts, ...partial,
        schedulerLineage: schedulerLineage(root), lintEvidence: lintEvidence(commands),
        independentExpectations: expectations, hashes: artifactHashes(root),
        dependencyHashes: Object.fromEntries(dependencies.map(file => [file, hash(readFileSync(join(root, "../..", file)))])),
        compiler: { path: admission.compilerPath, version: admission.compilerVersion, sha256: hash(readFileSync(admission.compilerPath)) },
        runtime: {
            node: process.version, versions: process.versions, platform: process.platform, arch: process.arch, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            clock: "Every clock reply is explicit primitive Number transcript data. No wall-clock or local-date arithmetic is part of this witness.",
            nativeEventLoop: "Pristine native Promise/queueMicrotask; 20 queued pulse observers per pipeline and one setImmediate turn to observe drained chains. The model caps a scenario at 100 FIFO jobs; no fairness/unbounded liveness theorem.",
        },
        observationContract: {
            state: "Two identified progress locations and two file locations. Shared versus distinct locations drive accesses. Compare all primitive tuple fields via lossless Number wire including NaN, infinities and signed zero.",
            requests: "Ordered clock/listener operation, receiver relation, arguments and current state at request. Old last-report is captured before clock; progress reads live state after reply/reentry; timestamp is committed before listener.",
            results: "Report completion or preserved scalar count; chosen thrown reason labels; final state; ordered native events/pulses and numeric stage values. Unused carrier arrays and their externally observable identities are projected away by the pure model. Migration replay retains and checks their location aliases.",
            scheduling: "No FIFO job runs while a synchronous report/completion frame waits for its supplied reply. Then adoption/finally restoration/Promise.all jobs remain present as in 57. Selected native reactions convert synchronous throws to rejection.",
            reentry: "Standalone scripts synchronously invoke selected owned closures on the same current store. Tested nested calls return normally; outer clock/listener may then throw. The 12 pipeline fixtures have no boundary-triggered reentry; they join source-AST stage/store to scheduler for normal and abrupt replies.",
        },
        countProjection: {
            sourceFlow: ["prior promise value", "completed[0]", "Promise.resolve(deps[1])", "Promise.all tuple[1]", "completion count[0]", "returned carrier[1][0]", "selector result", "increment input", "input+1", "output observer"],
            premise: "One selected closed transferFold chain, primitive Number count, no retained Promise-value observer in the declared contract needs the old count after increment. Every preceding numeric stage preserves the same value. One live register therefore suffices here; all gate/adoption/reaction control states remain.",
            evidence: "Every numeric stage is retained from actual source telemetry and compared exactly. The payload-state mutation control changes 2 to 99 after gate: pulse/events/state remain equal but native numeric flow/result reject 100 versus 3. This is not a source-code mutant.",
            exclusion: "Not general Promise payload semantics, multiple overlapping transferFold chains, escaped count observers or heterogeneous Promise values.",
        },
        loweringEquation: {
            original: "progressReporterFor computes a fresh progress tuple after clock even when due=false.",
            replacement: "resumeTime calls reportAt/measure only when due=true.",
            premise: "Primitive Number arithmetic is total/noncoercive; no getter, proxy, conversion or host operation occurs in omitted computation. Its unused fresh tuple identity and operation counts are excluded from observations.",
            conclusion: "Omitting this discarded snapshot preserves observed state/result/requests/events. Existing below/at/above-interval and reentrant-old-timestamp fixtures discriminate the decision. No global minimum claim.",
        },
        claims: [
            "20 finite standalone native/pure state-and-request traces agree; 19 also replay exact source AST through the frozen migration engine. File mutation-after-capture remains native/pure only.",
            "12 finite native Promise pipelines agree with admitted immutable scheduler/progress source on numeric flow, state, payloads, reason labels and pulse placement. Each report/completion stage and its owned helper calls also advance the same persistent source-AST world at live scheduler boundaries.",
            "Actual complete/reporter/due/speed/progressOf/progressSend bodies are extracted. Native oracle changes are retained telemetry and erased scaffold typing. No host network/filesystem transfer executes.",
            "Pure TypeScript source is admitted by the ordinary Number ADT grammar. Retained interpreted/emitted calls agree via lossless wire. Mutable source is separately admitted to the migration grammar, not declared pure authoring code.",
            "Official check/build pass separately for main/native/migration projects. Official production lint still rejects the experiment; partitioned diagnostics are retained.",
        ],
        limitations: [
            "Finite executable correspondence and selected observed equations, not TypeScript compiler soundness, automatic whole-program migration, all Number inputs or all Promise schedules.",
            "Scheduler is a handwritten closed-source model inherited from 57, not AST-extracted arbitrary Promise code. AST replay covers synchronous owned graph; native extracted composition supplies scheduling evidence.",
            "The supplied listener continues into owned web/collections code: assignment, JSON.stringify, iteration and response.write. Its body remains unresolved downstream work. Clock and listener requests are explicit research boundaries, not sanction to designate arbitrary owned functions external or pure.",
            "No executable callback input enters the pure model. Trusted finite boundary drivers run the chosen reentrant actions; migration continuations contain closed IR/environment/heap refs.",
            "Chosen error labels do not prove arbitrary thrown JS value/identity correspondence. Clock normal replies must be primitive Numbers; migration validates result bounds. No host nontermination, starvation or external error model is proved.",
            "Native dependency-array and migration-heap receiver relations are checked. Pure receiver descriptors do not admit arbitrary this-sensitive mutation, replacement of captured slots or unknown host aliases.",
            "Native mocks return pristine Promise objects. Structural IAsyncPromise typing does not prove this for an imported library; thenable/proxy/subclass/hostile Promise behavior is excluded.",
            "Special Number values are broad API adversaries, not claimed reachable from connectedRun initialization. Ordinary shared-location layout represents its wiring; distinct-location tests exercise broader factory contracts.",
            "File size changed after closure capture is native/pure only: migration has no generic host write operation. The 19 migrated cases retain current shared state across suspend/reentry/throw.",
            "Finite pulse observer placement is part of the observation contract; equal settled values alone do not imply equal schedules. 57's gate-normalization counterexample remains frozen separately.",
        ],
    };
}
