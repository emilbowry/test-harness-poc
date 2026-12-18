import {editorPresentation, projectWorkSurface} from "@visaris/local-data";
import {configuration,selectedView,decodedView} from "./Catalogue.mjs";
import {composeNote} from "@visaris/ontology";
import {configurationIdentity} from "@visaris/configuration";
import {encodePinnedConfiguration} from "@visaris/contracts/api-contract";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import * as local from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {retainedForkRequests} from "./libraries/data-model/applied/local-data/dist/src/relational/fork-requests.js";
import {openStore} from "./Ports.mjs";

function surfaceConfiguration(context, hierarchyKinds, hierarchyNames, findings) {
    const base = configuration(context);
    if (!hierarchyKinds) return base;
    const {root, dispatch} = context;
    const kinds = ["Unit", "Vehicle", ...hierarchyKinds];
    const names = {
        ...base.semanticNames,
        ...Object.fromEntries(hierarchyNames.map(({key, label}) => [key, label]))
    };
    const childrenByParent = new Map();
    const idsByLevel = hierarchyKinds.map(() => new Set());
    for (const {path} of findings) {
        for (let i = 0; i < path.length; i++) {
            idsByLevel[i].add(path[i]);
            if (i + 1 < path.length) {
                const key = `${i}:${path[i]}`;
                if (!childrenByParent.has(key)) childrenByParent.set(key, new Set());
                childrenByParent.get(key).add(path[i + 1]);
            }
        }
    }
    const group = (childKind, ids) => [{childKind, ordered: false, members: [...ids].map(id => ({id}))}];
    const entities = [
        {id: "Unit", nominal_id: "Unit", kind: "Unit", category: "type", children: []},
        {id: root, nominal_id: root, kind: "Unit", typeId: "Unit", category: "term", children: group("Vehicle", [dispatch])},
        {id: "Vehicle", nominal_id: "Vehicle", kind: "Vehicle", category: "type", children: []},
        {id: dispatch, nominal_id: dispatch, kind: "Vehicle", typeId: "Vehicle", category: "term",
            children: group(hierarchyKinds[0], idsByLevel[0])}
    ];
    for (let i = 0; i < hierarchyKinds.length; i++) {
        const kind = hierarchyKinds[i];
        const nextKind = hierarchyKinds[i + 1];
        for (const id of idsByLevel[i]) {
            const kids = nextKind ? childrenByParent.get(`${i}:${id}`) ?? new Set() : null;
            entities.push({
                id, nominal_id: id, kind, category: "type",
                children: nextKind ? group(nextKind, kids) : []
            });
        }
    }
    const data = {...base, kinds, semanticNames: names, entities};
    return {...data, configuration_id: configurationIdentity(data)};
}

function inspection({context, members, opening}, findings, pin) {
    const nodes = [], entityTree = [], holdings = [], datums = [];
    function add(node, nominal_id, parent, severity = "low", location = "n/a") {
        nodes.push({node, nominal_id, meta_data: {views: [selectedView(context)], severity, location}});
        if (parent) entityTree.push({parent, child: node});
    }
    add(context.root, context.root);
    add(context.dispatch, context.dispatch, context.root);
    datums.push({...opening, photos: [], note: null});
    holdings.push({node: context.root, datum: opening.id});
    for (const {placings, path, severity, point, entries} of findings) {
        for (const {photos, hours, note, ...value} of entries) {
            datums.push({...value, note: hours === undefined ? note : composeNote({time_spent: hours}, note), photos: photos.map(n => Uint8Array.of(n))});
        }
        for (const id of placings) {
            const location = point.length ? point.map(n => n / 4) : "n/a";
            let parent = context.dispatch;
            for (let i = 0; i < path.length; i++) {
                const nodeId = i + 1 === path.length ? id : `${id}-lvl-${i}`;
                add(nodeId, path[i], parent, severity, location);
                parent = nodeId;
            }
            for (const entry of entries) holdings.push({node: id, datum: entry.id});
        }
    }
    return {workflow_id: "inspection", configuration_id: pin.configuration_id,
            members, nodes, datums, entityTree, holdings};
}

function filterSelection(filters) {
    return {
        component: [],
        defect: [],
        ...Object.fromEntries(filters.hierarchy.map(({kind, values}) => [kind, values])),
        severity: filters.severity,
        grid: filters.grid,
        status: filters.status
    };
}

export function surface(input) {
    const {findings, filters, context, hierarchyKinds, hierarchyNames, actor, roleIndex} = input;
    const pin = surfaceConfiguration(context, hierarchyKinds, hierarchyNames, findings);
    const localData = inspection(input, findings, pin);
    const result = projectWorkSurface({
        state: {localData, phaseScope: {localData}, configuration: pin, dispatchNode: context.dispatch, signOffMarkers: []},
        actor: {actor, roleIndex}, selectedNavigatorId: context.dispatch, selectedFilterIds: filterSelection(filters),
        grid: {columns: 4, rows: 2}
    });
    const rows = result.workItems;
    // Pin draw order is irrelevant. Every pin and all its attributes remain observable.
    const pins = [...result.train.pins].sort((a, b) => a.id.localeCompare(b.id));
    const fixed = new Set(["severity", "grid", "status"]);
    const byId = Object.fromEntries(result.filters.map(f => [f.id, f]));
    const hierarchyFilters = result.filters.filter(f => !fixed.has(f.id));
    return {
        count: result.totalWorkItems,
        ids: rows.map(r => r.id),
        paths: rows.map(r => r.titleLabels),
        quantities: rows.map(r => r.quantity),
        statuses: rows.map(r => r.status.label.text),
        severities: rows.map(r => r.severity?.text ?? null),
        notes: rows.map(r => r.notePreview ?? null),
        numbers: rows.map(r => r.metadata.index ?? null),
        grids: rows.map(r => r.metadata.grid.gridNumber ?? null),
        times: rows.map(r => r.metadata.createdAt),
        witnesses: rows.map(r => r.metadata.witness ?? null),
        pins: pins.map(p => p.id),
        positions: pins.map(p => [p.x, p.y, p.z].map(n => n * 4)),
        titles: pins.map(p => p.accessibilityLabel),
        values: pins.map(p => p.accessibilityValue),
        options: {
            hierarchy: hierarchyFilters.map(f => ({kind: f.id, values: f.options.map(o => o.id)})),
            severity: byId.severity?.options.map(o => o.id) ?? [],
            grid: byId.grid?.options.map(o => o.id) ?? [],
            status: byId.status?.options.map(o => o.id) ?? []
        },
        selections: {
            hierarchy: hierarchyFilters.map(f => ({kind: f.id, values: f.selectedIds})),
            severity: byId.severity?.selectedIds ?? [],
            grid: byId.grid?.selectedIds ?? [],
            status: byId.status?.selectedIds ?? []
        }
    };
}

function bytes(images) {
    return images.map(value => {
        if (value.length !== 1) throw new Error("Photo bytes changed");
        return value[0];
    });
}

function report(config,card) {
    const {context, headerLabels, note} = card.report;
    const field = id => context.find(row => row.id === id)?.value ?? null;
    return {
        id: field("report-id"), created: field("created-at"), phase: card.attributedPhase.text,
        witness: card.metadata.witness ?? null, note, photos: bytes(card.photos),
        views: decodedView(config,field("views")), path: context.filter(row => row.id.startsWith("lineage-")).map(row => row.value),
        location: field("location"), severity: headerLabels.map(label => label.text)
    };
}

export function history(input) {
    const {context,item,actor,roleIndex,filters} = input;
    const pin = configuration(context);
    const localData = inspection(input,[item],pin);
    const state = {localData, phaseScope: {localData}, configuration:pin, dispatchNode:context.dispatch, signOffMarkers: []};
    const role = {actor,roleIndex};
    const result = projectWorkSurface({
        state, actor: role, selectedNavigatorId:context.dispatch, selectedFilterIds: filterSelection(filters), grid: {columns: 4, rows: 2}
    });
    if (result.workItems.length !== 1) throw new Error("Expected the shared finding");
    const [row] = result.workItems;
    const editor = editorPresentation(state, role, row.id);
    const cards = row.contributions.perDatum.map(card => report(context,card));
    return {
        status:row.status.label.text,
        preview:row.notePreview,
        draft:bytes(row.draftPhotos),
        editable:editor.data.flatMap(d => d.saved ? [d.saved.id] : []),
        submitted:editor.data.filter(d => d.readOnly).map(d => d.value.id),
        remaining:editor.photos.allowance.remaining,
        cap:editor.photos.allowance.cap,
        add_photo:editor.photos.allowance.canAdd,
        targets:row.contributions.perDatum.map(c => c.datumId),
        reports:cards.map(c => c.id),
        minutes:cards.map(c => c.created),
        phases:cards.map(c => c.phase),
        authors:cards.map(c => c.witness),
        notes:cards.map(c => c.note),
        photos:cards.map(c => c.photos),
        views:cards.map(c => c.views),
        lineages:cards.map(c => c.path),
        locations:cards.map(c => c.location),
        severities:cards.map(c => c.severity)
    };
}


const call = (operation, args) => JSON.parse(operation(JSON.stringify(args)));
function neighbouring(context,vehicleId) {
    const config = configuration(context);
    const root = config.entities.find(e => e.id === context.root);
    const origin = config.entities.find(e => e.id === context.dispatch);
    root.children[0].members.push({id:vehicleId});
    config.entities.push({...origin,id:vehicleId,nominal_id:vehicleId});
    const configuration_id = configurationIdentity(config);
    const document = encodePinnedConfiguration({...config,configuration_id});
    return (dispatch,members,opening) => {
        const nodes = [context.root,dispatch].map(node => ({
            node,nominal_id:node,meta_data:{views:[selectedView(context)],severity:"medium",location:"n/a"}
        }));
        const relations = [{parent:context.root,child:dispatch}];
        const workflowId = workflowIdFromRootPrefix({nodes,relations,cut:dispatch,configuration_id});
        if (!opening) return workflowId;
        const workflow = {workflow_id:workflowId,configuration_id,nodes,entity_tree:relations,members,
            datums:[opening],holdings:[{node:context.root,datum:opening.id}]};
        call(local.admitWorkflow,{workflowId,body:JSON.stringify({configuration:document,workflow})});
        return workflowId;
    };
}

export function neighbour({context,actor,origin,vehicleId,opening,roleIndex,isOnline,members,confirmations,signOff}) {
    const store = openStore(null,":memory:",{},actor);
    try {
        const acquire = neighbouring(context,vehicleId);
        const workflowId = acquire(context.dispatch,[actor],origin);
        const destination = acquire(vehicleId,members,opening);
        if (signOff) call(local.signOff,{workflowId:destination,roleIndex});
        const {selection} = call(local.vehicleTarget,{workflowId,vehicleId,roleIndex,isOnline});
        const requests = () => retainedForkRequests().map(r => JSON.parse(r.request).cut);
        const before = requests();
        for (let i=0;i<confirmations;i++) call(local.joinVehicle,{target:selection.joinTarget,roleIndex});
        return {
            selected:selection.selectedNavigatorId,readOnly:selection.readOnly,awaiting:selection.awaitingFacts,
            join:selection.joinTarget?.selectedNavigatorId ?? null,before,after:requests(),
            status:call(local.vehicleJoinStatus,{workflowId:destination,roleIndex}).status
        };
    } finally {
        store.close();
    }
}
