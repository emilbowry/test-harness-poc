import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath, pathToFileURL} from "node:url";
import {
    EmissionSchedule,
    hotRepairPacketsPerSecond,
    missingProbability,
    phaseReturnProbability,
    phaseTransitions,
    transmissionRates,
    witnessGap
} from "@visaris/emission-scheduling";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {contentHash} from "@visaris/contracts";
import {configurationIdentity, projectRuntimeConfiguration} from "@visaris/configuration";
import {objects as baseObjects} from "./Storage.mjs";

async function loadServices() {
    const source = fileURLToPath(new URL(".", import.meta.url));
    const dir = mkdtempSync(source + ".net-");
    const shared = "./libraries/services-shared/";
    const s3Stub = dir + "/s3-stub.mjs";
    writeFileSync(s3Stub, "export class S3ObjectStore {} export function evidenceObjectStoreFromEnvironment(){ throw new Error() }\n");
    const ports = dir + "/offline.mjs";
    // Transport constructors carry the original command payload. Only the
    // in-memory document port below executes reads or atomic writes.
    writeFileSync(ports, `
        export class DynamoDBClient {}
        export class ConditionalCheckFailedException extends Error {}
        export class UsernameExistsException extends Error {}
        export class CognitoIdentityProviderClient {}
        export {Command as AdminCreateUserCommand, Command as AdminGetUserCommand, Command as AdminResetUserPasswordCommand,
            Command as AdminSetUserPasswordCommand, Command as PutCommand, Command as DeleteCommand,
            Command as ScanCommand, Command as UpdateCommand};
        export let database;
        export function useDatabase(db) { database = db }
        export const DynamoDBDocumentClient = {from: () => ({send: command => database.send(command)})};
        export class Command { constructor(input) { this.input = input } }
        export {Command as GetCommand, Command as QueryCommand, Command as TransactWriteCommand};
        export const createServiceTelemetry = () => ({});
        export const withLambdaTelemetry = (_, handler) => handler;
        export function populateWorkflowPrefix() { throw new Error("History cannot create work") }
    `);
    const environment = {
        TENANT_ISSUER: "issuer-a", DEVELOPER_ISSUER: "dev", TENANT_APP_CLIENT_ID: "mobile",
        DEVELOPER_APP_CLIENT_ID: "tool", AUTHZ_TABLE_NAME: "accounts", MEMBERSHIPS_TABLE_NAME: "grants",
        SUBJECT_MEMBERSHIPS_INDEX_NAME: "subjects", AWS_REGION: "local"
    };
    const aliases = {
        "api-gateway-boundary": shared + "api-gateway-boundary/src/index.ts",
        "account-directory": shared + "account-directory/src/index.ts",
        "lambda-environment": shared + "lambda-environment/src/index.ts",
        "telemetry/service": ports,
        "workflow-runtime": ports,
        "workflow-runtime/partial-workflow": shared + "workflow-runtime/src/partial-workflow.ts",
        "telemetry": shared + "telemetry/src/index.ts",
        "work-hot-store": shared + "work-hot-store/src/index.ts",
        "configuration-authoring": shared + "configuration-authoring/src/index.ts",
        "s3-object-store": s3Stub
    };
    try {
        const out = dir + "/entry.mjs";
        writeFileSync(source + shared + "package.json", '{"sideEffects":false}');
        execFileSync("esbuild", ["--bundle", "--format=esm", "--platform=node", "--outfile=" + out,
            "--packages=external", "--log-level=error", "--define:process.env=" + JSON.stringify(environment),
            "--alias:@aws-sdk/client-cognito-identity-provider=" + ports,
            "--alias:@aws-sdk/client-dynamodb=" + ports, "--alias:@aws-sdk/lib-dynamodb=" + ports,
            ...Object.entries(aliases).map(([name, path]) => "--alias:@visaris/" + name + "=" + path)
        ], {cwd: source, input: `
            export {
                AuthorizationError, AuthenticationError, gatewayHandler, validateGatewayIdentityClaims,
                encodeOpaquePageCursor, decodeOpaquePageCursor, boundedPageLimit, jsonResponse
            } from "./libraries/services-shared/api-gateway-boundary/src/index.ts";
            export {
                ConfigurationImportConflictError, ConfigurationImportValidationError, ConfigurationRootUnavailableError,
                prepareGlobalConfigurationImport, publishGlobalConfigurationImport, downloadRootConfiguration
            } from "./libraries/services-shared/configuration-authoring/src/index.ts";
            export {S3GlobalConfigurationStore} from "./libraries/services-shared/captured-configuration-store-s3/src/global-configuration.ts";
            export {S3PinnedConfigurationStore} from "./libraries/services-shared/captured-configuration-store-s3/src/index.ts";
            export {S3WorkArchiveStore} from "./libraries/services-shared/work-archive-store/src/work-archive-store.ts";
            export {useDatabase} from "${ports}";
            export {createHandler as archiveEndpoint} from "./services/administrative-archive-delivery/src/handler.ts";
            export {handler as meEndpoint} from "./services/current-account/src/index.ts";
            export {createContributionHistoryHandler} from "./services/workflow-lambda/src/handler.ts";
            export {ColdWorkAccess} from "./libraries/services-shared/workflow-runtime/src/cold-access.ts";
            export {WorkPhotoStore} from "./libraries/services-shared/work-photo-store/src/index.ts";
            export {createAccountOperations, createWorkerAccountAdmission, createTenantAdministrationAuthority,
                createTenantMembershipReader} from "./libraries/services-shared/account-directory/src/index.ts";
            export {WorkflowObservationControl, ObservationStream, WorkflowObservation} from "./libraries/services-shared/workflow-observation/src/index.ts";
        `});
        return await import(pathToFileURL(out));
    } finally {
        // The V8 reader needs the emitted source until the disposable archive is retired.
        if (!process.env.NODE_V8_COVERAGE) rmSync(dir, {recursive: true, force: true});
    }
}
const svc = await loadServices();

function fullObjects() {
    const base = baseObjects();
    return {
        ...base,
        async get(key) {
            const bytes = base.getIfPresent(key);
            if (bytes === null) throw new Error("Missing object: " + key);
            return bytes;
        },
        remove() {},
        objectsPage: (prefix) => ({objects: base.keysUnder(prefix).map(key => ({key})), nextContinuationToken: null}),
        presignGet: ({key}) => "https://presigned.invalid/" + key
    };
}

// ---- 13.1.1-5: Gateway claims & handler ----
export async function gatewayClaims(q) {
    const policy = {
        tenant: {issuer: q.tenantIss, clientId: q.tenantAud},
        developer: {issuer: q.devIss, clientId: q.devAud}
    };
    const decodeTime = t => t.kind === "epoch" ? t.sec : t.text;
    const decodeAmr = a => a === null ? undefined
        : a.kind === "list" ? a.items
        : a.kind === "csv" ? a.raw
        : JSON.stringify(a.items);
    const claims = {
        iss: q.iss, sub: q.sub, aud: q.aud, token_use: q.tokenUse,
        iat: decodeTime(q.iat), exp: decodeTime(q.exp),
        ...(q.authTime === null ? {} : {auth_time: q.authTime}),
        ...(q.acr === null ? {} : {acr: q.acr}),
        ...(q.amr === null ? {} : {amr: decodeAmr(q.amr)})
    };
    let principal = null;
    try {
        principal = svc.validateGatewayIdentityClaims(claims, policy, q.nowSec);
    } catch (e) {
        if (!(e instanceof svc.AuthenticationError)) throw e;
    }
    const origNow = Date.now;
    Date.now = () => q.nowSec * 1000;
    try {
        const handler = svc.gatewayHandler(async () => {
            if (q.handlerForbids) throw new svc.AuthorizationError("Forbidden");
            return svc.jsonResponse(200, {ok: true});
        }, policy);
        const res = await handler({
            path: "/test", httpMethod: "GET",
            headers: q.requestOrigin === null ? {} : {origin: q.requestOrigin},
            stageVariables: {allowedOrigins: q.allowedOrigins.join(",")},
            requestContext: {requestTimeEpoch: q.nowSec * 1000, authorizer: {claims}}
        });
        return {
            principal,
            statusCode: res.statusCode,
            cachePolicy: res.headers?.["cache-control"] ?? null,
            corsOrigin: res.headers?.["access-control-allow-origin"] ?? null,
            vary: res.headers?.["vary"] ?? null
        };
    } finally {
        Date.now = origNow;
    }
}

// ---- 13.1.6: Pagination cursor & bounded limit ----
export function gatewayPagination({cursor, limitTenths, maxLimit}) {
    const decode = cursor.kind === "null" ? null
        : cursor.kind === "round-trip" ? svc.encodeOpaquePageCursor(cursor.encodeKind, cursor.payload)
        : cursor.kind === "envelope" ? Buffer.from(JSON.stringify(cursor.document)).toString("base64url")
        : cursor.raw;
    let cursorOk = false, decodedValue = null;
    try {
        decodedValue = svc.decodeOpaquePageCursor(cursor.decodeKind ?? "any", decode);
        cursorOk = true;
    } catch (e) {
        if (!(e instanceof Error) || e.message !== "Invalid pagination cursor") throw e;
    }
    let limitOk = false, acceptedLimit = null;
    try {
        acceptedLimit = svc.boundedPageLimit(limitTenths / 10, maxLimit);
        limitOk = true;
    } catch (e) {
        if (!(e instanceof Error) || !e.message.startsWith("Page limit must be an integer")) throw e;
    }
    return {cursorOk, decodedValue, limitOk, acceptedLimit};
}

// ---- 13.2.1-6: Emission scheduling ----
export function emissionScheduling(q) {
    const sched = new EmissionSchedule();
    for (const ev of q.events) {
        if (ev.op === "include") sched.include(ev.key, {period: ev.period, maximum: ev.maximum, multiplier: ev.multiplier}, ev.now);
        else if (ev.op === "emit") sched.emitted(ev.key, ev.now);
        else if (ev.op === "reset") sched.reset(ev.key, ev.now);
        else if (ev.op === "remove") sched.remove(ev.key);
        else if (ev.op === "retain") sched.retain(new Set(ev.keys));
    }
    const eligible = sched.eligible(q.queryNow).sort();
    const delay = sched.delay(q.queryNow) ?? null;

    const missing = missingProbability({missing: q.possMissingPct / 100, attempts: q.possAttempts, received: q.possReceived}, q.lossPct / 100);
    const missingPpm = Math.round(missing * 1_000_000);

    const priorGap = {missing: 0.8, from: q.gapFrom, attempts: q.gapAttempts};
    const afterGap = witnessGap(priorGap, q.gapWitness, 1800, 0.01);

    const assumptions = {completionProbability: 0.99, horizonSeconds: 100, wireLossProbability: 0.01};
    const fullRate = transmissionRates(
        [{units: q.rateUnits, missing: 1, weight: 1, bytes: q.rateBytes, remainingSeconds: q.rateRemainingSec}],
        assumptions, q.rateBandwidth, 1
    );
    const attRate = transmissionRates(
        [{units: q.rateUnits, missing: 1, weight: q.rateWeightPct / 100, bytes: q.rateBytes, remainingSeconds: q.rateRemainingSec}],
        assumptions, q.rateBandwidth, q.rateActivityPct / 100
    );
    const micros = x => Math.round(x * 1_000_000);

    const trans = phaseTransitions(q.caps, q.curPhase, q.inherited, 0.1, 0.2)
        .map(e => ({phase: e.phase, probBp: Math.round(e.probability * 10000)}));
    const retProb = phaseReturnProbability(q.caps, q.curPhase, q.targetPhase, q.inherited, 0.1, 0.2);

    const repair = hotRepairPacketsPerSecond(10, q.datumLoss, q.cacheLoss, 0.99);
    return {
        eligible, delay, missingPpm,
        gapFromAfter: afterGap.from,
        gapAttemptsAfter: [...afterGap.attempts],
        gapMissingPpm: micros(afterGap.missing),
        deadlineMissed: attRate.deadlineMissed,
        baselineFeasible: attRate.baselineFeasible,
        attempts: attRate.attempts[0],
        requiredMicro: micros(attRate.requiredBytesPerSecond),
        fullMicro: micros(fullRate.rates[0]),
        attenuatedMicro: micros(attRate.rates[0]),
        transitions: trans,
        returnPpm: micros(retProb),
        repairMicro: micros(repair)
    };
}

// ---- 13.3.1-6: CAS global publication and retained settlement pins ----
export async function publicationLifecycle(q) {
    const objects = fullObjects();
    const pinned = new svc.S3PinnedConfigurationStore(objects);
    const store = new svc.S3GlobalConfigurationStore(objects, pinned);
    const principal = {issuer: "https://auth.example.invalid/dev", subject: "maintainer-1"};
    const notifications = [];
    let fail = false;
    const ports = {
        store,
        resolveMaintainer: async () => {},
        authorizeRoot: async () => {},
        notifyPublication: async ({affectedRootIds}) => {
            notifications.push([...affectedRootIds]);
            if (fail) throw new Error("Notification service offline");
            return [];
        }
    };
    const prepare = projects => svc.prepareGlobalConfigurationImport(ports, principal, JSON.stringify(projects));
    const publish = (prep, head) => svc.publishGlobalConfigurationImport(ports, principal, JSON.stringify({
        configurationId: prep.candidate.configuration_id, head
    }));
    const initial = await prepare(q.initialProjects);
    await publish(initial, initial.head);
    const before = (await store.readCurrent()).head;

    // Resolve each pin exactly as a consumer of the scoped delivery would.
    const download = async () => {
        try {
            return await svc.downloadRootConfiguration(ports, principal, q.downloadRoot);
        } catch (e) {
            if (!(e instanceof svc.ConfigurationRootUnavailableError)) throw e;
            return null;
        }
    };
    const lookup = async delivery => {
        if (delivery === null) return [];
        const {publicationId, configuration, projectPolicy} = delivery;
        const runtime = configurationIdentity(projectRuntimeConfiguration(configuration, projectPolicy));
        const stored = await pinned.read(runtime);
        const counts = await store.publishedProject(publicationId, configuration.entryId, stored.configuration_id);
        return Object.keys(counts).sort().map(root => ({root, count: counts[root]}));
    };
    const runtimeOf = async delivery => {
        if (delivery === null) return null;
        const {configuration, projectPolicy} = delivery;
        const runtime = configurationIdentity(projectRuntimeConfiguration(configuration, projectPolicy));
        const stored = await pinned.read(runtime);
        return stored.configuration_id === runtime ? runtime : "mismatch";
    };
    const earlier = await download();
    const earlierRuntime = await runtimeOf(earlier);
    notifications.length = 0;
    fail = q.notifyFails;

    const persisted = [];
    const write = store.prepareCandidate.bind(store);
    store.prepareCandidate = async candidate => {
        const saved = await write(candidate);
        persisted.push(await store.readCandidate(saved.configuration_id));
        return saved;
    };
    let prep = null;
    try {
        prep = await prepare(q.candidateProjects);
    } catch (e) {
        if (!(e instanceof svc.ConfigurationImportValidationError)) throw e;
    }
    let result = "validation", issues = [];
    if (prep !== null) {
        try {
            const response = await publish(prep, {
                publicationId: q.staleHeadId ? prep.candidate.configuration_id : prep.head.publicationId,
                etag: q.staleEtag ? "superseded" : prep.head.etag
            });
            result = "published";
            issues = response.postCommitIssues.map(issue => issue.operation);
        } catch (e) {
            if (!(e instanceof svc.ConfigurationImportConflictError)) throw e;
            result = "conflict";
        }
    }
    const after = (await store.readCurrent()).head;
    const mismatched = async () => {
        try {
            await store.publishedProject(after.publicationId, q.downloadRoot, before.publicationId);
            return "accepted";
        } catch (e) {
            if (!(e instanceof svc.ConfigurationImportConflictError)) throw e;
            return "conflict";
        }
    };
    // An unrelated pin must fail before and after delivery, whether retention
    // is eager or lazy. Valid earlier pins remain resolvable after publication.
    let mismatchResult = q.queryBeforeDownload ? await mismatched() : null;
    const current = await download();
    const currentRuntime = await runtimeOf(current);
    if (!q.queryBeforeDownload && q.queryMismatchCfg && current !== null) mismatchResult = await mismatched();
    const contentId = id => id === before.publicationId ? "previous"
        : id === prep?.candidate.configuration_id ? "candidate" : id;
    const pubSlot = id => (result === "published" && id === prep?.candidate.configuration_id) ? "candidate"
        : id === before.publicationId ? "previous" : id;
    const runtimeLabel = currentRuntime === null ? null
        : currentRuntime === "mismatch" ? "mismatch"
        : (earlierRuntime !== null && currentRuntime === earlierRuntime) ? "previous" : "candidate";
    return {
        result, storedCandidates: persisted.length,
        head: contentId(after.publicationId),
        publication: current === null ? null : pubSlot(current.publicationId),
        runtime: runtimeLabel,
        label: current?.configuration.semanticNames[q.downloadRoot] ?? null,
        versionChanged: before.etag !== after.etag,
        contentChanged: after.publicationId !== before.publicationId,
        notifications, issues,
        downloadResult: current === null ? "unavailable" : "downloaded",
        entry: current?.configuration.entryId ?? null,
        entities: current === null ? [] : current.configuration.entities.map(e => e.id).sort(),
        roles: current === null ? [] : current.projectPolicy.roles,
        retainedCounts: await lookup(current),
        previousCounts: await lookup(earlier),
        mismatchResult
    };
}

// Read only public snapshot and completion APIs, after every write and restart.
// The object key is a storage locator outside the contribution payload.
export async function archiveDelivery({roleCount, steps}) {
    const archive = new svc.S3WorkArchiveStore(fullObjects(), async () => roleCount);
    const times = [], published = [], restarted = [];
    const read = async ({tenant, workflowId}) => {
        const entries = [];
        for (const at of times) {
            const found = await archive.readProjectArchive(tenant, workflowId, at);
            if (found === undefined) entries.push(null);
            else {
                const {objectKey, completedAt, ...rows} = found;
                entries.push({completedAt, rows});
            }
        }
        return {
            current: await archive.readWorkflow(workflowId),
            active: await archive.readProjectActiveWorkflows(tenant),
            latest: await archive.latestCompletion(tenant, workflowId) ?? null,
            entries
        };
    };
    for (const s of steps) {
        await archive.publish(s.rows);
        times.push(s.at);
        published.push(await read(s.rows));
        if (s.restartAfter !== null) {
            await archive.initialiseWorkflow(s.restartAfter, async () => s.mayRestart);
            restarted.push(await read(s.rows));
        }
    }
    return {published, restarted};
}

// ---- 13.5.1-3: Workflow observation control wake-window retries ----
export async function observationControl(statuses) {
    let attempts = 0;
    const retryDelays = [];
    const origFetch = globalThis.fetch;
    const origTimer = globalThis.setTimeout;
    globalThis.fetch = async () => ({status: statuses[attempts++] ?? 500});
    globalThis.setTimeout = (fn, ms) => { retryDelays.push(ms); queueMicrotask(fn); return 0; };
    try {
        const control = new svc.WorkflowObservationControl("https://obs.example.invalid");
        let succeeded = false;
        try {
            await control.contributions("proj-1", "worker-1", ["wf-1"]);
            succeeded = true;
        } catch (e) {
            if (!(e instanceof Error) || !e.message.startsWith("Workflow observation control failed: ")) throw e;
        }
        return {succeeded, attempts, retryDelays};
    } finally {
        globalThis.fetch = origFetch;
        globalThis.setTimeout = origTimer;
    }
}
// The service receives monotonic instants. Capture each attempt at the
// authority port and every emitted frame. No transport or wall time is used.
async function clocked(run) {
    const saved = Date.now;
    let now = 0;
    Date.now = () => now;
    try { return await run(t => { now = t; }); }
    finally { Date.now = saved; }
}

export async function leaseAccess(q) {
    return clocked(async advance => {
        const opened = [], checks = [], denied = [], emissions = [];
        const revoked = new Error("tenant authority denied");
        let allowed = q.connect, calls = opened;
        const authority = async (subject, project) => {
            if (subject !== q.subject || project !== q.project) throw new Error("Authority scope changed");
            calls.push(Date.now());
            if (!allowed) throw revoked;
        };
        const stream = new svc.ObservationStream(new svc.WorkflowObservation({authorize: authority}));
        const attempt = async (name, action) => {
            try { await action(); }
            catch (e) {
                if (e !== revoked) throw e;
                denied.push(name);
            }
        };
        await attempt("connect", () => stream.connect(q.subject, q.project, "session", () => emissions.push(Date.now())));
        if (q.renewAt !== null) {
            advance(q.renewAt);
            allowed = q.renew;
            await attempt("renew", () => stream.renew(q.subject, q.project,
                {lease: "session", active: true, workflows: [], configurations: []}));
        }
        calls = checks;
        advance(q.tickAt);
        allowed = q.authorised;
        await attempt("tick", () => stream.tick());
        if (q.renewAccess) {
            advance(q.tickAt + 1);
            allowed = true;
            await attempt("tick", () => stream.tick());
        }
        return {opened, checks, denied, emissions};
    });
}

export async function leaseIsolation({first, second}) {
    return clocked(async () => {
        const stream = new svc.ObservationStream(new svc.WorkflowObservation({authorize: async () => {}}));
        const left = [], right = [];
        const listen = (a, out) => stream.connect(a.subject, a.project, "shared",
            frame => out.push(...frame.contributedWorkflowIds));
        await listen(first, left);
        await listen(second, right);
        stream.contributions(first.project, first.subject, ["one"]);
        stream.contributions(second.project, second.subject, ["two"]);
        return {left, right};
    });
}

export async function leaseResume({first, elapsed, subsequent}) {
    return clocked(async advance => {
        const initial = [], resumed = [];
        const observation = new svc.WorkflowObservation({authorize: async () => {}});
        const stream = new svc.ObservationStream(observation);
        const listen = out => stream.connect("alice", "north", "session", frame => {
            if (frame.workflows.length || frame.partial.length) throw new Error("Closed work emitted as active");
            out.push(frame.closedWorkflows ?? []);
        });
        observation.recordClosures("north", [first]);
        await stream.renew("alice", "north", {lease: "session", localWorkflowIds: [first.workflowId],
            active: true, configurations: [], workflows: []});
        const disconnect = await listen(initial);
        await stream.tick();
        disconnect();
        advance(elapsed);
        await stream.tick();
        if (subsequent !== null) observation.recordClosures("north", [subsequent]);
        await listen(resumed);
        await stream.tick();
        return {initial, resumed};
    });
}

// Materialise the F* hierarchy as the observation service's two independent
// inputs, its account-scoped configuration and a hot publication.
async function admittedWork(q, request, get) {
    const tree = [q.root, q.dispatch, q.detail];
    const kinds = ["Project", "Dispatch", "Detail"];
    const types = ["project-type", "dispatch-type", "detail-type"];
    const policy = {
        configuration_id: q.runtime, kinds, dispatchKind: kinds[1], roles: q.stages,
        capabilities: Object.fromEntries(q.stages.map(role => [role, {commit: true, propagate: true}])),
        workerAccountCaps: Object.fromEntries(q.stages.map(role => [role, 3])),
        photosPerWorkerPerEntity: 4, views: [{id: "side", values: [{id: q.view}]}], semanticNames: {},
        entities: [
            ...types.map((id, i) => ({id, category: "type", kind: kinds[i], children: []})),
            ...tree.map((id, i) => ({id, category: "term", typeId: types[i], kind: kinds[i],
                children: i + 1 === tree.length ? [] : [{childKind: kinds[i + 1], ordered: false,
                    members: [{id: tree[i + 1]}]}]}))
        ]
    };
    const nodes = tree.map(node => ({node, meta_data: {views: [q.view], severity: "low", location: "n/a"}}));
    const relations = tree.slice(1).map((child, i) => ({parent: tree[i], child}));
    const workflowId = workflowIdFromRootPrefix({nodes, relations, cut: q.dispatch});
    const datums = [{id: "opening", createdBy: "workflow@visaris.system", createdAt: "2026-01-01T01:00:00.000Z",
        witness: "workflow@visaris.system", note: null, delta: 0, photos: []}];
    const holdings = [{node: q.root, datum: "opening"}];
    if (request) {
        datums.push({id: request.pictureId, createdBy: "bob", createdAt: "2026-01-01T01:00:01.000Z",
            witness: "bob@example.invalid", note: "photo report", photos: request.reference, delta: 1},
        {id: request.messageId, createdBy: "bob", createdAt: "2026-01-01T01:00:02.000Z",
            witness: "bob@example.invalid", note: "text report", photos: [], delta: 1});
        holdings.push({node: q.dispatch, datum: request.pictureId}, {node: q.detail, datum: request.messageId});
    }
    const observation = new svc.WorkflowObservation({
        authorize: async () => {},
        configuration: async id => id === q.runtime ? policy : null,
        photos: {get}
    });
    await observation.admit({workflowId, projectId: q.root, configurationId: q.runtime,
        incarnation: "instance", sequence: 1, members: q.members,
        rows: {nodes, relations, datums, holdings}});
    return {observation, workflowId};
}

export async function leaseScope(q) {
    return clocked(async () => {
        const {observation, workflowId} = await admittedWork(q);
        const ids = config => config.entities.map(entity => entity.id);
        const prefix = w => ({cut: w.cut, configuration: w.configuration_id, nodes: w.nodes.map(n => n.node),
            partialConfig: w.partial_configuration ? ids(w.partial_configuration) : null});
        const info = await observation.information(q.subject, q.root,
            q.requested ? [{workflowId}] : [], new Set(q.known ? [q.runtime] : []));
        return {
            pins: info.bootstrap.configurations.map(c => ({id: c.configuration_id, entities: ids(c)})),
            joined: info.bootstrap.workflows.map(prefix),
            partial: info.bootstrap.partial.map(prefix),
            details: info.workflows.map(w => w.current.nodes.map(n => n.node)),
            afterMembers: (await observation.coordinates(q.root)).map(w => w.members)
        };
    });
}

export async function observationFrames(q) {
    return clocked(async () => {
        const {source: work} = q;
        const bytes = new Map(q.available.map(p => [p.id, Uint8Array.from(p.bytes)]));
        const barrier = Promise.withResolvers();
        const {observation, workflowId} = await admittedWork(work, q, async id => {
            await barrier.promise;
            if (!bytes.has(id)) throw new Error("Image unavailable");
            return bytes.get(id);
        });
        const stream = new svc.ObservationStream(observation);
        const notifications = [], prefixDatums = [], prefixHoldings = [], before = [], after = [];
        let sink = before, finished = false;
        const datumEvidence = d => ({
            id: d.id, createdBy: d.createdBy, createdAt: d.createdAt, witness: d.witness,
            note: d.note ?? null, photos: [...d.photos], delta: d.delta
        });
        const receive = frame => {
            notifications.push(...(frame.contributedWorkflowIds ?? []));
            for (const row of [...frame.workflows, ...frame.partial]) {
                prefixDatums.push(row.datums.map(datumEvidence));
                prefixHoldings.push(row.holdings);
            }
            if (frame.facts || frame.photos) {
                sink.push((frame.facts ?? []).map(fact => ({
                    workflow: fact.workflowId === workflowId ? "current" : fact.workflowId,
                    nodes: fact.nodes.map(n => n.node), relations: fact.relations,
                    holdings: fact.holdings, datums: fact.datums.map(datumEvidence),
                    photos: (frame.photos ?? []).map(photo => [...photo])
                })));
            }
        };
        await stream.connect(work.subject, work.root, "session", receive);
        const tick = stream.tick().then(() => { finished = true; });
        // Drain the ready microtasks while bytes are still withheld. Neither
        // time nor an arbitrary count of promise turns determines readiness.
        await new Promise(resolve => setImmediate(resolve));
        stream.contributions(work.root, work.subject, ["another-visit"]);
        const completedBeforeRelease = finished;
        if (q.during === "replace") await stream.connect(work.subject, work.root, "session", frame => receive(frame));
        if (q.during === "close") observation.recordClosures(work.root, [
            {workflowId, configurationId: work.runtime, completedAt: "2026-01-01T01:05:00.000Z"}
        ]);
        sink = after;
        barrier.resolve();
        await tick;
        await new Promise(resolve => setImmediate(resolve));
        return {prefixDatums, prefixHoldings, notifications, before, after, finished: completedBeforeRelease};
    });
}


// Offline document port. The service allocates stage places and chooses
// conditional writes. The port implements only the request primitives it uses.
const tables = {authorizationTable: "accounts", membershipsTable: "grants", tenantIssuer: "issuer-a"};
const principalOf = subject => ({issuer: tables.tenantIssuer, subject});
const accountOf = subject => ({...principalOf(subject), displayName: subject, email: subject + "@example.invalid"});
const accountKey = subject => JSON.stringify([tables.tenantIssuer, subject]);
class ConditionFailed extends Error {}
function directory(accounts, grants) {
    let documents = new Map();
    const key = (table, row) => JSON.stringify([table, ...(table === "accounts" ? [row.sub] : [row.projectId, row.subject])]);
    for (const [user, accountType] of accounts) {
        const sub = accountKey(user);
        documents.set(key("accounts", {sub}), {...accountOf(user), sub, accountType});
    }
    const used = new Map();
    for (const grant of grants) {
        const {tenant: projectId, roleIndex} = grant;
        const subject = accountKey(grant.subject);
        const row = {projectId, subject, accountSubject: grant.subject, issuer: "issuer-a", roleIndex};
        documents.set(key("grants", row), row);
        if (roleIndex !== undefined) {
            const stage = JSON.stringify([projectId,roleIndex]);
            const position = used.get(stage) ?? 0;
            used.set(stage, position+1);
            const slot = {projectId, subject: "__worker-role-slot:" + roleIndex + ":" + position, holder: subject};
            documents.set(key("grants", slot), slot);
        }
    }
    return {
        rows: () => [...documents.values()].filter(row => row.accountSubject !== undefined),
        async send({input}) {
            if (input.Key) return {Item: documents.get(key(input.TableName, input.Key))};
            if (input.KeyConditionExpression) {
                const params = input.ExpressionAttributeValues;
                const Items = [...documents.values()].filter(row => input.IndexName
                    ? row.projectId !== undefined && row.subject === params[":subject"]
                    : row.projectId === params[":projectId"] && row.subject?.startsWith(params[":prefix"]));
                return {Items};
            }
            const next = new Map(documents);
            for (const step of input.TransactItems) {
                const [[operation, change]] = Object.entries(step);
                const id = key(change.TableName, change.Key ?? change.Item);
                const prior = documents.get(id);
                const names = change.ExpressionAttributeNames;
                const values = change.ExpressionAttributeValues;
                const test = term => {
                    const missing = /^attribute_not_exists\((#\w+)\)$/.exec(term);
                    if (missing) return prior?.[names[missing[1]]] === undefined;
                    const match = /^(#\w+) = (:\w+)$/.exec(term);
                    if (!match) throw new Error("Unknown condition " + term);
                    return prior?.[names[match[1]]] === values[match[2]];
                };
                if (change.ConditionExpression && !change.ConditionExpression.split(" OR ").some(
                    terms => terms.split(" AND ").every(test))) throw new ConditionFailed();
                if (operation === "Put") next.set(id, change.Item);
                else if (operation === "Delete") next.delete(id);
                else if (operation === "Update") {
                    const [, name, token] = /^SET (#\w+) = (:\w+)$/.exec(change.UpdateExpression);
                    next.set(id, {...change.Key, ...prior, [names[name]]: values[token]});
                } else if (operation !== "ConditionCheck") throw new Error("Unsupported transaction command");
            }
            documents = next;
            return {};
        }
    };
}
const tenantPolicy = {tenant: {issuer: "issuer-a", clientId: "mobile"}, developer: {issuer: "dev", clientId: "tool"}};
async function authenticatedGet(endpoint, subject, path, extra = {}) {
    const original = Date.now;
    Date.now = () => 100000;
    try {
        const claims = {iss: "issuer-a", sub: subject, token_use: "id", aud: "mobile", iat: 1, exp: 200};
        return await endpoint({path, httpMethod: "GET", headers: {}, ...extra,
            requestContext: {requestTimeEpoch: 100000, authorizer: {claims}}});
    } finally {
        Date.now = original;
    }
}
const identity = subject => ({authorizer: {jwt: {claims: {sub: subject, iss: "issuer-a"}}}});
export async function archiveLinks({rows, project, administered, at}) {
    const issued = [];
    const signedByUrl = new Map();
    const rawObjects = fullObjects();
    const objects = {...rawObjects, presignGet: async ({key, expiresIn}) => {
        const present = await rawObjects.getIfPresent(key);
        if (present === null) throw new Error("Presigned missing object: " + key);
        const url = "https://read.invalid/item-" + issued.length;
        issued.push({key, expiresIn});
        signedByUrl.set(url, {key, expiresIn});
        return url;
    }};
    const pins = new svc.S3PinnedConfigurationStore(objects);
    const runtimeBody = {
        kinds: ["Project", "Dispatch"], dispatchKind: "Dispatch", roles: ["r0", "r1"],
        capabilities: {r0: {commit: true, propagate: true}, r1: {commit: true, propagate: false}},
        workerAccountCaps: {r0: 2, r1: 2}, photosPerWorkerPerEntity: 4,
        views: [{id: "dim", values: [{id: "north"}, {id: "inside"}]}], semanticNames: {},
        entities: [
            {id: "type-proj", category: "type", kind: "Project", children: []},
            {id: "type-disp", category: "type", kind: "Dispatch", children: []},
            {id: rows.tenant, category: "term", kind: "Project", typeId: "type-proj",
                children: [{childKind: "Dispatch", ordered: false, members: [{id: "route-end"}]}]},
            {id: "route-end", category: "term", kind: "Dispatch", typeId: "type-disp", children: []}
        ]
    };
    const configId = configurationIdentity(runtimeBody);
    await pins.write({...runtimeBody, configuration_id: configId});
    const photoStore = new svc.WorkPhotoStore(objects);
    const labelToDigest = new Map();
    const digestToEntry = new Map();
    for (const d of rows.datums) {
        for (const label of d.photos) {
            if (!labelToDigest.has(label)) {
                const bytes = new TextEncoder().encode("photo-bytes:" + label);
                const digest = contentHash(bytes);
                await photoStore.put(bytes);
                labelToDigest.set(label, digest);
                digestToEntry.set(digest, {label, bytes});
            }
        }
    }
    const storedRows = {
        ...rows,
        configurationId: configId,
        datums: rows.datums.map(d => ({...d, photos: d.photos.map(label => labelToDigest.get(label))}))
    };
    const archive = new svc.S3WorkArchiveStore(objects, async () => 2);
    await archive.publish(storedRows);
    const principal = "administrator";
    const db = directory([[principal, "Administrator"]], [{subject: principal, tenant: administered}]);
    const endpoint = svc.archiveEndpoint({archive, photos: photoStore,
        presignConfiguration: id => pins.presignRead(id),
        authorizeAdministrative: svc.createTenantAdministrationAuthority(db, tables)});
    const response = await authenticatedGet(svc.gatewayHandler(endpoint, tenantPolicy), principal, "/archive", {
        pathParameters: {pid: project, workflowId: storedRows.workflowId}, queryStringParameters: {completedAt: at}});
    const status = response.statusCode;
    const body = JSON.parse(response.body);
    let archiveReadable = false, configReadable = false;
    const evidence = [];
    if (status === 200) {
        const archSigned = signedByUrl.get(body.archive_url);
        if (archSigned) {
            const archDoc = JSON.parse(new TextDecoder().decode(await rawObjects.get(archSigned.key)));
            archiveReadable = archDoc.workflowId === storedRows.workflowId && archDoc.configurationId === configId;
        }
        const cfgSigned = signedByUrl.get(body.configuration?.url);
        if (cfgSigned) {
            const cfgDoc = JSON.parse(new TextDecoder().decode(await rawObjects.get(cfgSigned.key)));
            configReadable = cfgDoc.configuration_id === configId && body.configuration?.configuration_id === configId;
        }
        for (const item of body.evidence ?? []) {
            const picSigned = signedByUrl.get(item.url);
            const expected = digestToEntry.get(item.digest);
            if (picSigned && expected) {
                const fetched = await rawObjects.get(picSigned.key);
                if (Buffer.compare(Buffer.from(fetched), Buffer.from(expected.bytes)) === 0) {
                    evidence.push(expected.label);
                } else evidence.push("corrupt:" + expected.label);
            } else evidence.push("unknown:" + item.digest);
        }
        evidence.sort();
    }
    return {
        status,
        issuedCount: issued.length,
        lifetimes: [...new Set(issued.map(i => i.expiresIn))].sort((a, b) => a - b),
        workflow: body.workflow_id ?? null,
        at: body.completed_at ?? null,
        archiveReadable,
        configReadable,
        evidence
    };
}

export async function workHistory({subject, works, local, completed, project}) {
    const archive = new svc.S3WorkArchiveStore(fullObjects(), async () => 2);
    for (const step of completed) {
        await archive.publish(step.rows);
        if (step.restartAfter) await archive.initialiseWorkflow(step.restartAfter, async () => step.mayRestart);
    }
    const cold = new svc.ColdWorkAccess({
        latestCompletion: (p, id) => archive.latestCompletion(p, id),
        readProjectActiveWorkflows: async p => p === project ? works : []
    });
    return clocked(async () => {
        const stream = new svc.ObservationStream(new svc.WorkflowObservation({authorize: async () => {}}));
        const direct = [], other = [], foreign = [], closures = [];
        const listen = (person, root, out) => stream.connect(person, root, "history",
            frame => out.push(frame.contributedWorkflowIds));
        await listen(subject, project, direct);
        await listen(subject + "-other", project, other);
        await listen(subject, "elsewhere", foreign);
        const endpoint = svc.createContributionHistoryHandler({
            cold, resolveProject: async () => ({kind: "worker"}), accountDetails: async user => accountOf(user),
            observation: {contributions: async (p, user, ids, closed) => {
                stream.contributions(p, user, ids, closed);
                if (closed !== undefined) closures.push(...closed);
            }}
        });
        await endpoint({requestContext: identity(subject), pathParameters: {pid: project},
            queryStringParameters: local.length ? {localWorkflowIds: local.join(",")} : {}});
        return {direct, other, foreign, closures};
    });
}

export async function currentAccount({subject, administrator, memberships}) {
    const users = [...new Set([subject, ...memberships.map(m => m.subject)])];
    svc.useDatabase(directory(users.map(user => [user, administrator ? "Administrator" : "Worker"]), memberships));
    try {
        const res = await authenticatedGet(svc.meEndpoint, subject, "/me");
        if (res.statusCode !== 200) throw new Error("Unexpected account status " + res.statusCode);
        return JSON.parse(res.body);
    } catch (e) {
        if (!(e instanceof Error) || !/^stored (Worker|Administrator) .+ holds no tenant memberships$/.test(e.message)) throw e;
        return null;
    } finally {
        svc.useDatabase(undefined);
    }
}
export async function workerCapacity({workers, limits, desired, move, followUp}) {
    const db = directory(workers.map(w => [w.subject, "Worker"]), workers);
    const read = svc.createTenantMembershipReader(db, tables);
    const operations = svc.createAccountOperations({
        authorizeTenantAdministration: async () => {}, memberships: {read},
        workerInputs: async project => project !== desired.tenant ? undefined :
            {roles: limits.map((_, roleIndex) => ({roleIndex})), workerAccountCaps: limits},
        accounts: {resolve: async email => accountOf(email.split("@")[0])},
        workerAdmission: svc.createWorkerAccountAdmission(db, tables)
    });
    const caller = principalOf("administrator");
    const runOp = async (target, isMove) => {
        try {
            return isMove ? await operations.reassignWorker(caller, target.tenant, target.subject, target.roleIndex) :
                await operations.create(caller, target.tenant, {kind: target.kind, roleIndex: target.roleIndex,
                    email: accountOf(target.subject).email});
        } catch (e) {
            if (!(e instanceof ConditionFailed) && !(e instanceof Error &&
                /^(This worker stage|worker role [0-9]+) has no configured places$/.test(e.message))) throw e;
            return null;
        }
    };
    const admission = await runOp(desired, move);
    const followUpAdmission = followUp === null ? null : await runOp(followUp, false);
    const stored = await Promise.all(db.rows().map(row => read(row.accountSubject, row.projectId)));
    return {admission, followUpAdmission, stored};
}
