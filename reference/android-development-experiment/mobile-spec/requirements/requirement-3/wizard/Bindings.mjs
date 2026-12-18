import {configurationIdentity} from "@visaris/configuration";
import {decodePinnedConfiguration} from "@visaris/contracts/api-contract";
import {Worker, isMainThread, workerData, parentPort} from "node:worker_threads";
import {createHash} from "node:crypto";
import {deriveDatumId} from "@visaris/ontology";
import {openStore} from "./Ports.mjs";
import {
    admitWorkflow, history as workHistory, observeWorkflows,
    receiveConfigurationDelivery, wizardProjection
} from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";

// The frozen client keeps the current publication and online observations
// for a session. Start a separate client for each independent history.
function client(operation, input) {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), {workerData: {operation, input}});
        worker.once("message", resolve);
        worker.once("error", reject);
        worker.once("exit", code => reject(new Error("Missing navigation observation, exit " + code)));
    });
}
export const wizard = input => client("wizard", input);
export const history = input => client("history", input);
export const historyOrder = input => client("historyOrder", input);

const body = value => JSON.stringify({body: JSON.stringify(value)});
const publish = value => receiveConfigurationDelivery(body(value));
const observe = value => observeWorkflows(body(value));
const values = result => result.presentation.steps.flatMap(s => s.value === undefined ? [] : [s.value]);
const labels = result => result.presentation.options.map(o => o.label);

function project(input, previous, change) {
    return JSON.parse(wizardProjection(JSON.stringify({
        ...input, beginsWizard: !previous, selections: previous?.selections ?? [], ...change
    })));
}
function tap(input, previous, index) {
    return project(input, previous, {selectedOptionId: previous.presentation.options[index].id});
}

// The wire format carries dictionaries as key/value pairs. Use the same
// ordered policy and capability assignment at each delivery boundary.
function applyPin(sample, pin) {
    const {delivery, admission} = sample;
    const {workflow, configuration} = admission.body;
    for (const policy of [configuration, delivery.projectPolicy, delivery.configuration.workConfigurations[0][1]]) {
        const workerCap = policy.workerAccountCaps[0][1];
        policy.roles = pin.roles;
        policy.capabilities = Object.entries(pin.capabilities);
        policy.workerAccountCaps = pin.roles.map(role => [role, workerCap]);
    }
    workflowPin(workflow, configuration);
}
function workflowPin(workflow, configuration) {
    workflow.configuration_id = configuration.configuration_id =
        configurationIdentity(decodePinnedConfiguration(configuration));
}

// Canonical protocol framing counts UTF-16 units, then hashes UTF-8 bytes.
// Resolve observed identities back to the path and view named in the law.
function workflowDigest(path, views) {
    const frame = fields => "[" + fields.map(s => s.length + ":" + s).join("") + "]";
    return createHash("sha256").update("[" + frame(path) + frame(views) + "]").digest("hex");
}

function catalogue(template, {release, dimensions, levels}) {
    const delivery = structuredClone(template);
    delivery.publicationId = release;
    const g = delivery.configuration;
    g.entryId = levels[0].terms[0].key;
    g.views = dimensions.map(({name, values}) => ({id: name, values: values.map(id => ({id}))}));
    g.entryViewDomains = [dimensions.flatMap(({name, permitted}) => permitted === null ? [] : [[name, permitted]])];
    g.kinds = levels.map(l => l.kind);
    g.entities = levels.flatMap(({kind, terms}, index) => [
        {category: "type", kind, id: "type-" + kind, children: []},
        ...terms.map(({key, nominal, children}) => ({
            category: "term", kind, id: key, typeId: "type-" + kind,
            ...(nominal === null ? {} : {nominal_id: nominal}),
            children: index + 1 === levels.length ? [] : [{
                childKind: levels[index + 1].kind, ordered: true, members: children.map(id => ({id}))
            }]
        }))
    ]);
    g.semanticNames = levels.flatMap(({terms}) =>
        terms.flatMap(({nominal, semantic}) => semantic === null ? [] : [[nominal, semantic]]));
    delivery.projectPolicy.dispatchKind = g.workConfigurations[0][1].dispatchKind = levels.at(-1).kind;
    publish(delivery);
}

function forkPath(fork) {
    const byId = new Map(fork.nodes.map(n => [n.node, n]));
    const parentOf = new Map(fork.relations.map(r => [r.child, r.parent]));
    const chain = [];
    const seen = new Set();
    let cur = fork.cut;
    while (cur !== undefined && byId.has(cur) && !seen.has(cur)) {
        seen.add(cur);
        chain.push(cur);
        cur = parentOf.get(cur);
    }
    chain.reverse();
    const validTree = chain.length === fork.nodes.length &&
        fork.relations.length === Math.max(0, chain.length - 1);
    const views = chain.length ? byId.get(chain[0]).meta_data.views : [];
    const viewsConsistent = chain.every(
        id => JSON.stringify(byId.get(id).meta_data.views) === JSON.stringify(views)
    );
    return {
        nodes: validTree ? chain : [],
        views: validTree && viewsConsistent ? views : []
    };
}

function request(t) {
    if (!t) return null;
    const fork = JSON.parse(t.forkRequest);
    const path = t.shell.selectedHierarchyPath.map(h => h.id);
    const view = t.shell.capturedViewLabels;
    const requested = forkPath(fork);
    // Preserve aliasing between the target and the independently framed fork path and view.
    const ids = [t.workflowId, workflowDigest(requested.nodes, requested.views)];
    return {
        identities: ids.map(id => ids.indexOf(id)), vehicle: t.selectedNavigatorId,
        cut: fork.cut, path, forkPath: requested.nodes, forkViews: requested.views,
        labels: t.shell.selectedHierarchyPath.map(h => h.label),
        view, published: fork.publicationId, existing: t.workflow !== undefined
    };
}

function selectionId({stage, optionId}) {
    if (optionId.startsWith("[")) {
        const pair = JSON.parse(optionId);
        if (Array.isArray(pair) && pair.length === 2) {
            return pair[0] === stage ? pair[1] : pair[0];
        }
    }
    return optionId;
}

function capture(result) {
    const {presentation: p, selections} = result;
    return {
        stages: p.steps.map(s => s.stage), current: p.currentStage?.stage ?? null,
        selected: values(result), selectionIds: selections.map(selectionId),
        automatic: selections.map(s => s.automatic),
        options: labels(result), roots: p.projectLabels, completed: p.progress.completed,
        target: request(result.target)
    };
}

function browse({delivery}, {online, completed, initial, events, role}) {
    catalogue(delivery, initial);
    const input = {roleIndex: role, isOnline: online, presentsCompletedWorkflows: completed, usesDispatchCompletionScope: true};
    let screen = project(input);
    const previous = [];
    for (const action of events) {
        if (action.publish) {
            catalogue(delivery, action.publish);
            continue;
        }
        previous.push(capture(screen));
        if (action === "restart") screen = project(input);
        else if (action === "refresh") screen = project(input, screen);
        else if (action.back !== undefined) screen = project(input, screen, {backtrackStage: action.back});
        else if (action.pick !== undefined) screen = tap(input, screen, action.pick);
        else throw new Error("Unrecognised wizard event");
    }
    return {previous, last: capture(screen)};
}

function seed({admission, delivery, surface}, test, batch) {
    const {workflow: w, configuration} = admission.body;
    const identity = w.workflow_id;
    const cut = surface.selectedNavigatorId;
    const root = delivery.configuration.entryId;
    delivery.configuration.entryViewDomains = [[]];
    if (test.areaName !== null) {
        const id = w.nodes[0].meta_data.views[1];
        const kind = "view-label";
        configuration.kinds.push(kind);
        configuration.entities.push(
            {category: "type", kind, id: "view-type", children: []},
            {category: "term", kind, id, typeId: "view-type", nominal_id: "area-label", children: []});
        configuration.semanticNames.push(["area-label", test.areaName]);
        workflowPin(w, configuration);
    }
    const {configuration_id, ...partial_configuration} = configuration;
    if (test.catalogue) publish(delivery);
    w.datums = test.records.map(({createdBy, createdAt, witness, credit}) => {
        const value = {createdBy, createdAt, note: null, photos: []};
        return {...value, id: deriveDatumId(value), witness, ...(credit === null ? {} : {delta: credit})};
    });
    w.holdings = w.datums.map(({id}) => ({node: root, datum: id}));
    if (test.local) admitWorkflow(JSON.stringify({...admission, body: JSON.stringify(admission.body)}));
    if (test.remote) {
        const publication = batch ?? {workflows: [], configurations: [], partial: []};
        publication.configurations.push(configuration);
        publication.partial.push({
            configuration_id, cut, members: test.local ? w.members : [],
            nodes: w.nodes, relations: w.entity_tree, datums: w.datums, holdings: w.holdings,
            partial_configuration
        });
        if (!batch) observe(publication);
    }
    return identity;
}

function browseHeld(sample, test) {
    const identity = seed(sample, test);
    const identities = new Map([[identity, 0]]);
    const key = id => {
        if (!identities.has(id)) identities.set(id, identities.size);
        return identities.get(id);
    };
    const input = {roleIndex: test.role, isOnline: test.online, presentsCompletedWorkflows: test.completed,
        usesDispatchCompletionScope: true};
    const rows = () => Object.entries(JSON.parse(workHistory(JSON.stringify(input))))
        .flatMap(([group, entries]) => entries.map(r => ({group, ...r})));
    const lists = [rows()];
    for (const included of test.contributions) {
        observe({workflows: [], configurations: [], partial: [], contributedWorkflowIds: included ? [identity] : []});
        lists.push(rows());
    }
    const before = project(input);
    const after = before.presentation.options.length ? tap(input, before, 0) : before;
    const column = f => lists.map(entries => entries.map(f));
    return {
        identities: column(r => key(r.workflowId)), groups: column(r => r.group),
        local: column(r => r.isLocal), closed: column(r => r.isTerminal),
        titles: column(r => r.title), views: column(r => r.detailLabels.map(d => d.text)),
        phases: column(r => r.truePhase.text), remediation: column(r => r.truePhase.requiresRemediation),
        witnesses: column(r => r.metadata.witness), times: column(r => r.metadata.createdAt),
        options: labels(before),
        badges: before.presentation.options.flatMap(({badge}) => badge ? [{
            label: badge.truePhaseLabel, remediation: badge.requiresRemediation
        }] : []),
        early: !!before.target, selected: values(after),
        targets: after.target ? [{
            id: key(after.target.workflowId), vehicle: after.target.selectedNavigatorId,
            existing: !!after.target.workflow
        }] : []
    };
}
function browseGroup(template, {ordered, arrivals, role, online}) {
    const batch = {workflows: [], configurations: [], partial: [], contributedWorkflowIds: []};
    const {workflow} = template.admission.body;
    const hierarchy = workflow.nodes.slice(0, workflow.nodes.findIndex(n =>
        n.node === template.surface.selectedNavigatorId)).map(n => n.node);
    const keys = ordered.map(w => workflowDigest([...hierarchy, w.vehicle], workflow.nodes[0].meta_data.views));
    if (keys.some((id, i) => i && keys[i - 1] >= id)) throw new Error("Invalid input workflow ordering");
    const ids = new Map(keys.map((id, i) => [id, i]));
    for (const i of arrivals) {
        const entry = ordered[i];
        // Every occurrence of the dispatch identifier in the independent
        // acquisition, graph and configuration refers to this same term.
        const sample = JSON.parse(JSON.stringify(template,
            (_, value) => value === template.surface.selectedNavigatorId ? entry.vehicle : value));
        const {admission} = sample;
        admission.workflowId = admission.body.workflow.workflow_id = keys[i];
        workflowPin(admission.body.workflow, admission.body.configuration);
        seed(sample, {...entry, areaName: null, catalogue: false, records: [entry.opening]}, batch);
        if (entry.contributed) batch.contributedWorkflowIds.push(keys[i]);
    }
    const {contributedWorkflowIds, ...incoming} = batch;
    observe(incoming);
    observe({workflows: [], configurations: [], partial: [], contributedWorkflowIds});
    const rows = JSON.parse(workHistory(JSON.stringify({
        roleIndex: role, isOnline: online, usesDispatchCompletionScope: true
    })));
    const entry = r => {
        if (!ids.has(r.workflowId)) ids.set(r.workflowId, ids.size);
        return {identity: ids.get(r.workflowId), vehicle: r.selectedNavigatorId, local: r.isLocal};
    };
    return {offline: rows.availableOffline.map(entry),
        online: rows.availableOnline.map(entry), completed: rows.completed.map(entry)};
}

if (!isMainThread) {
    const store = openStore(null);
    try {
        applyPin(store.sample, workerData.input.pin);
        const operation = {wizard: browse, history: browseHeld, historyOrder: browseGroup}[workerData.operation];
        parentPort.postMessage(operation(store.sample, workerData.input));
    } finally {
        store.close();
    }
}
