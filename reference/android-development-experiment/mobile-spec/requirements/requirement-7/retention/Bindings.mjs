import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {isDeepStrictEqual as equal} from "node:util";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {deriveDatumId} from "@visaris/ontology";
import {configurationIdentity} from "@visaris/configuration";
import {decodePinnedConfiguration} from "@visaris/contracts/api-contract";
import * as local from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {openStore} from "./Ports.mjs";

const call = (operation, input) => JSON.parse(operation(JSON.stringify(input)));
const observe = delta => call(local.observeWorkflows, {
    body:JSON.stringify({configurations:[], workflows:[], partial:[], ...delta})
});
const time = hm => "2026-11-18T" + hm + ":00.000Z";
function witness(note, hm, delta, photo, createdBy = "worker-a") {
    const content = {note, createdAt:time(hm), createdBy, photos:photo ? [photo] : []};
    return {...content, id:deriveDatumId(content), witness:createdBy + "@example.invalid", delta};
}

function visit(sample, vehicle, opening) {
    const {configuration, workflow} = structuredClone(sample.admission.body);
    const template = configuration.entities.find(e => e.id === "vehicle-a");
    const unit = configuration.entities.find(e => e.id === "unit");
    unit.children[0].members.push({id:"vehicle-b"});
    configuration.entities.push({...template, id:"vehicle-b", nominal_id:"vehicle-b"});
    configuration.semanticNames.push(["vehicle-b","vehicle-b"]);
    configuration.configuration_id = workflow.configuration_id =
        configurationIdentity(decodePinnedConfiguration(configuration));
    workflow.nodes[2].node = workflow.nodes[2].nominal_id = vehicle;
    workflow.entity_tree[1].child = workflow.entity_tree[2].parent = vehicle;
    workflow.workflow_id = workflowIdFromRootPrefix({
        nodes:workflow.nodes, relations:workflow.entity_tree, cut:vehicle
    });
    workflow.datums = [opening];
    workflow.holdings = [{node:workflow.nodes[0].node, datum:opening.id}];
    return {configuration, workflow};
}

function acquire(body) {
    const workflowId = body.workflow.workflow_id;
    call(local.admitWorkflow, {workflowId, body:JSON.stringify(body)});
    return workflowId;
}
function settle(body, completedAt) {
    const {workflow_id:workflowId,configuration_id:configurationId} = body.workflow;
    observe({closedWorkflows:[{workflowId,configurationId,completedAt:time(completedAt)}]});
}
function editor(workflowId, node, closedHistory) {
    return call(local.editorPresentation, {workflowId, node, roleIndex:0, closedHistory}).presentation.data;
}
function completed(workflowId) {
    const history = call(local.history, {roleIndex:0, isOnline:false, usesDispatchCompletionScope:true});
    return history.completed.filter(row => row.workflowId === workflowId);
}
const right = "right-finding";
const other = "separate-finding";
const digest = bytes => createHash("sha256").update(Buffer.from(bytes)).digest("hex");
function branch([component, finding], id, vehicle) {
    const parent = id + "-component";
    return {
        nodes:[{...component, node:parent}, {...finding, node:id}],
        relations:[{parent:vehicle,child:parent}, {parent,child:id}]
    };
}

// Two quantity placements arrive as a group. A separate, already present
// finding on the same vehicle has its own outstanding local submission.
function peerVisit(sample, opening) {
    const body = visit(sample,"vehicle-b",opening);
    const {nodes, entity_tree} = body.workflow;
    const target = nodes.splice(3);
    const path = entity_tree.splice(2);
    const sibling = branch(target,right,"vehicle-b");
    const independent = branch(target,other,"vehicle-b");
    nodes.push(...independent.nodes);
    entity_tree.push(...independent.relations);
    return {body, paths:{nodes:[...target,...sibling.nodes], relations:[...path,...sibling.relations]}};
}
function deliver(V, {photos, ...frame}) {
    observe({photos, facts:[{workflowId:V, nodes:[], relations:[], datums:[], holdings:[], ...frame}]});
}
function plan(V) {
    return call(local.emission, {roleIndex:0, maximumRequestBytes:500000,
        workflowIds:[V], resetRetryEpoch:true});
}

// Only report requests about the three incoming identities. Root recovery
// and the worker's outstanding upload have independent repair obligations.
function repairs({V, node, peer}, outbound) {
    const labels = new Map([[node,"left"], [right,"right"], [peer.id,"peer"]]);
    return outbound.informationRequests.filter(r => labels.has(r.id))
        .map(r => (r.workflowId === V ? "" : "foreign:") + r.kind + ":" + labels.get(r.id)).sort();
}
function pending(V) {
    const request = {workflowId:V, node:other, roleIndex:0};
    const content = {note:"Lower edge", createdAt:time("08:04"), photos:[[42,43]]};
    call(local.save, {...request, content});
    const view = call(local.editorPresentation, {...request, closedHistory:false}).presentation;
    if (!view.actions.controls.includes("complete")) throw Error("Pending control cannot be submitted");
    call(local.performAction, {...request, control:"complete", createdAt:time("08:05")});
    const data = editor(V,other,false);
    if (data.length !== 1 || data[0].noteText !== content.note || !data[0].value.id ||
        !equal(data[0].value.photos,content.photos) || data[0].value.witness !== undefined ||
        data[0].value.delta !== 1) throw Error("Missing unrelated submission");
    return data;
}
function isolated({V, node, independent}, pathKnown, unfinished) {
    if (!equal(editor(V,other,false),independent) || editor(V,other,true).length) return false;
    return !unfinished || !pathKnown || [node,right].every(id =>
        !editor(V,id,true).length && !editor(V,id,false).length);
}

function prepare(store, {members,join,remove,reopen,oldAt,closeAt,peerOpening,newOpening,
    draft:bytes,peerAt,credit,frames,photo:sendBytes}) {
    const {sample, node} = store;
    const photo = Buffer.from(sample.save.content.photos[0]);
    const prior = visit(sample, "vehicle-a", witness(null,oldAt,0));
    const old = witness("Closed scratch", "07:05", 1, photo);
    prior.workflow.datums.push({...old, photos:[photo.toString("base64")]});
    prior.workflow.holdings.push({node,datum:old.id});
    prior.workflow.members = members;
    const W = acquire(prior);
    if (join) {
        const {request} = call(local.workflowForkRequest,{workflowId:W});
        call(local.requestWorkflowFork,{body:request});
        if (!plan(W).forks.some(f => f.workflowId === W)) throw Error("Join was never requested");
    }
    settle(prior,closeAt);
    let draft;
    if (reopen !== null) {
        acquire(visit(sample, "vehicle-a", witness(null,reopen,0)));
        call(local.save, {...sample.save, workflowId:W, content:{...sample.save.content,photos:[bytes]}});
        draft = editor(W,node,false);
        if (draft.length !== 1 || draft[0].readOnly || draft[0].saved?.id !== draft[0].value.id ||
            draft[0].noteText !== sample.save.content.note || !equal(draft[0].value.photos,[bytes]))
            throw Error("Current visit lacks its editable draft");
    }
    const history = editor(W,node,true);
    if (completed(W).length !== 1 || history.length !== 1 || history[0].value.id !== old.id ||
        !equal(history[0].value.photos, sample.save.content.photos)) throw Error("Closed copy unavailable");

    const initial = peerVisit(sample,witness(null,peerOpening,0));
    const V = acquire(initial.body);
    if (W === V) throw Error("Expected distinct vehicles");
    settle(initial.body,closeAt);
    const {body, paths} = peerVisit(sample,witness(null,newOpening,0));
    acquire(body);
    const independent = pending(V);
    // The photo already came in with W. The incoming witness refers to it
    // by digest. A historical witness has no delta and a current one has +1.
    const peer = {...witness("Panel edge", peerAt, credit ?? undefined,
        photo, "peer"), photos:[digest(photo)]};
    const sites = {left:node,right};
    const deliveries = frames.map(({paths:includePaths,contributions,placements}) => ({
        ...(includePaths ? paths : {}),
        datums:contributions.map(id => {
            if (id !== "peer") throw Error("Unbound contribution");
            return peer;
        }),
        photos:sendBytes && contributions.length ? [photo.toString("base64")] : undefined,
        holdings:placements.map(site => ({node:sites[site],datum:peer.id}))
    }));
    const context = {W, V, node, peer, independent, draft, history};
    const trace = [];
    let separate = true;
    let pathKnown = false;
    for (const part of deliveries.slice(0,-1)) {
        pathKnown ||= Boolean(part.nodes?.length);
        deliver(V,part);
        trace.push(repairs(context,plan(V)));
        separate = isolated(context,pathKnown,true) && separate;
    }
    if (remove) call(local.closeWorkflow,{workflowId:W,closedHistory:true});
    return {...context, trace, separate, last:deliveries.at(-1)};
}

function snapshot(context) {
    const {W,V,node,draft,peer,history,independent} = context;
    const outbound = plan(V);
    const ids = call(local.workflowIds,{});
    const archived = completed(W);
    const active = ids.workflowIds.includes(W) && !ids.terminalWorkflowIds.includes(W);
    const copies = [];
    for (const [label,id] of [["left",node],["right",right]]) {
        for (const closed of [true,false]) {
            for (const {value, noteText, readOnly} of editor(V,id,closed)) {
                copies.push({site:label, closed, sameIdentity:value.id === peer.id, readOnly,
                    note:noteText, createdAt:value.createdAt, createdBy:value.createdBy,
                    witness:value.witness ?? null, delta:value.delta ?? null,
                    photos:value.photos.map(bytes => digest(bytes) === peer.photos[0] ? "panel" : "unknown")});
            }
        }
    }
    const uploads = outbound.emissions.flatMap(e => e.workSyncs.flatMap(encoded => {
        const packet = JSON.parse(encoded);
        return packet.datums.filter(d => d.witness === undefined).map(d =>
            d.id === independent[0].value.id && e.workflowId === V && d.note === independent[0].noteText && d.delta === 1 &&
            equal(d.photos, independent[0].value.photos.map(digest)) &&
            equal(packet.holdings.filter(h => h.datum === d.id).map(h => h.node), [other]));
    }));
    return {
        archived:archived.length, active, retained:ids.workflowIds.includes(W),
        joining:ids.requestedWorkflowIds.includes(W) || outbound.forks.some(f => f.workflowId === W),
        original:(!active || equal(editor(W,node,false),draft)) &&
            (!archived.length || equal(editor(W,node,true),history)),
        isolated:isolated(context,true,false), copies,
        outstanding:repairs(context,outbound), uploads
    };
}

// Exit the writing process before reopening the same volume. The receipt
// supplies observation identities and the last frame only. Neither the
// acquisition nor the earlier frames are applied again on restart.
const binding = fileURLToPath(import.meta.url);
function child(filename, stage) {
    const input = JSON.parse(readFileSync(0,"utf8"));
    const store = openStore(null, filename);
    try {
        if (stage === "prepare") return prepare(store,input);
        deliver(input.V,input.last);
        const final = snapshot(input);
        deliver(input.V,input.last);
        const repeated = snapshot(input);
        return {trace:input.trace, separate:input.separate, ...final, stable:equal(final,repeated)};
    } finally {
        store.close();
    }
}
if (process.argv[1] === binding) process.stdout.write(JSON.stringify(child(...process.argv.slice(2))));

export function retention(input) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME,"retention-"));
    try {
        const args = [binding,join(dir,"work.sqlite")];
        const execute = (stage,input) => execFileSync(process.execPath,args.concat(stage),{input});
        return JSON.parse(execute("resume",execute("prepare",JSON.stringify(input))));
    } finally {
        rmSync(dir,{recursive:true,force:true});
    }
}

export function receiveClosure({matching, current, submit, again, reopen}) {
    const store = openStore(null);
    try {
        const {sample, node} = store;
        const make = hm => visit(sample, "vehicle-a", witness(null,hm,0));
        const body = make("07:00");
        const w = body.workflow;
        const peer = witness("Inspected edge","07:02",1,null,"peer");
        const sibling = branch(w.nodes.slice(3),other,"vehicle-a");
        w.nodes.push(...sibling.nodes);
        w.entity_tree.push(...sibling.relations);
        w.datums.push(peer);
        w.holdings.push({node,datum:peer.id});
        const workflowId = acquire(body);
        const request = {workflowId, node:other, roleIndex:0};
        call(local.save, {...request,content:{note:"Local edge",createdAt:time("07:04"),photos:[]}});
        if (submit) call(local.performAction, {...request,control:"complete",createdAt:time("07:05")});
        const before = editor(workflowId,other,false);
        if (before.length !== 1 || (before[0].value.delta !== undefined) !== submit) throw Error("Missing local evidence");
        const configurationId = matching ? w.configuration_id : sample.admission.body.configuration.configuration_id;
        const close = () => observe({closedWorkflows:[{workflowId,configurationId,completedAt:time(current ? "07:30" : "06:30")}]});
        close();
        if (reopen) acquire(make("08:00"));
        if (again) close();
        const ids = call(local.workflowIds,{});
        const active = ids.workflowIds.includes(workflowId) && !ids.terminalWorkflowIds.includes(workflowId);
        const closed = completed(workflowId).length;
        const read = old => [node,other].flatMap(id => editor(workflowId,id,old));
        const archived = closed ? read(true) : [];
        const live = active ? read(false) : [];
        return {active,closed,archived:archived.map(r => r.noteText).sort(),
            readOnly:archived.every(r => r.readOnly && !r.saved),
            live:live.map(r => r.noteText).sort(),
            same:[...live,...archived].some(r => r.value.id === peer.id && r.value.witness === peer.witness),
            editable:live.some(r => !r.readOnly && r.saved?.id === before[0].value.id)};
    } finally { store.close(); }
}

import {informationRequests} from "./libraries/data-model/applied/local-data/dist/src/relational/information.js";
import {loadWorkProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";

const byFields = (key,other) => (a,b) => a[key].localeCompare(b[key]) || a[other].localeCompare(b[other]);
function requestsFor(workflowId,ref) {
    return informationRequests().map(({workflowId:id,kind,id:address}) => ({
        kind, id:id === workflowId ? ref(address) : id + "/" + ref(address)
    })).sort(byFields("kind","id"));
}

export function stageFacts(events) {
    let component, finding;
    const store = openStore(sample => {
        const w = sample.admission.body.workflow;
        [component,finding] = w.nodes.splice(3);
        w.entity_tree.splice(2);
    });
    try {
        const {workflowId,opening} = store;
        const peer = witness("Panel edge","08:06",1,null,"peer");
        const ref = id => id === peer.id ? "peer" : id === opening.id ? "opening" : id;
        const receive = event => deliver(workflowId,{
            nodes:event.nodes.map(node => ({...(node === "finding" ? finding : component),node})),
            relations:event.relations,
            holdings:event.holdings.map(({node,datum}) => ({node,datum:datum === "peer" ? peer.id : datum})),
            datums:event.datums.map(name => {
                if (name !== "peer") throw Error("Unknown fact");
                return peer;
            })
        });
        events.forEach(receive);
        const due = requestsFor(workflowId,ref);
        const grouped = {node:[],datum:[],holdings:[]};
        for (const {kind,id} of due) grouped[kind].push(id);
        events.forEach(receive);
        const {nodes,entityTree,holdings} = loadWorkProjectionState(workflowId).localData;
        return {nodes:nodes.map(n => n.node).sort(),relations:[...entityTree].sort(byFields("parent","child")),
            holdings:holdings.map(h => ({node:h.node,datum:ref(h.datum)})).sort(byFields("node","datum")),
            nodesDue:grouped.node,dataDue:grouped.datum,holdingsDue:grouped.holdings,
            replay:requestsFor(workflowId,ref)};
    } finally { store.close(); }
}

import {subtreeRows} from "./libraries/data-model/applied/local-data/dist/src/phase.js";

export function retainedCredit({first,next,other}) {
    const store = openStore();
    try {
        const {workflowId,node} = store;
        const firstRow = witness("First","08:05",first ?? undefined,null,"peer");
        const otherRow = witness("Other","08:06",other ?? undefined,null,"peer");
        const ref = id => id === firstRow.id ? "first" : id === otherRow.id ? "other" : id;
        const datums = other === null ? [firstRow] : [firstRow,otherRow];
        deliver(workflowId,{datums,holdings:datums.map(d => ({node,datum:d.id}))});
        for (const delta of next) deliver(workflowId,{datums:[{...firstRow,delta}]});
        const read = closedHistory => subtreeRows({workflow:workflowId,closedHistory},node)
            .map(row => ({...row,id:ref(row.datum)})).sort((a,b) => a.id.localeCompare(b.id));
        return {live:read(false).map(row => row.delta),closed:read(true).map(row => row.id),
            gaps:requestsFor(workflowId,ref)};
    } finally { store.close(); }
}
