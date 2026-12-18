import {configurationIdentity} from "@visaris/configuration";
import {decodeConfiguration} from "@visaris/contracts/api-contract";
import {deriveDatumId, deriveWorkflowId} from "@visaris/ontology";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {openStore} from "./Ports.mjs";
import {
    editorPresentation, emission, exportWorkSurface, observeWorkflows,
    performAction, save, vehicleTarget, workSurface,
} from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const call = (operation, input) => JSON.parse(operation(JSON.stringify(input)));
const identity = ({hierarchy, views}) => deriveWorkflowId({hierarchy, selectedViews: views});

function decode({policy, dispatchKind, kinds, entryId, entities, names, views}) {
    const {roles, capabilities} = policy;
    return {
        policy: {dispatchKind, roles, capabilities: roles.map(k => [k, capabilities[k]]),
            workerAccountCaps: roles.map(k => [k, 2]), photosPerWorkerPerEntity: 4},
        data: {kinds, entryId, entities, semanticNames: names,
            views: views.map(([id, value]) => ({id, values: [{id: value}]}))},
    };
}

function seed(input, sample) {
    const retained = decode(input.acquired);
    const published = decode(input.published);
    sample.subject = input.subject;
    sample.delivery = {
        configuration: {...published.data, constituentIndices: [], entryViewDomains: [],
            workConfigurations: [["blue", published.policy]]},
        projectPolicy: published.policy, publicationId: input.published.policy.configuration_id,
    };
    const configuration = {...retained.data, ...retained.policy};
    configuration.configuration_id = configurationIdentity(decodeConfiguration(configuration));
    const workflow = {
        configuration_id: configuration.configuration_id, workflow_id: identity(input),
        members: [input.subject], datums: [], holdings: [],
        nodes: input.nodes.map(({id, nominal, severity, position}) => ({
            node: id, nominal_id: nominal, meta_data: {
                severity: severity.toLowerCase(), views: input.views,
                location: position === null ? "n/a" : [position[0] / 8, position[1] / 8, 0],
            },
        })),
        entity_tree: input.edges.map(([parent, child]) => ({parent, child})),
    };
    for (const row of input.events) {
        if (row.witness === null && row.delta === null) continue;
        const content = {createdAt: row.at, createdBy: row.owner, note: row.note,
            photos: row.references.map(bytes => Buffer.from(bytes).toString("base64"))};
        const id = deriveDatumId({...content, photos: row.references.map(bytes => Uint8Array.from(bytes))});
        const datum = {...content, id};
        if (row.witness !== null) datum.witness = row.witness;
        if (row.delta !== null) datum.delta = row.delta;
        workflow.datums.push(datum);
        for (const node of row.places) workflow.holdings.push({node, datum: id});
    }
    sample.admission = {workflowId: workflow.workflow_id, body: {configuration, workflow}};
}

function history({sample, workflowId}, input) {
    const held = new Set(input.held.map(bytes => digest(Buffer.from(bytes))));
    const get = globalThis.objectGet;
    globalThis.objectGet = keys => get(keys).map((value, i) => held.has(keys[i]) ? value : null);
    for (const row of input.events) {
        if (row.witness !== null || row.delta !== null) continue;
        if (row.places.length !== 1) throw new Error("Save needs a single target.");
        call(save, {workflowId, node: row.places[0], roleIndex: input.role,
            content: {note: row.note, createdAt: row.at, photos: row.references}});
    }
    if (input.closedAt !== null) {
        const configurationId = sample.admission.body.configuration.configuration_id;
        call(observeWorkflows, {body: JSON.stringify({configurations: [], workflows: [], partial: [],
            closedWorkflows: [{workflowId, configurationId, completedAt: input.closedAt}]})});
    }
}

function listing(request) {
    const {projection} = call(workSurface, request);
    return projection.workItems.map(({title, quantity, metadata}) => ({
        title, quantity, grid: metadata.grid.gridNumber,
        index: metadata.index ?? null,
    }));
}

function requestFor(input, workflowId) {
    const target = input.selected === null ? {workflowId: digest("unavailable"), selectedNavigatorId: input.origin}
        : input.selected === input.origin ? {workflowId, selectedNavigatorId: input.origin}
        : call(vehicleTarget, {workflowId, vehicleId: input.selected, roleIndex: input.role, isOnline: false}).selection;
    return {workflowId: target.workflowId, selectedNavigatorId: target.selectedNavigatorId,
        roleIndex: input.role, closedHistory: input.closedAt !== null,
        selectedFilterIds: {component: [], defect: [], severity: [], grid: input.grid, status: []},
        grid: {columns: 4, rows: 2}};
}

function observe(input, compare) {
    const store = openStore(sample => seed(input, sample));
    try {
        history(store, input);
        const request = requestFor(input, store.workflowId);
        const all = compare && listing({...request, selectedFilterIds: {...request.selectedFilterIds, grid: []}});
        const shown = compare && listing(request);
        let content;
        try {
            content = call(exportWorkSurface, request);
        } catch (error) {
            if (error.message !== "Vehicle workflow is unavailable.") throw error;
            content = null;
        }
        return compare ? {all, shown, content} : content;
    } finally {
        store.close();
    }
}

export function reportContent(input) {
    return observe(input, false);
}

export function listAndReport(input) {
    return observe(input, true);
}

// A fresh process gets the account, workflow address and target, but no
// acquisition, save, completion or expected result.
const binding = fileURLToPath(import.meta.url);
function persistence(file, step) {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const store = openStore(step === "prepare" ? sample => seed(input.setup, sample) : null, file, {}, input.subject);
    const request = {workflowId: identity(input), roleIndex: input.role, node: input.node};
    const editor = draft => call(editorPresentation, {...request, draft}).presentation;
    try {
        if (step === "prepare") {
            call(save, {...request, content: {note: input.note, createdAt: input.at, photos: []}});
            let editing = null;
            if (input.complete) {
                call(performAction, {...request, control: "complete", createdAt: input.next});
            } else {
                const draft = editor({saved: editor().data[0].saved, note: input.replacement,
                    photos: input.photos.map((bytes, i) => ({id: String(i), bytes})), createdAt: input.next}).draft;
                editing = {note: draft.note, photos: draft.photos.map(photo => photo.bytes)};
            }
            const content = call(exportWorkSurface, requestFor(input.setup, request.workflowId));
            return {editing, content};
        }
        const retained = editor().data.map(row => ({note: row.noteText, editable: !row.readOnly}));
        const plan = call(emission, {
            roleIndex: input.role, maximumRequestBytes: 500000, workflowIds: [request.workflowId], resetRetryEpoch: true,
        });
        const due = plan.emissions.flatMap(event => event.workSyncs.flatMap(encoded =>
            JSON.parse(encoded).datums.filter(d => !Object.hasOwn(d, "witness"))
                .map(d => ({note: d.note, delta: d.delta, at: d.createdAt}))));
        return {retained, due};
    } finally {
        store.close();
    }
}

if (process.argv[1] === binding) process.stdout.write(JSON.stringify(persistence(...process.argv.slice(2))));

export function resumeExport(input) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "report-"));
    try {
        const run = (step, params) => JSON.parse(execFileSync(process.execPath,
            [binding, join(dir, "work.sqlite"), step], {input: JSON.stringify(params)}));
        const {subject, role, hierarchy, views} = input.setup;
        const address = {subject, role, hierarchy, views, node: input.node};
        return {...run("prepare", {...address, ...input}), ...run("reopen", address)};
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
}
