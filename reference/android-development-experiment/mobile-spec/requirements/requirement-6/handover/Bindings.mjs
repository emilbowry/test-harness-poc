import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath, pathToFileURL} from "node:url";
import {isDeepStrictEqual as equal} from "node:util";
import {decodeWorkflowAcquisition} from "@visaris/contracts/api-contract";
import {composeNote, deriveDatumId, noteText, noteVerdict} from "@visaris/ontology";
import {applyPolicy, sampleDocument} from "./Ports.mjs";
import {commands, objects} from "./Storage.mjs";

// Resolve the production package entry points in the isolated source archive.
// Only the exported operations and their transitive imports enter the bundle.
async function services() {
    const source = fileURLToPath(new URL(".", import.meta.url));
    const dir = mkdtempSync(source + ".services-");
    const shared = "./libraries/services-shared/";
    const aliases = {
        "work-hot-store":shared + "work-hot-store/src/index.ts",
        "work-hot-store/lifecycle":shared + "work-hot-store/src/lifecycle.ts",
        "workflow-observation":shared + "workflow-observation/src/control.ts",
        "telemetry":shared + "telemetry/src/index.ts",
        "workflow-runtime":shared + "workflow-runtime/src/index.ts",
        "workflow-settlement":"./libraries/data-model/applied/workflow/settlement/src/boundary.ts"
    };
    try {
        const out = dir + "/entry.mjs";
        writeFileSync(source + shared + "package.json", '{"sideEffects":false}');
        execFileSync("esbuild", ["--bundle", "--format=esm", "--platform=node", "--outfile=" + out,
            "--packages=external", "--log-level=error",
            ...Object.entries(aliases).map(([name, path]) => "--alias:@visaris/" + name + "=" + path)
        ], {cwd:source, input:`
            export {ValkeyHotStore, currentRootDatumOf} from "@visaris/work-hot-store";
            export {ColdWorkAccess} from "@visaris/workflow-runtime";
            export {S3WorkArchiveStore} from "./libraries/services-shared/work-archive-store/src/work-archive-store.ts";
            export {signOffWorkflowMember} from "./libraries/services-shared/workflow-cohort-settlement/src/index.ts";
        `});
        return await import(pathToFileURL(out));
    } finally {
        // The V8 reader needs the emitted source until the disposable archive is retired.
        if (!process.env.NODE_V8_COVERAGE) rmSync(dir, {recursive:true, force:true});
    }
}
const service = await services();
const time = tick => new Date(Date.UTC(2026, 0, 1) + tick * 1000).toISOString();
const email = actor => actor + "@example.invalid";
function datum(createdBy, tick, note, delta, witness = email(createdBy)) {
    const content = {createdBy, createdAt:time(tick), note, photos:[]};
    return {...content, id:deriveDatumId(content), witness, delta};
}
// Both service ports accept opaque identities on already witnessed facts.
// No lookup from observed IDs back to request objects is permitted.
function contribution(p) {
    const verdict = ["pass","fail"].includes(p.verdict) ? {verdict:p.verdict} : {};
    return {id:p.identity, createdBy:p.author, createdAt:p.createdAt, witness:p.witness,
        note:composeNote(verdict, p.note), photos:p.photos, delta:p.effective};
}

function visit(stage, findings, pin, publication) {
    const graph = sampleDocument();
    if (pin) {
        applyPolicy(graph, pin.roles.map(key => ({key, ...pin.capabilities[key]})));
        // Preserve the exact supplied runtime configuration identity rather than
        // reconstructing and validating against an internal digest.
        graph.admission.body.configuration.configuration_id = pin.configuration_id;
        graph.admission.body.workflow.configuration_id = pin.configuration_id;
    }
    const {admission:{body,workflowId},delivery} = graph;
    const w = body.workflow;
    const [top,unit,dispatch,parent,leaf] = w.nodes;
    const root = top.node;
    w.nodes = [top,unit,dispatch];
    w.entity_tree = w.entity_tree.slice(0,2);
    w.datums = [];
    w.holdings = [];
    const place = (node,d) => {
        w.datums.push(d);
        w.holdings.push({node,datum:d.id});
    };
    const system = "workflow@visaris.system";
    const boundary = (tick,delta) => datum(system,tick,null,delta,system);
    const high = Math.max(stage,...findings.map(f => f.prior.length));
    for (let i=0; i<high; i++) place(root,boundary(4*i,1));
    if (high>stage) place(root,boundary(4*high,stage-high));
    const priorIds = new Map();
    for (const {node,prior} of findings) {
        const id = "component-" + node;
        w.nodes.push({...parent,node:id},{...leaf,node});
        w.entity_tree.push({parent:dispatch.node,child:id},{parent:id,child:node});
        const ids = [];
        prior.forEach((delta,i) => {
            const d = datum("earlier",4*i+2,"Prior " + node + i,delta);
            place(node,d);
            ids.push(d.id);
        });
        priorIds.set(node,ids);
    }
    const {configuration,workflow} = decodeWorkflowAcquisition(body);
    const cold = {workflowId,configurationId:w.configuration_id,publicationId:publication ?? delivery.publicationId,
        tenant:root,nodes:workflow.nodes,relations:workflow.entity_tree,datums:workflow.datums,holdings:workflow.holdings};
    const opening = boundary(4*high+1,0);
    const rows = {...cold,datums:[...cold.datums,opening],holdings:[...cold.holdings,{node:root,datum:opening.id}]};
    return {rows,cold,configuration,opening,root,workflowId,priorIds};
}
const placements = (rows,id) => rows.holdings.filter(h=>h.datum===id).map(h=>h.node).sort();
const credit = (rows,node,include=()=>true) => rows.holdings
    .filter(h=>h.node===node && include(h.datum))
    .reduce((sum,h)=>sum+rows.datums.find(d=>d.id===h.datum).delta,0);
const rankIn = (order,id) => {
    const idx = order.indexOf(id);
    return idx < 0 ? order.length : idx;
};

async function open(v,stage,accounts) {
    const hot = new service.ValkeyHotStore(commands());
    await hot.initialise(v.root,v.workflowId,v.rows.configurationId,v.rows);
    for (const id of accounts) {
        if (!await hot.fork(v.root,v.workflowId,id,v.rows.configurationId,stage)) throw Error("Join refused");
    }
    return hot;
}

export async function admitContributions(input) {
    const nodes = input.submissions[0].holdings;
    const v = visit(input.stage,nodes.map(node=>({node,prior:Array(input.stage).fill(1)})));
    const {root,workflowId,rows,opening} = v;
    const hot = await open(v,input.stage,["a","a","b"]);
    const joined = await hot.members(root,workflowId);
    const sent = new Map(), totals = nodes.map(()=>[]), steps = [];
    const earlier = new Set(rows.datums.map(d=>d.id));
    for (const request of input.submissions) {
        const d = contribution(request);
        sent.set(d.id,{d,request});
        const live = await hot.sync(root,workflowId,{
            nodes:rows.nodes,relations:rows.relations,datums:[d],
            holdings:request.holdings.map(node=>({node,datum:d.id}))
        },[d.id]);
        nodes.forEach((n,i)=>totals[i].push(credit(live,n,id=>!earlier.has(id))));
        const order = [...sent.keys()];
        steps.push(live.datums.filter(x=>!earlier.has(x.id))
            .sort((a,b)=>rankIn(order,a.id)-rankIn(order,b.id))
            .map(x=>({identity:x.id,holdings:placements(live,x.id)})));
    }
    const withdrawal = await hot.removeMember(root,workflowId,input.departure);
    const held = await hot.publication(root,workflowId);
    // Store enumeration is unordered. Compare complete facts in arrival order,
    // keeping unknown IDs so an extra admission cannot disappear.
    const ids = [...sent.keys()];
    const records = held.rows.datums.filter(x=>!earlier.has(x.id))
        .sort((a,b)=>rankIn(ids,a.id)-rankIn(ids,b.id)).map(x=>({
            identity:x.id,author:x.createdBy,verdict:noteVerdict(x.note) ?? "repair",
            createdAt:x.createdAt,witness:x.witness,photos:x.photos,
            note:noteText(x.note),holdings:placements(held.rows,x.id),effective:x.delta
        }));
    const currentOpening = service.currentRootDatumOf(held.rows);
    return {
        members:joined.length,
        remaining:[...held.members].sort(),
        withdrew:withdrawal!==null,
        rootStage:credit(held.rows,root),
        openingId:currentOpening.id===opening.id ? "opening" : "other:" + currentOpening.id,
        openingDelta:currentOpening.delta,
        openingHoldings:placements(held.rows,currentOpening.id),
        initial:totals.map(xs=>xs[0]),
        totals:totals.map(xs=>xs.slice(1)),
        records,
        steps
    };
}

function creditsOf(snapshot, findings, coldDatumIds) {
    return findings.map(({node,records}) => {
        const order = records.map(r=>r.identity);
        return snapshot.holdings.filter(h=>h.node===node && !coldDatumIds.has(h.datum))
            .map(h=>snapshot.datums.find(d=>d.id===h.datum))
            .filter(Boolean)
            .sort((a,b)=>rankIn(order,a.id)-rankIn(order,b.id))
            .map(({id,delta})=>({id,delta}));
    });
}

function priorDeltasOf(snapshot, findings, priorIds) {
    return findings.map(({node}) =>
        (priorIds.get(node) ?? []).map(id => {
            const found = snapshot.datums.find(d=>d.id===id);
            return found?.delta ?? null;
        })
    );
}

function locationsOf(snapshot, findings) {
    return findings.map(({node}) => {
        const found = snapshot.nodes.find(n=>n.node===node);
        return {node, location:found ? JSON.stringify(found.meta_data.location) : "missing"};
    });
}

async function observeArchive(store, v, token, rows, findings, coldDatumIds, distinctOrder) {
    const {root, workflowId, cold, priorIds} = v;
    const latest = await store.latestCompletion(root, workflowId);
    if (!latest) {
        return {
            latestPresent:false, latestMatchesToken:false, foundMatchesToken:false,
            foundPriorDeltas:[], foundCredits:[], foundHoldings:[],
            oldMatchesToken:false, oldCredits:[], newMatchesLater:false, newDatumCount:0
        };
    }
    const found = token ? await store.readProjectArchive(root, workflowId, token) : null;
    const foundPriorDeltas = found ? priorDeltasOf(found, findings, priorIds) : [];
    const foundCredits = found ? creditsOf(found, findings, coldDatumIds) : [];
    const foundHoldings = found
        ? found.datums.filter(d=>!coldDatumIds.has(d.id) && distinctOrder.includes(d.id))
            .sort((a,b)=>rankIn(distinctOrder,a.id)-rankIn(distinctOrder,b.id))
            .map(d=>({identity:d.id,holdings:placements(found,d.id)}))
        : [];
    // Restart materialises the historic index. A second occurrence of the
    // same workflow must leave the earlier snapshot independently readable.
    const fresh = {...cold,datums:[],holdings:[]};
    await store.initialiseWorkflow(fresh,async()=>true);
    const later = new Date(Date.parse(token)+1000).toISOString();
    const marker = {...service.currentRootDatumOf(rows),createdAt:later,delta:credit(rows,root)};
    marker.id = deriveDatumId(marker);
    await store.publish({...fresh,datums:[marker],holdings:[{node:root,datum:marker.id}]});
    const old = await store.readProjectArchive(root, workflowId, token);
    const updated = await store.readProjectArchive(root, workflowId, later);
    return {
        latestPresent:true,
        latestMatchesToken:latest.completedAt===token,
        foundMatchesToken:found?.completedAt===token,
        foundPriorDeltas,
        foundCredits,
        foundHoldings,
        oldMatchesToken:old?.completedAt===token,
        oldCredits:old ? creditsOf(old, findings, coldDatumIds) : [],
        newMatchesLater:updated?.completedAt===later,
        newDatumCount:updated ? updated.datums.length : 0
    };
}

export async function settle(input) {
    const v = visit(input.stage,input.findings,input.pin,input.publication);
    const {root,workflowId,rows,opening,priorIds} = v;
    const coldDatumIds = new Set(v.cold.datums.map(d=>d.id));
    // A quantity may refer to the same contribution from several items.
    // Materialise the contribution once and preserve every original holding.
    const distinct = new Map();
    for (const item of input.findings) for (const record of item.records) {
        if (distinct.has(record.identity)) {
            if (!equal(record,distinct.get(record.identity))) throw Error("Inconsistent shared decision");
            continue;
        }
        distinct.set(record.identity,record);
        const d = contribution(record);
        rows.datums.push(d);
        rows.holdings.push(...record.holdings.map(node=>({node,datum:d.id})));
    }
    const distinctOrder = [...distinct.keys()];
    const hot = await open(v,input.stage,["b"]);
    const store = new service.S3WorkArchiveStore(objects(),async id=>{
        if (id!==input.pin.configuration_id) throw Error("Incorrect archive role count lookup");
        return input.pin.roles.length;
    });
    await store.writeWorkflow(v.cold);
    let token,live,published,outcome;
    const remove = hot.removeMember.bind(hot);
    hot.removeMember = async (...args) => {
        const result = await remove(...args);
        token = result?.token;
        return result;
    };
    const ports = {hot,cold:new service.ColdWorkAccess(store),hotBuffer:{drained:async()=>false},
        configuration:async id=>{
            if (id!==input.pin.configuration_id) throw Error("Incorrect configuration lookup");
            return v.configuration;
        },
        publishedProject:async (publication,tenant,id)=>{
            if (publication!==input.publication || tenant!==root)
                throw Error("Incorrect lifecycle lookup");
            return input.publishedPin !== null && id === input.publishedPin ? input.lifecycles : {};
        },
        observation:{admit:async p=>{live=p;},publish:async p=>{published=p;}}};
    try {
        outcome = await service.signOffWorkflowMember(ports,root,workflowId,"b");
    } catch (error) {
        if (error.message!=="Workflow has no published project lifecycle") throw error;
        outcome = "rejected";
    }
    const stored = await store.readWorkflow(workflowId);
    const held = await hot.publication(root,workflowId);
    const rootNow = held ? service.currentRootDatumOf(held.rows) : null;
    const successor = rootNow === null ? null : {
        newIdentity:rootNow.id!==opening.id,
        matchesToken:rootNow.createdAt===token,
        delta:rootNow.delta ?? null,
        witness:rootNow.witness ?? ""
    };
    const storedRecords = stored.datums.filter(d=>!coldDatumIds.has(d.id) && distinctOrder.includes(d.id))
        .sort((a,b)=>rankIn(distinctOrder,a.id)-rankIn(distinctOrder,b.id))
        .map(x=>({
            identity:x.id,author:x.createdBy,verdict:noteVerdict(x.note) ?? "",
            createdAt:x.createdAt,witness:x.witness,photos:x.photos,
            note:noteText(x.note),holdings:placements(stored,x.id),delta:x.delta
        }));
    const publishedRecords = published
        ? published.workflow.datums.filter(d=>!coldDatumIds.has(d.id) && distinctOrder.includes(d.id))
            .sort((a,b)=>rankIn(distinctOrder,a.id)-rankIn(distinctOrder,b.id))
            .map(x=>({id:x.id,delta:x.delta ?? null}))
        : null;
    const items = input.findings.flatMap(({node})=>stored.holdings.some(h=>h.node===node) ? [credit(stored,node)] : []);
    const archive = await observeArchive(store, v, token, stored, input.findings, coldDatumIds, distinctOrder);
    return {
        outcome,
        publishedTerminal:published ? published.terminal : null,
        hotMembers:held === null ? null : [...held.members].sort(),
        liveMembers:live ? [...live.members].sort() : null,
        successor,
        stage:credit(stored,root),
        items,
        credits:creditsOf(stored, input.findings, coldDatumIds),
        storedRecords,
        publishedRecords,
        storedPriorDeltas:priorDeltasOf(stored, input.findings, priorIds),
        publishedPriorDeltas:published ? priorDeltasOf(published.workflow, input.findings, priorIds) : null,
        storedLocations:locationsOf(stored, input.findings),
        publishedLocations:published ? locationsOf(published.workflow, input.findings) : null,
        archive
    };
}
