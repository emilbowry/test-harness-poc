import {editorPresentation,projectWorkSurface} from "@visaris/local-data";
import {composeNote,parseNote} from "@visaris/ontology";
import {configuration,selectedView} from "./Catalogue.mjs";
import {configurationIdentity} from "@visaris/configuration";
import {encodePinnedConfiguration} from "@visaris/contracts/api-contract";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import * as local from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {loadWorkProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";
import {openStore} from "./Ports.mjs";

function inspection({context,copies,entries,members,existing,severity}) {
    const pin = configuration(context);
    const {root,dispatch} = context;
    const nodes = [],entityTree = [],holdings = [],datums = [];
    function add(node,nominal_id,parent,location) {
        nodes.push({node,nominal_id,meta_data:{views:[selectedView(context)],severity,location}});
        if (parent) entityTree.push({parent,child:node});
    }
    add(root,root,null,"n/a");
    add(dispatch,dispatch,root,"n/a");
    for (let i = 0; i < copies; i++) {
        const location = copies === 1 ? [0.25,0.5,0] : "n/a";
        const [parent,child] = existing;
        add("component-" + i,parent,dispatch,location);
        add("item-" + i,child,"component-" + i,location);
    }
    for (const {root:opening,photos,verdict,note,...datum} of entries) {
        datums.push({...datum,note:composeNote(verdict === null ? {} : {verdict},note),
            photos:photos.map(n => Uint8Array.of(n))});
        if (opening) holdings.push({node:root,datum:datum.id});
        else for (let i = 0; i < copies; i++) holdings.push({node:"item-" + i,datum:datum.id});
    }
    const localData = {workflow_id:"work",configuration_id:pin.configuration_id,
        members,nodes,datums,entityTree,holdings};
    return {localData,phaseScope:{localData},configuration:pin,dispatchNode:dispatch,signOffMarkers:[]};
}

function singleByte(bytes) {
    if (bytes.length !== 1) throw new Error("Photo bytes changed");
    return bytes[0];
}
function evidence({id,note,photos}) {
    return {id,note:parseNote(note).text,photos:photos.map(singleByte)};
}

export function editor(input) {
    const state = inspection(input);
    const actor = {actor:input.actor,roleIndex:input.role};
    const node = input.create ? state.dispatchNode : "item-0";
    const selections = input.create ? {catalogue:input.path} : undefined;
    const open = editorPresentation(state,actor,node,undefined,selections);
    const draft = input.edits === null ? undefined : {
        createdBy:actor.actor,createdAt:"2026-01-01T00:10:00.000Z",note:null,
        saved:open.data.find(d => d.saved)?.saved,
        photos:input.edits.map((n,i) => ({id:String(i),bytes:Uint8Array.of(n)}))
    };
    const result = draft ? editorPresentation(state,actor,node,draft,selections) : open;
    const {catalogue,severity,quantity} = result.fieldPlan;
    const {allowance,draftPhotos} = result.photos;
    // EditorPresentationMapping.swift:137-159 renders this row's perDatum
    // cards. The separate editor data array is in storage order.
    const rows = projectWorkSurface({state,actor,selectedNavigatorId:state.dispatchNode,
        grid:{columns:4,rows:2},selectedFilterIds:{component:[],defect:[],grid:[],status:[],severity:[]}}).workItems;
    const cards = rows.find(row => row.id === node)?.contributions.perDatum ?? [];
    return {
        catalogue:catalogue.map(f => ({options:f.admissible.map(o => o.label),selected:f.current?.label ?? ""})),
        showSeverity:severity.visible,changeSeverity:severity.enabled,severities:severity.options,
        fixedSeverity:severity.current ?? "",showQuantity:quantity.visible,
        changeQuantity:quantity.enabled,quantity:quantity.current,readOnly:result.readOnly,
        editable:result.data.flatMap(d => d.saved ? [evidence(d.saved)] : []),
        rawSubmissions:result.data.filter(d => d.readOnly).map(d => evidence(d.value)),
        submitted:cards.map(c => ({id:c.datumId,note:c.report.note,photos:c.photos.map(singleByte)})),
        allowance:allowance.cap,remaining:allowance.remaining,addPhoto:allowance.canAdd,
        draft:draftPhotos.map(p => singleByte(p.bytes))
    };
}

function bits(value) {
    const buffer = new DataView(new ArrayBuffer(8));
    buffer.setFloat64(0,value);
    return buffer.getBigUint64(0).toString();
}

export function breakdown({prose,materials,hours}) {
    const metadata = {
        materials:materials.map(m => ({name:m.name,cost:Number(m.price)})),
        time_spent:hours === null ? undefined : Number(hours)
    };
    const {text,meta} = parseNote(composeNote(metadata,prose));
    return {prose:text,names:(meta.materials ?? []).map(m => m.name),
        costs:(meta.materials ?? []).map(m => bits(m.cost)),
        time:meta.time_spent === undefined ? null : bits(meta.time_spent)};
}


const call = (operation, args) => JSON.parse(operation(JSON.stringify(args)));
function initialise(context,actor,opening) {
    const config = configuration(context);
    const configuration_id = configurationIdentity(config);
    const {root,dispatch} = context;
    const nodes = [root,dispatch].map(node => ({
        node,nominal_id:node,meta_data:{views:[selectedView(context)],severity:"medium",location:"n/a"}
    }));
    const relations = [{parent:root,child:dispatch}];
    const workflowId = workflowIdFromRootPrefix({nodes,relations,cut:dispatch,configuration_id});
    const workflow = {workflow_id:workflowId,configuration_id,nodes,entity_tree:relations,members:[actor],
        datums:[opening],holdings:[{node:root,datum:opening.id}]};
    call(local.admitWorkflow,{workflowId,body:JSON.stringify({
        configuration:encodePinnedConfiguration({...config,configuration_id}),workflow
    })});
    return workflowId;
}

export function groupDraft({context,actor,roleIndex,opening,steps}) {
    const store = openStore(null,":memory:",{},actor);
    try {
        const workflowId = initialise(context,actor,opening);
        for (const {action,...step} of steps) {
            const args = {...step,workflowId};
            if (action === "editorCreate") args.location = step.location.length
                ? step.location.map(n => n/4) : "n/a";
            if (action === "edit") {
                const state = loadWorkProjectionState(workflowId);
                const target = state.localData.holdings.find(h => h.node === step.node);
                args.datumId = target.datum;
            }
            const commands = {
                editorCreate:local.editorCreate,edit:local.edit,editorReviseSaved:local.editorReviseSaved,
                save:local.save,performAction:local.performAction,deleteItem:local.deleteItem
            };
            call(commands[action],args);
        }
        const state = loadWorkProjectionState(workflowId);
        const role = {actor,roleIndex};
        const surface = projectWorkSurface({state,actor:role,selectedNavigatorId:context.dispatch,
            grid:{columns:4,rows:2},selectedFilterIds:{component:[],defect:[],grid:[],status:[],severity:[]}});
        const catalogue = editorPresentation(state,role,context.dispatch).fieldPlan.catalogue;
        const {nodes,entityTree,holdings,datums} = state.localData;
        const ordered = [...nodes].sort((a,b) => a.node.localeCompare(b.node));
        const evidence = [...datums].sort((a,b) => a.createdAt.localeCompare(b.createdAt));
        return {
            nodes:ordered.map(n => n.node),
            edges:[...entityTree].sort((a,b) => a.child.localeCompare(b.child)).map(e => [e.parent,e.child]),
            kinds:ordered.map(n => n.nominal_id),
            severity:ordered.map(n => n.meta_data.severity),
            locations:ordered.map(n => n.meta_data.location === "n/a" ? [] : n.meta_data.location.map(v => v*4)),
            evidence:evidence.map(d => ({
                author:d.createdBy,content:{createdAt:d.createdAt,note:d.note,photos:d.photos.map(p => [...p])},
                credit:d.delta ?? null,witness:d.witness ?? null,
                terminals:holdings.filter(h => h.datum === d.id).map(h => h.node).sort()
            })),
            rows:surface.workItems.map(r => r.status.label.text),
            quantities:surface.workItems.map(r => r.quantity),
            pins:surface.train.pins.map(p => p.id),
            catalogue:catalogue.map(field => field.admissible.map(option => option.node))
        };
    } finally {
        store.close();
    }
}
