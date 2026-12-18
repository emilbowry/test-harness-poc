import {mkdtempSync, rmSync} from "node:fs";
import {join} from "node:path";
import {isDeepStrictEqual as equal} from "node:util";
import {configurationIdentity} from "@visaris/configuration";
import {decodePinnedConfiguration, encodeBytes} from "@visaris/contracts/api-contract";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {composeNote, deriveDatumId} from "@visaris/ontology";
import {observeWorkflows, project} from "@visaris/local-data";
import * as api from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {invalidateWorkProjectionState, loadWorkProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";
import {applyPolicy, openStore} from "./Ports.mjs";

const invoke = (operation, input) => JSON.parse(operation(JSON.stringify(input)));
const time = minute => "2026-11-18T08:" + String(minute).padStart(2, "0") + ":00.000Z";
const dispatch = "vehicle-a";
// Only this view activates severity on testing, local-data/src/derivation.ts:62–68.
const legacySeverityView = 'Handback';
const location = lot => lot.copies > 1 ? "n/a" : [0.625, 0.375, 0];
function path(name, index) {
    return [name + "-component-" + index, name + "-finding-" + index];
}
const template = name => path(name, "template");
const nodes = lot => Array.from({length:lot.copies}, (_, index) => path(lot.name, index));

function configure(configuration, {pin, lots}) {
    configuration.views[0].values[0].id = legacySeverityView;
    const vehicle = configuration.entities.find(e => e.id === dispatch);
    configuration.entities = configuration.entities.filter(e => !["component","defect"].includes(e.kind));
    configuration.semanticNames = configuration.semanticNames.filter(([id]) =>
        !id.startsWith("00000000-") && id !== "routine");
    configuration.semanticNames.push([legacySeverityView, legacySeverityView]);
    for (const key of pin.roles) {
        if (!configuration.semanticNames.some(([id]) => id === key))
            configuration.semanticNames.push([key, key]);
    }
    vehicle.children[0].members = [];
    for (const {name, defect} of lots.filter(lot => !lot.dispatch)) {
        const [component, leaf] = template(name);
        vehicle.children[0].members.push({id:component});
        configuration.entities.push(
            {id:component, nominal_id:component, category:"type", kind:"component",
                children:[{childKind:"defect", ordered:false, members:[{id:leaf}]}]},
            {id:leaf, nominal_id:leaf, category:"type", kind:"defect", children:[]}
        );
        configuration.semanticNames.push([component, name], [leaf, defect]);
    }
}

function witnessed(work, placements, createdBy, minute, delta, note, photos=[]) {
    const content = {createdBy, createdAt:typeof minute === "string" ? minute : time(minute), note,
        photos:photos.map(bytes=>Uint8Array.from(bytes))};
    const id = deriveDatumId(content);
    work.datums.push({...content, id, delta, photos:content.photos.map(encodeBytes),
        witness:createdBy + "@example.invalid"});
    for (const node of placements) work.holdings.push({node, datum:id});
}

function seed(sample, input, delayed, contributions) {
    const {configuration, workflow:w} = sample.admission.body;
    applyPolicy(sample,input.pin.roles.map(key => ({key, ...input.pin.capabilities[key]})));
    configure(configuration, input);
    configure(sample.delivery.configuration, input);
    w.configuration_id = configuration.configuration_id = configurationIdentity(decodePinnedConfiguration(configuration));
    const [root, unit, vehicle, component, leaf] = w.nodes;
    w.nodes = [root, unit, vehicle];
    w.entity_tree = w.entity_tree.slice(0, 2);
    w.members = [sample.subject, "colleague"];
    w.datums = [];
    w.holdings = [];
    for (const node of [root, unit, vehicle, component, leaf]) node.meta_data.views[0] = legacySeverityView;
    w.workflow_id = sample.admission.workflowId = sample.surface.workflowId =
        workflowIdFromRootPrefix({nodes:w.nodes, relations:w.entity_tree, cut:dispatch});
    input.openings.forEach((d,i) => witnessed(w, [root.node], "workflow", 10*i, d, null));
    for (const [i,lot] of input.lots.entries()) {
        const placements = [];
        const hasPrior = lot.prior.length > 0 || lot.extra.some(e => e.length > 0);
        if (lot.dispatch) placements.push(dispatch);
        else if (hasPrior) {
            const {severity} = lot;
            const [parentType, leafType] = template(lot.name);
            for (const [parent, child] of nodes(lot)) {
                w.nodes.push(
                    {node:parent, nominal_id:parentType, meta_data:{...component.meta_data, severity:"medium", location:"n/a"}},
                    {node:child, nominal_id:leafType, meta_data:{...leaf.meta_data, severity, location:location(lot)}}
                );
                w.entity_tree.push({parent:dispatch, child:parent}, {parent, child});
                placements.push(child);
            }
        }
        lot.prior.forEach(({delta,verdict}, j) => {
            const entry = contributions?.[j];
            const note = composeNote(verdict ? {verdict} : {}, entry?.note ?? lot.name + " " + j);
            witnessed(w, placements, entry?.author ?? "worker-" + j, entry?.createdAt ?? 2+i+j*10, delta, note, entry?.photos);
        });
        lot.extra.forEach((records, c) => {
            records.forEach(({delta,verdict}, j) => {
                const note = composeNote(verdict ? {verdict} : {}, lot.name + " copy " + c + " " + j);
                witnessed(w, [placements[c]], "worker-copy-" + c + "-" + j, 2+i+(lot.prior.length+j)*10+c, delta, note);
            });
        });
        const verdict = {"peer-pass":"pass","one-pass":"pass","peer-fail":"fail"}[lot.reply];
        if (verdict || ["repair","one-repair","plain"].includes(lot.reply)) {
            const held = lot.reply.startsWith("one-") ? placements.slice(0,1) : placements;
            witnessed(delayed, held, "colleague", 51+i, verdict === "fail" ? -1 : 1,
                verdict ? composeNote({verdict}, "Checked") : "Repaired");
        }
    }
}

function respond(request, lot, i) {
    const {reply, name} = lot;
    const createdAt = time(46+i);
    const node = nodes(lot)[0][1];
    if (reply === "save" || reply === "save-twice") {
        const content = {createdAt, note:"Saved " + name, photos:[]};
        if (lot.prior.length || lot.extra.some(e => e.length > 0)) {
            invoke(api.save, {...request, node, content});
            if (reply === "save-twice") invoke(api.save, {...request, node,
                content:{createdAt:time(49), note:"Second observation", photos:[]}});
        } else {
            const {severity} = lot;
            invoke(api.editorCreate, {...request, parentNode:dispatch, catalogueSelections:template(name),
                nodeIDs:nodes(lot), location:location(lot), severity, content});
        }
    } else if (["pass","fail","complete"].includes(reply)) {
        const view = invoke(api.editorPresentation, {...request, node, closedHistory:false}).presentation;
        if (!view.actions.controls.includes(reply)) throw Error("No matching decision on " + name);
        invoke(api.performAction, {...request, node, createdAt, control:reply});
    }
}

// Compare identity, evidence, attribution and placements before and after
// the command. Order of projection rows and choice of representative copy
// have no effect on the observations.
function inventory(state) {
    const {holdings, datums} = state.localData;
    return datums.map(({delta, ...datum}) => ({
        delta, datum, nodes:holdings.filter(h => h.datum === datum.id).map(h => h.node).sort()
    })).sort((a,b) => a.datum.id.localeCompare(b.datum.id));
}

function result(surface, actor, prior) {
    const state = loadWorkProjectionState(surface.workflowId);
    const plan = invoke(api.workSurface, surface).signOff;
    const current = inventory(state);
    const drafts = prior.filter(e => e.delta === undefined && !e.datum.witness)
        .sort((a,b) => a.datum.createdAt.localeCompare(b.datum.createdAt));
    return {
        signed:project(state, actor).signedOff, button:plan.visible,
        copies:drafts.map(d => current.find(e => e.datum.id === d.datum.id)?.nodes.length ?? 0),
        drafts:drafts.map(d => {
            const row = current.find(e => e.datum.id === d.datum.id);
            if (!row) return "missing";
            return row.delta === undefined ? "private" : row.delta === 0 ? "pending 0" :
                row.delta === 1 ? "pending +1" : "unexpected";
        }),
        preserved:prior.length === current.length && prior.every((e,i) =>
            equal(e.datum, current[i].datum) && equal(e.nodes, current[i].nodes) &&
            (drafts.includes(e) || current[i].delta === e.delta))
    };
}

export function reviewVisit(input) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "review-"));
    const file = join(dir, "work.db");
    try {
        const delayed = {nodes:[], relations:[], datums:[], holdings:[]};
        const store = openStore(sample => seed(sample, input, delayed), file);
        const {workflowId, sample, subject} = store;
        const request = {workflowId, roleIndex:input.role};
        const actor = {actor:subject, roleIndex:input.role};
        const surface = {...sample.surface, ...request};
        if (input.highOnly) surface.selectedFilterIds.severity = ["high"];
        let prior, first, before;
        try {
            input.lots.forEach((lot, i) => respond(request, lot, i));
            const initialReady = !invoke(api.workSurface, surface).signOff.readOnly;
            if (delayed.datums.length) observeWorkflows({response:{
                configurations:[], workflows:[], partial:[], facts:[{workflowId, ...delayed}]
            }});
            const {projection, signOff} = invoke(api.workSurface, surface);
            before = {
                initialReady, visible:signOff.visible, ready:!signOff.readOnly,
                individual:signOff.requiresIndividualReview,
                saved:signOff.savedItems.map(row => row.title),
                severities:signOff.savedItems.map(row => row.severity?.text ?? ""),
                shown:projection.workItems.length, total:projection.totalWorkItems
            };
            prior = inventory(loadWorkProjectionState(workflowId));
            // For an unready plan this is a direct blocked-command probe.
            // In a ready group with drafts it represents confirmed Complete All.
            invoke(api.signOff, request);
            first = result(surface, actor, prior);
        } finally {
            store.close();
        }
        const second = openStore(null, file);
        try {
            if (second.subject !== subject) throw Error("Worker changed on reopen");
            invalidateWorkProjectionState(workflowId);
            const reopened = result(surface, actor, prior);
            invoke(api.signOff, request);
            const repeated = result(surface, actor, prior);
            return {before, first, reopened, repeated};
        } finally {
            second.close();
        }
    } finally {
        rmSync(dir, {recursive:true, force:true});
    }
}

// Compare the same membership observation on two devices. The colleague
// keeps the opening active. A membership request from the surface and one
// already queued for delivery both count.
export function membershipChange({visit:input,events}) {
    const store = openStore(sample => seed(sample, input, {datums:[], holdings:[]}));
    try {
        const {sample, workflowId, subject} = store;
        const w = sample.admission.body.workflow;
        const request = {workflowId, roleIndex:input.role};
        const surface = {...sample.surface, ...request};
        input.lots.forEach((lot, i) => respond(request, lot, i));
        const initial = invoke(api.workSurface, surface).signOff;
        const ready = initial.visible && !initial.readOnly && initial.savedItems.length === input.lots.length;
        const before = inventory(loadWorkProjectionState(workflowId));
        for (const event of events) {
            if (event === "sign-off") invoke(api.signOff, request);
            else if (event === "departure") observeWorkflows({response:{configurations:[], partial:[], workflows:[{
                cut:dispatch, configuration_id:w.configuration_id, members:["colleague"],
                datums:w.datums, holdings:w.holdings, nodes:w.nodes, relations:w.entity_tree
            }]}});
            else throw Error("Unknown membership event");
        }
        const view = invoke(api.workSurface, surface);
        const state = loadWorkProjectionState(workflowId);
        const projection = project(state, {actor:subject, roleIndex:input.role});
        const outbound = invoke(api.emission, {roleIndex:input.role, workflowIds:[workflowId],
            maximumRequestBytes:500000, resetRetryEpoch:true});
        return {
            ready, signedHere:projection.signedOff,
            requestMembership:view.projection.chrome.requiresFork ||
                outbound.forks.some(request => request.workflowId === workflowId),
            canComplete:projection.canComplete,
            private:equal(before, inventory(state)) && before.some(e => e.delta === undefined && !e.datum.witness)
        };
    } finally {
        store.close();
    }
}

export function commitGroup({visit, reject}) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "batch-"));
    const file = join(dir, "work.db");
    const faults = {};
    const interrupted = new Error("Storage refused commit");
    try {
        const writer = openStore(sample => seed(sample, visit, {datums:[], holdings:[]}), file, faults);
        const {workflowId, sample, subject} = writer;
        const request = {workflowId, roleIndex:visit.role};
        const surface = {...sample.surface, ...request};
        if (visit.highOnly) surface.selectedFilterIds.severity = ["high"];
        let original;
        try {
            visit.lots.forEach((lot, i) => respond(request, lot, i));
            const plan = invoke(api.workSurface, surface).signOff;
            if (plan.readOnly || !plan.visible || !plan.savedItems.length || plan.requiresIndividualReview)
                throw Error("Complete All unavailable");
            original = inventory(loadWorkProjectionState(workflowId));
            if (reject) faults.beforeCommit = () => { throw interrupted; };
            try {
                invoke(api.signOff, request);
                if (reject) throw Error("Missing storage interruption");
            } catch (err) {
                if (err !== interrupted) throw err;
            }
        } finally { writer.close(); }
        const reader = openStore(null, file);
        try {
            invalidateWorkProjectionState(workflowId);
            return result(surface, {actor:subject, roleIndex:visit.role}, original);
        } finally { reader.close(); }
    } finally { rmSync(dir, {recursive:true, force:true}); }
}


// EditorPresentationMapping takes the editor detail and history from
// these contribution cards, including their timestamps, witnesses and photos.
export function successorEvidence({visit,contributions}) {
    const store = openStore(sample => seed(sample,visit,{},contributions));
    try {
        const {projection} = invoke(api.workSurface,{...store.sample.surface,
            workflowId:store.workflowId,roleIndex:visit.role});
        const cards = projection.workItems.flatMap(item=>item.contributions.perDatum);
        return {
            times:cards.map(card=>card.metadata.createdAt),
            notes:cards.map(card=>({author:card.metadata.witness, note:card.report.note})),
            photos:cards.flatMap(card=>card.photos.map(bytes=>({author:card.metadata.witness,bytes})))
        };
    } finally { store.close(); }
}
