import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
import {deriveDatumId} from "@visaris/ontology";
import * as local from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {initialisationTarget} from "./libraries/data-model/applied/local-data/dist/src/initialisation-target.js";
import {dispatchPath} from "./libraries/data-model/core/configuration/dist/src/index.js";
import {decodePinnedConfiguration} from "./libraries/contracts/dist/src/api-contract.js";
import {openStore, applyHistory, applyPolicy} from "./Ports.mjs";

const call = (operation, input) => JSON.parse(operation(JSON.stringify(input)));
const digest = bytes => createHash("sha256").update(Buffer.from(bytes)).digest("hex");
const copy = "copy-finding";
const other = "independent-finding";

// Admit the visit through the acquisition boundary. Extra quantity copies
// share the target's witnessed evidence. The independent finding never does.
function configure(sample, {stages, history, neutral, member}) {
    applyPolicy(sample, stages);
    const workflow = sample.admission.body.workflow;
    const [, , vehicle, component, target] = workflow.nodes;
    if (!member) workflow.members = ["peer"];
    function branch(id) {
        const parent = id + "-component";
        workflow.nodes.push({...component, node: parent}, {...target, node: id});
        workflow.entity_tree.push({parent:vehicle.node, child:parent}, {parent, child:id});
    }
    branch(other);
    const linked = history.length > 0 || neutral;
    if (linked) branch(copy);
    applyHistory(sample, history, linked ? [copy] : []);
    const independent = {createdAt:"2026-11-18T08:01:00.000Z",createdBy:"peer",note:"independent",photos:[]};
    const id = deriveDatumId(independent);
    workflow.datums.push({...independent,id,delta:1,witness:"peer@example.invalid"});
    workflow.holdings.push({node:other,datum:id});
}

// Start a vehicle before its fork response arrives.
function provisional(sample) {
    const {workflowId, body} = sample.admission;
    const configuration = decodePinnedConfiguration(body.configuration);
    const selectedViewValues = body.workflow.nodes[0].meta_data.views;
    const hierarchy = body.workflow.nodes.slice(0,3).map(n => n.node);
    const {target} = initialisationTarget({
        workflowId, configuration, configurationId:configuration.configuration_id, selectedViewValues,
        path:dispatchPath(configuration, selectedViewValues, hierarchy)
    }, {capturedViewLabels:selectedViewValues, selectedHierarchyPath:hierarchy.map(id => ({id,label:id}))},
       sample.delivery.publicationId);
    sample.admission = {workflowId, body:JSON.parse(target.localAcquisition), forkRequest:target.forkRequest};
    sample.completion.node = target.selectedNavigatorId;
}

function editor(store, roleIndex, node = store.node) {
    return call(local.editorPresentation, {workflowId:store.workflowId, node, roleIndex,
        closedHistory:false}).presentation;
}

export function availableWrites({opening, member, role, stages, history}) {
    const store = openStore(!opening ? provisional :
        sample => configure(sample, {stages, history, member}));
    try {
        const view = editor(store, role);
        const controls = view.actions.controls;
        return {save:!view.readOnly, complete:controls.includes("complete"),
            pass:controls.includes("pass"), fail:controls.includes("fail")};
    } finally {
        store.close();
    }
}

const draft = (note, byte, minute) => ({note, photos:[[byte]], createdAt:"2026-11-18T09:" + minute + ":00.000Z"});
const byTime = (a,b) => a.value.createdAt.localeCompare(b.value.createdAt);

// Request the next delivery without transmitting it. Join the outgoing
// evidence to the editor by identity and compare bytes, attribution and
// placements. Packet order and the recovery context have no significance.
function outgoing(store, roleIndex, entries, placements) {
    const {nodes, holdings, datums} = store.sample.admission.body.workflow;
    const roots = new Set(holdings.filter(h => h.node === nodes[0].node).map(h => h.datum));
    const opening = Math.max(...datums.filter(d => roots.has(d.id)).map(d => Date.parse(d.createdAt)));
    const plan = call(local.emission, {roleIndex, maximumRequestBytes:500000,
        workflowIds:[store.workflowId], resetRetryEpoch:true});
    const uploads = plan.emissions.flatMap(emission => emission.workSyncs.flatMap(encoded => {
        const packet = JSON.parse(encoded);
        return packet.datums.map(d => ({
            workflow:emission.workflowId, datum:d,
            nodes:packet.holdings.filter(h => h.datum === d.id).map(h => h.node).sort()
        }));
    }));
    const seen = new Set();
    const images = plan.emissions.flatMap(e => e.photos.map(p => digest(Buffer.from(p, "base64")))).sort();
    const referenced = [...new Set(uploads.flatMap(({datum}) => datum.photos))].sort();
    const matchesEditor = equal(images, referenced) && uploads.every(({workflow,datum,nodes}) => {
        if (typeof datum.id !== "string" || !datum.id || seen.has(datum.id)) return false;
        seen.add(datum.id);
        const e = entries.find(item => item.value.id === datum.id)?.value;
        return e !== undefined && workflow === store.workflowId && equal(nodes, placements) &&
            !Object.hasOwn(datum, "witness") &&
            datum.createdBy === e.createdBy && datum.createdAt === e.createdAt &&
            datum.note === (e.note ?? null) && equal([...datum.photos].sort(), e.photos.map(digest).sort());
    });
    return {deliveries:uploads.length, matchesEditor,
        uploadDeltas:uploads.map(({datum}) => datum.delta),
        currentTimes:uploads.every(({datum}) => Date.parse(datum.createdAt) > opening)};
}

export function writeContribution(input) {
    const store = openStore(sample => configure(sample, input));
    const {workflowId, node, sample} = store;
    const roleIndex = input.role;
    const request = {workflowId, roleIndex, node};
    try {
        const initial = sample.admission.body.workflow;
        // Confirm the acquired path before measuring new decisions. Without
        // that observation the planner also legitimately repairs the opening.
        call(local.observeWorkflows, {body:JSON.stringify({configurations:[],workflows:[],partial:[],
            facts:[{workflowId,nodes:initial.nodes,relations:initial.entity_tree,datums:[],holdings:[]}]})});
        const admitted = new Set(initial.datums.map(datum => datum.id));
        const independent = () => editor(store, roleIndex, other).data.map(row => row.value).sort((a,b) => a.id.localeCompare(b.id));
        const before = independent();
        const entries = id => editor(store, roleIndex, id).data
            .filter(row => !admitted.has(row.value.id)).sort(byTime);
        const save = content => {
            if (editor(store, roleIndex).readOnly) throw new Error("Save unavailable");
            call(local.save, {...request, content});
        };
        const draftIds = () => entries(node).map(({value, readOnly, saved}) => {
            if (readOnly || !value.id || saved?.id !== value.id) throw new Error("Draft unavailable");
            return value.id;
        });
        if (input.drafts > 0 || input.command === "save") save(draft("Scratch",65,"01"));
        if (input.drafts === 2) save(draft("Scuff",66,"02"));
        if (input.revise) {
            const [datumId] = draftIds();
            if (!datumId) throw new Error("No editable draft");
            call(local.edit, {workflowId, roleIndex, datumId, content:draft("Revised scratch",67,"03")});
        }
        let prior = [];
        if (input.command !== "save" && input.command !== "edit") {
            const view = editor(store, roleIndex);
            if (!view.actions.controls.includes(input.command)) throw new Error("Decision unavailable");
            prior = draftIds();
            if (prior.length !== input.drafts || new Set(prior).size !== input.drafts)
                throw new Error("Wrong drafts before decision");
            call(local.performAction, {...request, control:input.command, createdAt:"2026-11-18T09:04:00.000Z"});
        }
        const rows = entries(node);
        const visible = data => data.map(({value, readOnly, saved}) => [value, readOnly, saved?.id]);
        const placements = initial.nodes.some(n => n.node === copy) ? [node,copy].sort() : [node];
        const surface = call(local.workSurface, {...sample.surface, roleIndex}).projection;
        const item = surface.workItems.find(row => placements.includes(row.id));
        return {
            evidence:rows.map(({value, readOnly, saved, noteText, meta}) => ({
                prior:prior.indexOf(value.id), createdBy:value.createdBy, createdAt:value.createdAt,
                text:noteText, photos:value.photos, verdict:meta.verdict ?? null,
                delta:value.delta ?? null, witnessed:Object.hasOwn(value,"witness"), readOnly,
                saved:saved !== undefined && saved.id === value.id
            })),
            label:item?.status.label.text, placements:item?.quantity,
            copiesAgree:placements.every(id => equal(visible(entries(id)), visible(rows))),
            independentUnchanged:before.length > 0 && equal(before,independent()),
            ...outgoing(store, roleIndex, rows, placements)
        };
    } finally {
        store.close();
    }
}

import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {phase} from "@visaris/ontology";
import {subtreeRows} from "./libraries/data-model/applied/local-data/dist/src/phase.js";

function delivery(store, roleIndex) {
    const result = call(local.emission, {roleIndex, maximumRequestBytes:500000,
        workflowIds:[store.workflowId], resetRetryEpoch:true});
    const emissions = result.emissions;
    return {
        entries:emissions.flatMap(e => e.workSyncs.map(value => JSON.parse(value))).flatMap(packet =>
            packet.datums.filter(d => d.witness === undefined).map(d => ({
                ...d, placements:packet.holdings.filter(h => h.datum === d.id).map(h => h.node)
            }))),
        images:emissions.flatMap(e => e.photos.map(p => digest(Buffer.from(p, "base64")))),
        departures:emissions.filter(e => e.signOff).length
    };
}

function savedView(store, input, expectedContent = store.sample.save.content) {
    const {node, workflowId, subject} = store;
    const content = expectedContent;
    const photos = input.photo ? content.photos : [];
    const rows = editor(store, 0).data;
    const out = delivery(store, 0);
    const pending = rows.filter(r => r.value.delta !== undefined);
    const uploads = out.entries;
    const intact = rows.every(({value:d, saved, readOnly, noteText}) =>
        d.createdAt === content.createdAt && noteText === content.note && equal(photos,d.photos) &&
        d.createdBy === subject && d.witness === undefined && !!d.id &&
        (d.delta === undefined ? saved?.id === d.id && !readOnly : d.delta === 1 && readOnly)) &&
        uploads.every(d => d.delta === 1 && equal(d.placements,[node]) &&
            pending.some(row => row.value.id === d.id && row.value.note === d.note) &&
            equal(d.photos,photos.map(digest))) &&
        (out.images.length === 0 || equal(out.images,photos.map(digest))) &&
        phase(subtreeRows({workflow:workflowId}, node)) === 0;
    const surface = call(local.workSurface, store.sample.surface).projection;
    const label = surface.workItems.find(row => row.id === node)?.status.label.text ?? "";
    const firstRow = rows[0];
    return {label, drafts:rows.filter(r => r.saved).length, pending:pending.length,
        photos:rows.reduce((n,r) => n+r.value.photos.length,0), uploads:uploads.length,
        images:out.images.length, departures:out.departures,
        note:firstRow ? firstRow.noteText : "", createdAt:firstRow ? firstRow.value.createdAt : "",
        intact, ids:rows.map(r => r.value.id).sort()};
}

function writeBatch(store, reader, faults, input) {
    const sample = store.sample;
    if (!input.photo) sample.save.content.photos = [];
    const revisedContent = {...sample.save.content, note:"Revised", createdAt:"2026-11-18T08:06:00.000Z"};
    const failure = new Error("Storage unavailable");
    const read = () => {
        reader.activate();
        try { return savedView(reader, input, sample.save.content); }
        finally { store.activate(); }
    };
    if (input.complete || input.revise) call(local.save, sample.save);
    const prior = read();
    let isolated = false, failed = false;
    faults.beforeCommit = () => {
        isolated = equal(prior, read());
        if (input.rejectBatch) throw failure;
    };
    if (input.rejectImage) faults.beforeImage = () => { isolated = equal(prior, read()); throw failure; };
    try {
        if (input.complete) {
            if (!editor(store, 0).actions.controls.includes("complete")) throw Error("Complete unavailable");
            call(local.performAction, sample.completion);
        }
        else if (input.revise) call(local.edit, {...sample.save, datumId:prior.ids[0], content:revisedContent});
        else call(local.save, sample.save);
    } catch (error) {
        if (error !== failure) throw error;
        failed = true;
    } finally {
        delete faults.beforeCommit;
        delete faults.beforeImage;
    }
    const expectedAfter = input.revise && !failed ? revisedContent : sample.save.content;
    const immediate = savedView(store, input, expectedAfter);
    immediate.intact &&= (!failed || equal(prior, immediate)) &&
        (!input.complete || equal(prior.ids, immediate.ids));
    return {isolated, failed, immediate};
}

function observeDisk(file, input, initialize) {
    const faults = {};
    const writer = openStore(initialize ? undefined : null, file, faults);
    try {
        if (!initialize) {
            const sample = writer.sample;
            if (!input.photo) sample.save.content.photos = [];
            const expectedAfter = input.revise && !input.rejectBatch && !input.rejectImage
                ? {...sample.save.content, note:"Revised", createdAt:"2026-11-18T08:06:00.000Z"}
                : sample.save.content;
            return savedView(writer, input, expectedAfter);
        }
        const reader = openStore(null, file);
        writer.activate();
        try { return writeBatch(writer, reader, faults, input); }
        finally { reader.close(); }
    } finally { writer.close(); }
}

const binding = fileURLToPath(import.meta.url);
if (process.argv[1] === binding) {
    const [path, json, mode] = process.argv.slice(2);
    process.stdout.write(JSON.stringify(observeDisk(path, JSON.parse(json), mode === "create")));
}

export function localCommit(input) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "commit-"));
    try {
        const run = mode => JSON.parse(execFileSync(process.execPath,
            [binding, join(dir, "local.sqlite"), JSON.stringify(input), mode]));
        const {isolated, failed, immediate} = run("create");
        const reopened = run("open");
        reopened.intact &&= equal(immediate.ids, reopened.ids);
        delete immediate.ids;
        delete reopened.ids;
        return {isolated, failed, immediate, reopened};
    } finally { rmSync(dir, {recursive:true, force:true}); }
}

export function visitTime({offset, inherited, stages, history}) {
    const role = Number(inherited);
    const store = openStore(sample => configure(sample,{stages, history, member:true}));
    try {
        const {sample, workflowId, node} = store;
        const boundary = inherited ? history.filter(e => e.root).at(-1).at : Date.parse(store.opening.createdAt);
        const when = ms => new Date(boundary + ms).toISOString();
        const request = {workflowId, node, roleIndex:role};
        const content = {...sample.save.content, createdAt:when(offset)};
        const own = () => editor(store, role).data.filter(r => r.value.createdBy === store.subject &&
            r.noteText === content.note && equal(r.value.photos,content.photos));
        call(local.save, {...request, content});
        const saved = own()[0]?.value.id;
        if (!saved) throw Error("Draft did not reach the editor");
        if (editor(store, role).actions.controls.includes("complete"))
            call(local.performAction, {...request, control:"complete", createdAt:when(5000)});
        const rows = own();
        const out = delivery(store, role).entries;
        return {
            editable:rows.some(r => r.saved?.id === r.value.id && !r.readOnly),
            pending:rows.some(r => r.value.delta !== undefined && !r.value.witness && r.readOnly),
            original:rows.some(r => r.value.id === saved),
            after:out.some(d => rows.some(r => d.id === r.value.id) && Date.parse(d.createdAt) > boundary),
            sent:out.length, values:rows.length
        };
    } finally { store.close(); }
}

import {rootOccurrences} from "./libraries/data-model/applied/local-data/dist/src/phase.js";
import {loadWorkProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";

// Admit timestamps exactly as supplied. No Date conversion or host sorting
// precedes either production path, including one-nanosecond differences.
export function phaseAtInstant({earlier,later,finding,cutoff}) {
    const store = openStore(sample => {
        const w = sample.admission.body.workflow;
        const root = w.nodes[0].node;
        w.datums = [];
        w.holdings = [];
        for (const [createdAt,node,delta] of [[earlier,root,1],[later,root,0],[finding,sample.save.node,1]]) {
            const content = {createdAt,createdBy:"peer",note:node === root ? null : "Measured",photos:[]};
            const id = deriveDatumId(content);
            w.datums.push({...content,id,delta,witness:"peer@example.invalid"});
            w.holdings.push({node,datum:id});
        }
    });
    try {
        const {localData,phaseScope} = loadWorkProjectionState(store.workflowId);
        const observe = scope => ({
            roots:rootOccurrences(scope).map(d => d.createdAt),
            upTo:rootOccurrences(scope,cutoff).map(d => d.createdAt),
            findingDeltas:subtreeRows(scope,store.node,cutoff).map(d => d.delta)
        });
        return {memory:observe({localData}),sqlite:observe(phaseScope)};
    } finally { store.close(); }
}
