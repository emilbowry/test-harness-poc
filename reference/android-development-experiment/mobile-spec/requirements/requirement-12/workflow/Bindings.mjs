import {mock} from "node:test";
import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath, pathToFileURL} from "node:url";
import {commands, objects} from "./Storage.mjs";
import {decodeWorkSyncRequest} from "@visaris/contracts/api-contract";
import {
    compareCreatedAt,
    composeNote,
    deriveDatumIdFromDigests,
    deriveWorkflowId,
    noteText,
    noteVerdict,
    parseNote,
    withNoteMeta
} from "@visaris/ontology";
import {descendentWorkflowPacket, joinWorkflowPackets} from "@visaris/descendent-packet";
import {rootedDescendentWorkflowPacket, workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {initialiseWorkflowStructure} from "@visaris/workflow-initialization";

async function loadApplied() {
    const source = fileURLToPath(new URL(".", import.meta.url));
    const dir = mkdtempSync(source + ".applied-");
    const shared = "./libraries/services-shared/";
    const aliases = {
        "workflow-cohort-settlement": shared + "workflow-cohort-settlement/src/index.ts",
        "workflow-observation": shared + "workflow-observation/src/control.ts",
        "work-hot-store/lifecycle": shared + "work-hot-store/src/lifecycle.ts",
        "api-gateway-boundary": shared + "api-gateway-boundary/src/index.ts",
        "workflow-runtime/sync": shared + "workflow-runtime/src/sync.ts",
        "workflow-runtime": shared + "workflow-runtime/src/index.ts",
        "workflow-admission": "./libraries/data-model/applied/workflow/admission/src/proposal.ts",
        "workflow-settlement": "./libraries/data-model/applied/workflow/settlement/src/boundary.ts",
        "telemetry": shared + "telemetry/src/index.ts",
        "work-hot-store": shared + "work-hot-store/src/index.ts",
    };
    try {
        const out = dir + "/entry.mjs";
        writeFileSync(source + "./libraries/data-model/applied/workflow/package.json", '{"sideEffects":false}');
        writeFileSync(source + shared + "package.json", '{"sideEffects":false}');
        execFileSync("esbuild", ["--bundle", "--format=esm", "--platform=node", "--outfile=" + out,
            "--packages=external", "--log-level=error",
            ...Object.entries(aliases).map(([name, path]) => "--alias:@visaris/" + name + "=" + path)
        ], {cwd: source, input: `
            export {createHandler as createCohortHandler} from "./services/workflow-cohort/src/handler.ts";
            export {syncWorkflow} from "@visaris/workflow-runtime/sync";
            export {createHandler as createSyncHandler} from "./services/work-sync/src/handler.ts";
            export {createForkHandler, createPrefixHandler} from "./services/workflow-lambda/src/handler.ts";
            export {AuthorizationError} from "@visaris/api-gateway-boundary";
            export {ColdWorkAccess} from "@visaris/workflow-runtime";
            export {ValkeyHotStore} from "@visaris/work-hot-store";
            export {S3WorkArchiveStore} from "./libraries/services-shared/work-archive-store/src/work-archive-store.ts";
            export {admitWorkSync} from "./libraries/data-model/applied/workflow/admission/src/proposal.ts";
            export {createBoundaryDatum} from "./libraries/data-model/applied/workflow/settlement/src/boundary.ts";
        `});
        return await import(pathToFileURL(out));
    } finally {
        // The V8 reader needs the emitted source until the disposable archive is retired.
        if (!process.env.NODE_V8_COVERAGE) rmSync(dir, {recursive: true, force: true});
    }
}
const svc = await loadApplied();
const {admitWorkSync, createBoundaryDatum} = svc;

// The complete inputs reach the identity functions, including all fields
// whose variation should leave the addresses unaffected.
export function deriveIdentities({wfLeft, wfRight, dLeft, dRight}) {
    return {
        workflowLeft: deriveWorkflowId(wfLeft),
        workflowRight: deriveWorkflowId(wfRight),
        datumLeft: deriveDatumIdFromDigests(dLeft),
        datumRight: deriveDatumIdFromDigests(dRight)
    };
}

function toMetaObj(m) {
    return {
        ...(m.verdict === null ? {} : {verdict: m.verdict}),
        ...(m.materials.length ? {materials: m.materials.map(e => ({name: e.name, cost: e.finite ? e.cost : Infinity}))} : {}),
        ...(m.timeSpent === null ? {} : {time_spent: m.timeFinite ? m.timeSpent : Infinity})
    };
}

function toRawMetaJson(m) {
    const parts = [];
    if (m.verdict !== null) parts.push(`"verdict":${JSON.stringify(m.verdict)}`);
    if (m.materials.length) {
        const ms = m.materials.map(e => `{"name":${JSON.stringify(e.name)},"cost":${e.finite ? e.cost : "1e309"}}`);
        parts.push(`"materials":[${ms.join(",")}]`);
    }
    if (m.timeSpent !== null) parts.push(`"time_spent":${m.timeFinite ? m.timeSpent : "1e309"}`);
    return `[[META {${parts.join(",")}}]]`;
}

export function noteCodec({kind, meta, patch, prose, raw}) {
    let encoded;
    if (kind === "compose") encoded = composeNote(toMetaObj(meta), prose);
    else if (kind === "merge") encoded = withNoteMeta(composeNote(toMetaObj(meta), prose), toMetaObj(patch));
    else if (kind === "parse-raw") encoded = raw;
    else if (kind === "parse-meta") encoded = toRawMetaJson(meta) + prose;
    else throw new Error("Unknown note input kind: " + kind);
    const parsed = parseNote(encoded);
    return {
        composedIsNull: encoded === null,
        composedHasPrefix: typeof encoded === "string" && encoded.startsWith("[[META "),
        verdict: parsed.meta.verdict ?? null,
        materialNames: (parsed.meta.materials ?? []).map(m => m.name),
        materialCosts: (parsed.meta.materials ?? []).map(m => m.cost),
        timeSpent: parsed.meta.time_spent ?? null,
        text: parsed.text,
        extractedText: noteText(encoded),
        extractedVerdict: noteVerdict(encoded) ?? null
    };
}

// Sorting a set of rows by its structured key keeps duplicates and every
// field of every row. Never impose ordering on view tuples or evidence.
function canonical(rows) {
    const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
    return {
        ...rows,
        nodes: rows.nodes.toSorted((a, b) => compare(a.node, b.node)),
        relations: rows.relations.toSorted((a, b) => compare(a.parent, b.parent) || compare(a.child, b.child)),
        datums: rows.datums.toSorted((a, b) => compare(a.id, b.id)),
        holdings: rows.holdings.toSorted((a, b) => compare(a.node, b.node) || compare(a.datum, b.datum))
    };
}

export function packetAlgebra({a, b, c, anchors, cut}) {
    const ab = joinWorkflowPackets(a, b);
    const rooted = rootedDescendentWorkflowPacket(a, new Set(anchors), new Set([cut]));
    return {
        selfJoin: canonical(joinWorkflowPackets(a, a)),
        leftGroup: canonical(joinWorkflowPackets(ab, c)),
        rightGroup: canonical(joinWorkflowPackets(a, joinWorkflowPackets(b, c))),
        joinedAb: canonical(ab),
        joinedBa: canonical(joinWorkflowPackets(b, a)),
        descendant: canonical(descendentWorkflowPacket(a, new Set(anchors))),
        rooted: canonical(rooted),
        workflowId: workflowIdFromRootPrefix({nodes: rooted.nodes, relations: rooted.relations, cut})
    };
}

function prefixRows(n) {
    return [{
        node: n.node, nominal_id: n.nominal_id ?? null,
        configuration_id: n.configuration_id, workflow_id: n.workflow_id,
        index: n.meta_data.index ?? null, views: n.meta_data.views,
        datumCount: n.data.size, childCount: n.children.length
    }, ...n.children.flatMap(prefixRows)];
}

export function initialiseAndAdmit({init, boundary, held, push, authorEmail}) {
    const tree = initialiseWorkflowStructure(init);
    const marker = createBoundaryDatum(boundary);
    const admitted = admitWorkSync({held, push: decodeWorkSyncRequest(push), authorEmail});
    return {prefix: prefixRows(tree), marker, rows: admitted.rows, transitioned: admitted.transitionedDatumIds};
}

export function decodeProposal(input) {
    try {
        return decodeWorkSyncRequest(input);
    } catch (error) {
        // Preserve failures unrelated to rejecting the submitted delta.
        if (error instanceof RangeError && /delta/i.test(error.message)) return null;
        throw error;
    }
}

export function chronologyCompare({left, right}) {
    return compareCreatedAt({createdAt: left}, {createdAt: right});
}

function asPrefix({facts, cut, configurationId, publicationId}) {
    return {...facts, cut, configurationId, ...(publicationId === null ? {} : {publicationId})};
}
function asDurable({settled, tenant, workflowId, configurationId, initialOpening, publicationId}) {
    return {...settled, tenant, workflowId, configurationId,
        ...(initialOpening === null ? {} : {initialOpening}),
        ...(publicationId === null ? {} : {publicationId})};
}
function event(caller, pid, workflowId, payload) {
    return {requestContext: {authorizer: {jwt: {claims: {iss: "https://issuer.invalid", sub: caller.subject}}}},
        pathParameters: {pid, workflowId}, body: JSON.stringify(payload)};
}
function directory(caller) {
    return {
        resolveProject: async () => caller.role === null ? {kind: "administrator"} : {kind: "worker", roleIndex: caller.role},
        accountDetails: async () => ({email: caller.email})
    };
}
function active(rows, recovered = null) {
    const {workflowId, configurationId, members, nodes, relations, datums, holdings} = rows;
    return {workflowId, configurationId, members, recovered, rows: canonical({nodes, relations, datums, holdings})};
}
async function current(hot, project, workflowId) {
    const rows = await hot.read(project, workflowId);
    if (!rows) return null;
    const snapshot = await hot.readRows(project, workflowId);
    return active(rows, snapshot.recoveredInitialOpening ?? null);
}
function stores(terminalPhase) {
    const hot = new svc.ValkeyHotStore({...commands(), ping: async () => "PONG"});
    const storage = objects();
    const archive = new svc.S3WorkArchiveStore({
        ...storage, get: async key => {
            const bytes = await storage.getIfPresent(key);
            if (!bytes) throw new Error("Missing object");
            return bytes;
        }
    }, async () => terminalPhase);
    return {hot, archive, cold: new svc.ColdWorkAccess(archive)};
}

// Exercise the deployed request handler, including membership selection,
// admission, the unchanged hot-store programs and durable archive reads.
// The only injected failures are the first read and the external retirement
// signal. A competing write, when supplied, occurs after the initial read.
export async function recoverCheckout(q) {
    const {project, workflowId, caller} = q;
    const {hot, archive, cold} = stores(1);
    if (q.stored) await archive.writeWorkflow(asDurable(q.stored));
    for (const member of q.priorMembers) {
        const prefix = q.recovery;
        if (!await hot.recoverInitialOpening(project, workflowId, member, prefix.configurationId,
            q.stored.initialOpening.id, prefix.facts)) throw new Error("Prior recovery failed");
    }
    let withdrawal;
    for (const member of q.departures) withdrawal = await hot.removeMember(project, workflowId, member);
    if (q.clearTerminal) await hot.clearTerminal(project, workflowId, withdrawal.token);
    let reads = 0, resumptions = 0;
    const published = [];
    const handler = svc.createSyncHandler({
        ...directory(caller),
        hot: {
            readRows: async (...args) => {
                reads++;
                if (q.readFails && reads === 1) throw new Error("Active store unreachable");
                return hot.readRows(...args);
            },
            sync: hot.sync.bind(hot)
        },
        initialRecovery: {
            hotBuffer: {ensure: async () => { resumptions++; }},
            cold,
            hot: {
                acceptingContributions: async () => !q.retiring && await hot.acceptingContributions(),
                recoverInitialOpening: async (...args) => {
                    if (q.competing) {
                        const {install, member, recover} = q.competing;
                        if (recover) {
                            if (!await hot.recoverInitialOpening(project, workflowId, member,
                                install.configurationId, install.facts.datums[0].id, install.facts)) {
                                throw new Error("Competing recovery failed");
                            }
                        } else {
                            await hot.initialise(project, workflowId, install.configurationId, install.facts);
                        }
                    }
                    return hot.recoverInitialOpening(...args);
                }
            }
        },
        observation: {admit: async (publication, evidence) => published.push({
            project: publication.projectId, active: active(publication.rows),
            subject: evidence.subject, contributions: evidence.datumIds
        })}
    });
    await handler(event(caller, project, workflowId, {...q.upload,
        ...(q.recovery === null ? {} : {recovery: asPrefix(q.recovery)})}));
    return {reads, resumptions, active: await current(hot, project, workflowId), published};
}

function durableSnapshot(snapshot) {
    if (!snapshot) return null;
    const {tenant, workflowId, configurationId, publicationId, initialOpening, nodes, relations, datums, holdings} = snapshot;
    return {tenant, workflowId, configurationId, publicationId: publicationId ?? null, initialOpening: initialOpening ?? null,
        settled: canonical({nodes, relations, datums, holdings})};
}

export async function openWorkflow(q) {
    const {hot, archive, cold} = stores(q.terminalPhase);
    const {account, tenant} = q;
    const intent = asPrefix(q.intent);
    const workflowId = workflowIdFromRootPrefix(intent);
    if (q.previous) await archive.writeWorkflow(asDurable(q.previous));
    if (q.live) {
        await hot.initialise(tenant, q.live.workflowId, q.live.configurationId, q.live.rows);
        for (const id of q.live.members) {
            if (!await hot.fork(tenant, q.live.workflowId, id, q.live.configurationId, 0)) throw new Error("Prior fork failed");
        }
        if (q.withdrawing) await hot.withdrawCohort(tenant, q.live.workflowId, "close");
    }
    const notifications = [];
    const ports = {...directory(account), hot, cold, now: () => q.now,
        observation: {admit: async (publication, evidence) => notifications.push({
            project: publication.projectId, active: active(publication.rows),
            subject: evidence.subject, contributions: evidence.datumIds
        })}};
    const handler = q.fork ? svc.createForkHandler(ports) : svc.createPrefixHandler(ports);
    let status;
    try {
        const response = await handler(event(account, tenant, workflowId, intent));
        status = response?.statusCode ?? 204;
    } catch (error) {
        if (!(error instanceof svc.AuthorizationError)) throw error;
        status = 403;
    }
    return {status, notifications,
        latest: await current(hot, tenant, workflowId),
        snapshot: durableSnapshot(await cold.read(workflowId)),
        completion: durableSnapshot(await archive.readProjectArchive(tenant, workflowId, q.completionTime))};
}

export async function storeEvidence(q) {
    const {hot, archive, cold} = stores(q.terminal);
    const {tenant, workflowId, configurationId} = q.prior;
    await archive.writeWorkflow(asDurable(q.prior));
    await hot.initialise(tenant, workflowId, configurationId, q.before);
    const publication = await svc.syncWorkflow({hot}, tenant, workflowId, q.email, decodeWorkSyncRequest(q.incoming));
    const visible = await current(hot, tenant, workflowId);
    await cold.withWorkflow(workflowId, port => port.settle(q.settling));
    const contributed = await cold.contributedWorkflowIds(tenant, q.querySubject, q.queryEmail);
    return {
        published: publication === null ? null : active(publication.rows),
        active: visible,
        persisted: durableSnapshot(await cold.read(workflowId)),
        contributed
    };
}

// Drive the administrative routes and read both public stores afterwards.
// The production withdrawal token is the service clock's ISO instant.
// Virtualise only Date while the handler runs and restore it even on error.
export async function administerCohort(q) {
    const {tenant, workflowId, configurationId} = q.previous;
    const {hot, archive, cold} = stores(q.policy.roles.length);
    await archive.writeWorkflow(asDurable(q.previous));
    await hot.initialise(tenant, workflowId, configurationId, q.active);
    for (const subject of q.cohort) {
        if (!await hot.fork(tenant, workflowId, subject, configurationId, q.forkStage)) throw new Error("Initial fork failed");
    }
    const authorisations = [], updates = [], settlements = [];
    const handler = svc.createCohortHandler({
        hot, cold, hotBuffer: {drained: async () => false},
        authorizeAdministrative: async (principal, project) => {
            authorisations.push([principal.subject, project]);
            if (!q.permission) throw new svc.AuthorizationError("Project access denied");
        },
        accountDetails: async subject => ({email: `${subject}@example.invalid`, displayName: `Worker ${subject}`}),
        configuration: async id => {
            if (id !== q.policy.configuration_id) throw new Error("Unknown configuration");
            return q.policy;
        },
        publishedProject: async (publication, project, id) => {
            if (publication !== q.previous.publicationId || project !== tenant || id !== configurationId) {
                throw new Error("Unknown project lifecycle");
            }
            return {[project]: q.lastStage};
        },
        observation: {
            admit: async p => updates.push(active(p.rows)),
            publish: async p => settlements.push({
                project: p.projectId, terminal: p.terminal, published: active(p.workflow)
            })
        }
    });
    const isRead = q.command.action === "read";
    const request = event({subject: q.actor}, tenant, workflowId, isRead ? undefined : q.command);
    request.requestContext.http = {method: isRead ? "GET" : "POST"};
    const subpath = (isRead || "subject" in q.command) ? "cohort" : "administration";
    request.rawPath = `/projects/${tenant}/workflows/${workflowId}/${subpath}`;
    let status, roster = [];
    mock.timers.enable({apis: ["Date"], now: Date.parse(q.time)});
    try {
        const res = await handler(request);
        status = res.statusCode;
        if (isRead && status === 200) {
            const body = JSON.parse(res.body);
            roster = body.roster;
        }
    } catch (error) {
        if (!(error instanceof svc.AuthorizationError)) throw error;
        status = 403;
    } finally {
        mock.timers.reset();
    }
    return {status, authorisations, roster, updates, settlements,
        current: await current(hot, tenant, workflowId),
        stored: durableSnapshot(await cold.read(workflowId)),
        completion: durableSnapshot(await archive.readProjectArchive(tenant, workflowId, q.time))};
}
