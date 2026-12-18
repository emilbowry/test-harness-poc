import {mkdtempSync, rmSync} from "node:fs";
import {join} from "node:path";
import {openStore} from "./Ports.mjs";
import {composeNote, deriveDatumId, parseNote} from "@visaris/ontology";
import {configurationIdentity} from "@visaris/configuration";
import {encodePinnedConfiguration} from "@visaris/contracts/api-contract";
import {workflowIdFromRootPrefix} from "@visaris/necessary-root-prefix-packet";
import {actionAffordances, project, signOffPlan} from "@visaris/local-data";
import * as local from "./libraries/data-model/applied/local-data/dist/src/javascriptcore.js";
import {actorAccess, isOpen} from "./libraries/data-model/applied/local-data/dist/src/status.js";
import {workflowStateView, signOffReady} from "./libraries/data-model/applied/local-data/dist/src/state.js";
import {rootOccurrences, subtreeRows} from "./libraries/data-model/applied/local-data/dist/src/phase.js";
import {projectWorkSurface} from "./libraries/data-model/applied/local-data/dist/src/work-surface-presentation.js";
import {loadWorkProjectionState} from "./libraries/data-model/applied/local-data/dist/src/relational/work-projection.js";

const call = (fn, input) => JSON.parse(fn(JSON.stringify(input)));

// Translate a linear configured path. Each role, grant, placement and
// contribution is supplied by the specification, including the cut.
function structure({path, cut, pin, cap}) {
    const nodes = path.map(({id, point}) => ({node:id, meta_data:{
        views:[], severity:"low", location:point.length ? point.map(n => n/10) : "n/a"
    }}));
    const relations = path.slice(1).map(({id}, i) => ({parent:path[i].id, child:id}));
    const entities = path.flatMap(({id, kind, term}, i) => {
        const child = path[i+1];
        const children = child ? [{childKind:child.kind,ordered:false,members:[{id:child.id}]}] : [];
        return term ? [
            {id:"type-" + kind,category:"type",kind,children:[]},
            {id,category:"term",kind,typeId:"type-" + kind,children}
        ] : [{id,category:"type",kind,children}];
    });
    const data = {...pin,entities,kinds:path.map(n => n.kind),views:[],semanticNames:{},
        dispatchKind:path.find(n => n.id === cut).kind,
        photosPerWorkerPerEntity:cap,workerAccountCaps:Object.fromEntries(pin.roles.map(key => [key,2]))};
    const configuration_id = configurationIdentity(data);
    const prefix = {nodes,relations,cut,configuration_id};
    return {prefix, configuration:encodePinnedConfiguration({...data,configuration_id}),
        workflowId:workflowIdFromRootPrefix(prefix)};
}

function packet(prefix, entries, members, workflowId) {
    const holdings = [], datums = [];
    for (const {node,verdict,ack,...input} of entries) {
        const note = composeNote(verdict === null ? {} : {verdict}, null);
        const datum = {...input,note,photos:[]};
        // Acknowledgements address the submitted content, independently
        // of the credit assigned in the incoming observation.
        if (ack) datum.id = deriveDatumId(datum);
        if (datum.createdAt === "") datum.id = "[[INITIALISING:" + workflowId + "]]";
        datums.push(datum);
        holdings.push({node,datum:datum.id});
    }
    return {...prefix, members, holdings, datums};
}

function apply(command, context) {
    const {workflowId,prefix} = context;
    const {roleIndex,node,createdAt,control} = command;
    const request = {workflowId,roleIndex,node};
    switch (command.event) {
        case "save": return call(local.save,{...request,content:{createdAt,note:null,photos:[]}});
        case "submit": return call(local.performAction,{...request,control,createdAt});
        case "signOff": return call(local.signOff,{workflowId,roleIndex});
        case "observe": {
            const observation = packet(prefix, command.entries, command.members, workflowId);
            return call(local.observeWorkflows,{body:JSON.stringify({
                configurations:[],partial:[],workflows:[observation]
            })});
        }
        case "view": return; // Only the projection's archive selection changes.
        default: throw Error("Unknown local transition");
    }
}

function exercise(input, inspect) {
    const dir = mkdtempSync(join(process.env.PROJECT_LOCAL_HOME, "availability-"));
    const file = input.reopen ? join(dir, "work.db") : ":memory:";
    const context = structure(input);
    const {prefix,configuration,workflowId} = context;
    const connect = () => openStore(null,file,{},input.actor);
    let store = connect();
    try {
        const {relations,cut,...workflow} = packet(prefix,input.entries,input.members,workflowId);
        call(local.admitWorkflow,{workflowId,body:JSON.stringify({configuration,
            workflow:{...workflow,workflow_id:workflowId,entity_tree:relations}})});
        for (const command of input.setup) apply(command,context);
        const read = () => {
            if (input.reopen) {
                store.close();
                store = connect();
            }
            const state = loadWorkProjectionState(workflowId);
            return input.reopen ? state : {...state,phaseScope:{localData:state.localData}};
        };
        return inspect(read, command => apply(command,context));
    } finally {
        store.close();
        rmSync(dir,{recursive:true,force:true});
    }
}

function screen(source, input, roleIndex, archived) {
    const actor = {actor:input.actor,roleIndex};
    const state = workflowStateView(source,archived);
    const access = actorAccess(state,actor);
    const projection = project(state,actor);
    const actions = actionAffordances(state,actor,input.item);
    const surface = projectWorkSurface({
        state,actor,selectedNavigatorId:input.cut,grid:{columns:4,rows:4},
        selectedFilterIds:{component:[],defect:[],grid:[],status:[],severity:[]}
    });
    const opening = rootOccurrences(state.phaseScope)[0];
    const {holdings,datums} = state.localData;
    const evidence = holdings.filter(h => h.node !== input.path[0].id).map(({node,datum}) => {
        const d = datums.find(d => d.id === datum);
        return {node,createdAt:d.createdAt,author:d.createdBy,credit:d.delta ?? null,
            verdict:parseNote(d.note).meta.verdict ?? null,witness:d.witness ?? null};
    }).sort((a,b) => a.createdAt.localeCompare(b.createdAt));
    return {
        boundary:opening?.datum ?? null,stage:access.workflowPhase,
        openingEvidence:opening && !archived
            ? subtreeRows(state.phaseScope,input.item,opening.createdAt).map(r => r.datum).sort() : [],
        evidence,
        canSave:projection.canSave,canComplete:projection.canComplete,
        createEdit:actions.createEdit,signedOff:projection.signedOff,
        signOffVisible:signOffPlan(state,actor).visible,inherited:isOpen(state,access,input.item),
        label:projection.status.get(input.item)?.label ?? null,
        decisions:[...actions.controls].sort(),total:surface.totalWorkItems,
        pins:surface.train.pins.length,filtersAvailable:surface.filters.some(f => f.options.length > 0),
        statusFilter:surface.filters.find(f => f.id === "status").options.map(o => o.id),
        rows:surface.workItems.map(item => item.status.label.text)
    };
}

export function itemAvailability(input) {
    return exercise(input,(read,transition) => {
        const before = screen(read(),input,input.role,input.archive);
        transition(input.command);
        return {before,after:screen(read(),input,input.command.roleIndex,input.command.archive)};
    });
}

export function phaseCutoff(input) {
    return exercise(input,read => {
        const state = workflowStateView(read(),false);
        const root = rootOccurrences(state.phaseScope)[0];
        return {boundary:root.datum,selected:subtreeRows(state.phaseScope,input.item,root.createdAt).map(row => row.datum).sort()};
    });
}

export function responseTime(input) {
    return exercise(input,read => signOffReady(workflowStateView(read(),false),
        {actor:input.actor,roleIndex:input.role}));
}
