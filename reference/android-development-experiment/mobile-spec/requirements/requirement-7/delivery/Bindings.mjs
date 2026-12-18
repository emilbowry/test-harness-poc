import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {openStore, applyPolicy, applyHistory} from "./Ports.mjs";
import {deriveDatumId} from "@visaris/ontology";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {actionAffordances, project, observeWorkflows, encodedWorkflowForkRequest} from "@visaris/local-data";
import {initialisationPlaceholder} from "./libraries/data-model/applied/local-data/dist/src/datum.js";
import {save, performAction, signOff} from "./libraries/data-model/applied/local-data/dist/src/relational/mutations.js";
import {requestWorkflowFork} from "./libraries/data-model/applied/local-data/dist/src/relational/repository.js";
import {workProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
function photoRef(store, digest) {
    const bytes = store.sample.save.content.photos[0];
    return hash(Buffer.from(bytes)) === digest ? "supplied-photo" : "address:" + digest;
}
const observed = response => observeWorkflows({response: {configurations: [], workflows: [], partial: [], ...response}});
const now = Date.parse("2026-11-18T08:06:00.000Z");
const cut = "vehicle-a";

// A planner owns a clock history. Give each independent history a fresh
// module, preserving a single instance through every call within that history.
let trial = 0;
async function planner(roleIndex, workflowIds) {
    const {outboundFrom} = await import("./libraries/data-model/applied/local-data/dist/src/relational/outbound.js?trial=" + ++trial);
    return (at = 0, resetRetryEpoch = false) => outboundFrom({
        roleIndex, workflowIds, maximumRequestBytes: 500000, resetRetryEpoch
    }, now + at);
}

function appendResponse(packet, node, root, records) {
    for (const {author, at, note, delta, root:atRoot} of records) {
        const content = {createdBy:author, createdAt:new Date(at).toISOString(), note, photos:[]};
        const id = deriveDatumId(content);
        packet.datums.push({...content,id,witness:author + "@example.invalid",delta});
        packet.holdings.push({node:atRoot ? root : node,datum:id});
    }
}

function seed(sample, {stages, history, kind, member, witness}) {
    if (stages) applyPolicy(sample, stages);
    if (history) applyHistory(sample, history);
    const w = sample.admission.body.workflow;
    // Membership observations use the identity of the *actual* prefix.
    const id = workflowIdFromRootPrefix({nodes: w.nodes, relations: w.entity_tree, cut});
    sample.admission.workflowId = w.workflow_id = id;
    if (kind === "prefix") {
        w.datums = [initialisationPlaceholder(id)];
        w.holdings[0].datum = w.datums[0].id;
        w.members = [];
    } else if (kind === "join") {
        w.members = [];
    }
    if (member === false || witness === "peer") w.members.push("peer");
}

function facts(store, changes = {}) {
    observed({facts: [{workflowId: store.workflowId, nodes: [], relations: [], holdings: [], datums: [], ...changes}]});
}

function confirmPath(store, exceptLeaf = false) {
    const w = store.sample.admission.body.workflow;
    facts(store, {nodes: w.nodes.filter(n => !exceptLeaf || n.node !== store.node),
        relations: w.entity_tree.filter(r => !exceptLeaf || r.child !== store.node)});
}

function roster(store, members, settled, later = []) {
    const w = store.sample.admission.body.workflow;
    const packet = {cut, configuration_id: w.configuration_id, members, nodes: w.nodes, relations: w.entity_tree,
        datums: [...w.datums], holdings: [...w.holdings]};
    if (settled) {
        packet.datums.push(settled);
        packet.holdings.push({node: store.node, datum: settled.id});
    }
    appendResponse(packet, store.node, w.nodes[0].node, later);
    observed({workflows: [packet]});
}

function submit(store, {roleIndex, complete, sign}, second = false) {
    const {sample, workflowId, node, subject} = store;
    const input = {workflowId, roleIndex, node};
    const actor = {actor: subject, roleIndex};
    const content = {...sample.save.content, photos: sample.save.content.photos.map(p => Uint8Array.from(p))};
    if (second) {
        content.createdAt = "2026-11-18T08:06:01.000Z";
        content.note = "Further evidence";
    }
    if (!project(workProjectionState(workflowId), actor).canSave) throw Error("Save unavailable");
    save({...input, content});
    const state = workProjectionState(workflowId);
    const matches = state.localData.datums.filter(d => d.createdBy === subject && d.note === content.note &&
        d.createdAt === content.createdAt && d.delta === undefined && d.witness === undefined);
    if (matches.length !== 1 || !matches[0].id) throw Error("Missing or ambiguous saved contribution");
    const item = matches[0];
    if (complete) {
        if (!actionAffordances(state, actor, node).controls.includes("complete")) throw Error("Complete unavailable");
        performAction({...input, createdAt: content.createdAt, control: "complete"});
    }
    if (sign && !second) {
        if (!project(workProjectionState(workflowId), actor).canSignOff) throw Error("Sign Off unavailable");
        signOff({workflowId, roleIndex});
        if (!project(workProjectionState(workflowId), actor).signedOff) throw Error("Sign Off did not take effect");
    }
    return {...item, photos: item.photos.map(hash)};
}

function receive(store, datum, peer, delta = 1) {
    const author = peer ? "peer" : store.subject;
    const item = {...datum, createdBy: author, witness: author + "@example.invalid", delta};
    if (peer) {
        item.note = "Different evidence";
        item.photos = [];
        item.id = deriveDatumId(item);
    }
    facts(store, {datums: [item], holdings: [{node: store.node, datum: item.id}]});
    return item;
}

// Reverse only the names of supplied content addresses. A foreign address
// remains distinct, including when two unknown addresses occur in one packet.
// Derive the two saved identities independently of the cached editor row.
const frame = value => String(value.length) + ":" + value;
const sequence = values => "[" + values.join("") + "]";
function contentAddress(subject, {note, createdAt, photos}) {
    const digests = [...new Set(photos.map(bytes => hash(Buffer.from(bytes))))].sort();
    return hash(sequence([sequence(note === null ? [] : [frame(note)]), sequence(digests.map(frame)),
        frame(createdAt), frame(subject)]));
}

function projection(store, plan) {
    const {emissions} = plan;
    const {sample,subject} = store;
    const {content} = sample.save;
    const w = sample.admission.body.workflow;
    const opening = w.datums[0];
    const aliases = new Map([
        [contentAddress(subject,content), "first"],
        [contentAddress(subject,{...content,note:"Further evidence",createdAt:"2026-11-18T08:06:01.000Z"}), "second"],
        [opening.id,"opening"], [store.workflowId,"current-inspection"], [w.configuration_id,"current-pin"]
    ]);
    if (aliases.size !== 5) throw Error("Ambiguous content references");
    const ref = id => aliases.get(id) ?? "address:" + id;
    const graph = p => ({
        nodes:p.nodes.map(n => n.node).sort(),
        edges:p.relations.map(({parent,child}) => ({parent,child}))
            .sort((a,b) => a.parent.localeCompare(b.parent) || a.child.localeCompare(b.child)),
        datums:p.datums.map(d => ({id:ref(d.id), createdBy:d.createdBy, createdAt:d.createdAt,
            note:d.note, photos:d.photos.map(id => photoRef(store,id)), delta:d.delta,
            witness:d.witness ?? null})),
        holdings:p.holdings.map(h => ({node:h.node, datum:ref(h.datum)}))
    });
    return {
        packets:emissions.flatMap(e => e.requests.map(p => ({
            workflow:ref(e.workflowId), ...graph(p),
            recovery:p.recovery === undefined ? null : {...graph(p.recovery),
                cut:p.recovery.cut,configurationId:ref(p.recovery.configurationId)}
        }))),
        uploads:emissions.flatMap(e => e.photos.map(data => ({
            workflow:ref(e.workflowId),photo:photoRef(store,hash(Buffer.from(data,"base64")))
        }))),
        departures:emissions.flatMap(e => e.signOffMarkers.map(m => ({
            workflow:ref(e.workflowId),marker:ref(m.workflow_id)
        })))
    };
}

// The producer exits before the consumer starts. Its receipt binds the
// expected identities for observation. Only the production ports reopen
// the persistent data, with no second admission, Save, Complete or Sign Off.
const binding = fileURLToPath(import.meta.url);
function restart(input) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "delivery-"));
    try {
        const args = [binding, join(dir, "local.sqlite"), JSON.stringify(input)];
        const snapshot = execFileSync(process.execPath, args.concat("prepare"));
        return JSON.parse(execFileSync(process.execPath, args.concat("resume"), {input: snapshot}));
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
}

function prepare(store, input) {
    confirmPath(store, !input.pathConfirmed);
    return input.save ? submit(store, input) : null;
}

async function offer(store, input, item) {
    const {workflowId, subject} = store;
    const plan = await planner(input.roleIndex, input.restart ? [] : [workflowId]);
    if (!input.photo) {
        globalThis.objectGet = keys => keys.map(() => null);
        globalThis.objectContains = keys => keys.map(() => false);
    }
    const first = plan();
    if (input.witness === "peer") receive(store, item, true);
    else if (input.witness) item = receive(store, item, false);
    if (!input.member || input.later.length) roster(store, input.member ? [subject] : ["peer"], item, input.later);
    if (input.second) {
        item = submit(store, input, true);
        if (input.secondWitness) {
            plan(2000);
            item = receive(store, item, false, 0);
        }
    }
    const last = input.elapsed ? plan(input.elapsed, input.reset) : first;
    return projection(store,last);
}

async function child(filename, encoded, step) {
    const input = JSON.parse(encoded);
    const store = openStore(step === "prepare" ? s => seed(s, input) : null, filename);
    try {
        if (step === "prepare") return {item: prepare(store, input), workflow: store.sample.admission.body.workflow};
        const {item, workflow} = JSON.parse(readFileSync(0, "utf8"));
        store.workflowId = workflow.workflow_id;
        store.sample.admission.body.workflow = workflow;
        return await offer(store, input, item);
    } finally {
        store.close();
    }
}
if (process.argv[1] === binding) process.stdout.write(JSON.stringify(await child(...process.argv.slice(2))));

export async function outbound(input) {
    if (input.restart) return restart(input);
    const store = openStore(s => seed(s, input));
    try {
        return await offer(store, input, prepare(store, input));
    } finally {
        store.close();
    }
}

export async function retry({kind, calls}) {
    const store = openStore(s => seed(s, {roleIndex: 0, kind}));
    try {
        const {workflowId, subject, node} = store;
        const plan = await planner(0, []);
        let request;
        const gap = hash("unobserved datum");
        if (kind !== "prefix") confirmPath(store);
        if (kind === "join") {
            request = encodedWorkflowForkRequest(workProjectionState(workflowId).localData, cut);
            requestWorkflowFork(request);
        }
        if (kind === "repair") facts(store, {holdings: [{node, datum: gap}]});
        let joined = false;
        const foreign = [], submitted = [], other = [];
        const counts = calls.map(t => {
            if (t.joined && !joined) {
                roster(store, [subject]);
                joined = true;
            }
            const {forks, informationRequests, emissions} = plan(t.at, t.reset);
            for (const e of emissions) {
                submitted.push(...e.requests.map(p => JSON.stringify(p)), ...e.photos, ...e.signOffMarkers.map(m => JSON.stringify(m)));
            }
            const prefixes = emissions.filter(e => e.prefix !== undefined);
            for (const f of forks) if (f.workflowId !== workflowId || f.request !== request) foreign.push(JSON.stringify(f));
            for (const r of informationRequests)
                if (r.workflowId !== workflowId || r.kind !== "datum" || r.id !== gap) foreign.push(JSON.stringify(r));
            for (const e of prefixes)
                if (e.workflowId !== workflowId || workflowIdFromRootPrefix(JSON.parse(e.prefix)) !== workflowId)
                    foreign.push(JSON.stringify(e));
            const offers = {join:forks,repair:informationRequests,prefix:prefixes};
            for (const [name,rows] of Object.entries(offers))
                if (name !== kind) other.push(...rows.map(row => JSON.stringify(row)));
            return offers[kind].length;
        });
        return {counts,foreign,submitted,other};
    } finally {
        store.close();
    }
}

// Measure the input independently of the target packer. Each contribution
// is saved and completed separately. The wire carries digests, not photo bytes.
export async function packet(input) {
    const {bytes, wide, roleIndex} = input;
    const store = openStore(s => seed(s, input));
    try {
        confirmPath(store);
        const {sample, workflowId, node, subject} = store;
        const {content} = sample.save;
        const zero = "0".repeat(64);
        const emptyNote = {id: zero, note: "", photos: [zero], createdBy: subject, createdAt: content.createdAt, delta: 0};
        const holding = {node, datum: zero};
        const overhead = Buffer.byteLength(JSON.stringify({nodes: [], relations: [],
            datums: [emptyNote, emptyNote], holdings: [holding, holding]}));
        const free = bytes - overhead;
        const sizes = [Math.floor(free / 2), Math.ceil(free / 2)];
        const items = sizes.map((size, i) => {
            content.createdAt = "2026-11-18T08:05:0" + i + ".000Z";
            content.note = wide ? "🙂".repeat(Math.floor(size / 4)) + "x".repeat(size % 4) : "x".repeat(size);
            return submit(store, {roleIndex, complete: true});
        });
        const check = {nodes: [], relations: [], datums: items.map(d => ({...d, delta: 0})),
            holdings: items.map(d => ({node, datum: d.id}))};
        if (Buffer.byteLength(JSON.stringify(check)) !== bytes) throw Error("Invalid packet-size fixture");
        const plan = await planner(roleIndex, [workflowId]);
        const {emissions} = plan();
        const packets = emissions.flatMap(e => e.requests);
        const sent = packets.flatMap(p => p.datums);
        return {
            bundles: packets.map(p => p.datums.length),
            matched: items.map(item => sent.filter(d => d.id === item.id && d.note === item.note &&
                d.createdAt === item.createdAt && d.createdBy === subject && d.delta === 0 &&
                d.photos.length === 1).length === 1),
            placed: packets.flatMap(p => p.holdings.map(h => h.node === node &&
                p.datums.filter(d => d.id === h.datum).length === 1 &&
                p.holdings.filter(v => v.datum === h.datum).length === 1)),
            photoIds: sent.flatMap(d => d.photos.map(id => photoRef(store, id))),
            uploads: emissions.flatMap(e => e.photos.map(data => photoRef(store, hash(Buffer.from(data, "base64")))))
        };
    } finally {
        store.close();
    }
}

import * as client from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";

export async function decisionAtCommit(input) {
    const store = openStore(sample => seed(sample, input));
    const {workflowId, node, subject, sample} = store;
    const {roleIndex, member, later, witnessed, credit} = input;
    try {
        confirmPath(store);
        const item = submit(store, {roleIndex, complete:false});
        const actor = {actor:subject, roleIndex};
        const before = workProjectionState(workflowId);
        if (!actionAffordances(before, actor, node).controls.includes("complete"))
            throw Error("No decision was offered");
        if (!member || later.length) roster(store, member ? [subject] : ["peer"], undefined, later);
        performAction({workflowId, roleIndex, node, control:"complete", createdAt:item.createdAt});
        if (witnessed) receive(store, item, false, credit);
        const plan = await planner(roleIndex, [workflowId]);
        const offered = plan(0,true).emissions.flatMap(e => e.requests).flatMap(p => p.datums)
            .filter(d => d.createdBy === subject && !d.witness);
        const view = JSON.parse(client.workSurface(JSON.stringify({...sample.surface, workflowId, roleIndex})));
        const row = view.projection.workItems.find(r => r.id === node);
        const state = workProjectionState(workflowId).localData;
        const own = state.datums.filter(d => d.createdBy === subject && d.note === item.note);
        const original = own.find(d => d.id === item.id);
        const intact = own.length === 1 && original !== undefined && original.createdAt === item.createdAt &&
            JSON.stringify(original.photos.map(hash)) === JSON.stringify(item.photos) &&
            state.holdings.some(h => h.node === node && h.datum === item.id);
        return {drafts:own.filter(d => d.delta === undefined && !d.witness).length,
            pending:own.filter(d => d.delta !== undefined && !d.witness).length,
            shared:own.filter(d => !!d.witness).length, offered:offered.length,
            intact, credit:original?.delta ?? 0, status:row?.status.label.text ?? ""};
    } finally { store.close(); }
}
