import {execFileSync} from "node:child_process";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath, pathToFileURL} from "node:url";
import {
    accountInputsForScope,
    admissibleChildren,
    configurationIdentity,
    configuredChildGroups,
    constituentIndex,
    deriveScopedGlobalConfiguration,
    globalConfigurationIdentity,
    legacyGlobalConfigurationIdentity,
    materialiseEntitySubtree,
    projectDeliveryGraph,
    projectRuntimeConfiguration,
    resolveDispatchPath,
    workerRoleDisplayLabel
} from "@visaris/configuration";

async function loadAuthoring() {
    const source = fileURLToPath(new URL(".", import.meta.url));
    const dir = mkdtempSync(source + ".authoring-");
    try {
        const out = dir + "/entry.mjs";
        writeFileSync(source + "./libraries/services-shared/package.json", '{"sideEffects":false}');
        execFileSync("esbuild", ["--bundle", "--format=esm", "--platform=node", "--outfile=" + out,
            "--packages=external", "--log-level=error"
        ], {cwd: source, input: `
            export {parsePersistedGlobalConfiguration} from "./libraries/services-shared/configuration-authoring/src/persisted-configuration.ts";
        `});
        return await import(pathToFileURL(out));
    } finally {
        rmSync(dir, {recursive: true, force: true});
    }
}
const {parsePersistedGlobalConfiguration} = await loadAuthoring();

// Thin stateless wire-shape encoders from F* domain records to @visaris/configuration.
const wireParams = ps => ps.length ? ps.map(p => [p.dim, p.allowed]) : undefined;
const objParams = ps => ps.length ? Object.fromEntries(ps.map(p => [p.dim, p.allowed])) : undefined;
const wireRefs = rs => rs.length ? rs.map(r => ({id: r.id, ...(r.viewParameters.length ? {viewParameters: wireParams(r.viewParameters)} : {})})) : undefined;
const objRefs = rs => rs.length ? rs.map(r => ({id: r.id, ...(r.viewParameters.length ? {viewParameters: objParams(r.viewParameters)} : {})})) : undefined;

function capabilities(policy) {
    const byKey = new Map(policy.roles.map(role => [role.key, role]));
    return policy.capabilityKeys.map(key => {
        const {commit, propagate} = byKey.get(key);
        return [key, {commit, propagate}];
    });
}

function toPersisted(cfg) {
    const body = {
        configuration_id: "pending",
        views: cfg.views.map(d => ({id: d.id, values: d.values.map(id => ({id}))})),
        kinds: cfg.kinds,
        entities: cfg.entities.map(e => ({
            id: e.id, category: e.category, kind: e.kind,
            ...(e.typeId === null ? {} : {typeId: e.typeId}),
            ...(e.nominalId === null ? {} : {nominal_id: e.nominalId}),
            ...(e.aliases.length ? {aliases: e.aliases} : {}),
            ...(wireParams(e.viewParameters) ? {viewParameters: wireParams(e.viewParameters)} : {}),
            ...(wireRefs(e.workConfigurations) ? {workConfigurations: wireRefs(e.workConfigurations)} : {}),
            children: e.children.map(g => ({
                childKind: g.childKind, ordered: g.ordered,
                members: g.members.map(m => ({
                    id: m.id,
                    ...(wireParams(m.viewParameters) ? {viewParameters: wireParams(m.viewParameters)} : {}),
                    ...(wireRefs(m.workConfigurations) ? {workConfigurations: wireRefs(m.workConfigurations)} : {})
                }))
            }))
        })),
        semanticNames: cfg.semanticNames.map(s => [s.key, s.value]),
        workConfigurations: cfg.policies.map(p => [p.id, {
            roles: p.roles.map(r => r.key),
            capabilities: capabilities(p),
            dispatchKind: p.dispatchKind,
            workerAccountCaps: p.roles.map(r => [r.key, r.capTenths / 10]),
            photosPerWorkerPerEntity: p.photoCap
        }])
    };
    for (const {key, value} of cfg.extraFields) body[key] = value;
    return body;
}

function toGlobal(cfg) {
    return {
        views: cfg.views.map(d => ({id: d.id, values: d.values.map(id => ({id}))})),
        kinds: cfg.kinds,
        entities: cfg.entities.map(e => ({
            id: e.id, category: e.category, kind: e.kind,
            ...(e.typeId === null ? {} : {typeId: e.typeId}),
            ...(e.nominalId === null ? {} : {nominal_id: e.nominalId}),
            ...(e.aliases.length ? {aliases: e.aliases} : {}),
            ...(objParams(e.viewParameters) ? {viewParameters: objParams(e.viewParameters)} : {}),
            ...(objRefs(e.workConfigurations) ? {workConfigurations: objRefs(e.workConfigurations)} : {}),
            children: e.children.map(g => ({
                childKind: g.childKind, ordered: g.ordered,
                members: g.members.map(m => ({
                    id: m.id,
                    ...(objParams(m.viewParameters) ? {viewParameters: objParams(m.viewParameters)} : {}),
                    ...(objRefs(m.workConfigurations) ? {workConfigurations: objRefs(m.workConfigurations)} : {})
                }))
            }))
        })),
        semanticNames: Object.fromEntries(cfg.semanticNames.map(s => [s.key, s.value])),
        workConfigurations: Object.fromEntries(cfg.policies.map(p => [p.id, {
            roles: p.roles.map(r => r.key),
            capabilities: Object.fromEntries(capabilities(p)),
            dispatchKind: p.dispatchKind,
            workerAccountCaps: Object.fromEntries(p.roles.map(r => [r.key, r.capTenths / 10])),
            photosPerWorkerPerEntity: p.photoCap
        }]))
    };
}

function toRuntime(cfg, policyId) {
    const g = toGlobal(cfg);
    const policy = g.workConfigurations[policyId];
    return {...policy, views: g.views, kinds: g.kinds, entities: g.entities, semanticNames: g.semanticNames};
}

export function validateContainment({config, inspectTerm, rootProject, materialiseViews}) {
    const parsed = parsePersistedGlobalConfiguration(JSON.stringify(toPersisted(config)));
    if (!parsed.ok) return null;
    const cfg = parsed.configuration;
    const byId = new Map(cfg.entities.map(e => [e.id, e]));
    const termChildren = configuredChildGroups(byId.get(inspectTerm), byId).flatMap(g => g.members.map(m => m.id));
    const polId = byId.get(rootProject).workConfigurations[0].id;
    const runtime = projectRuntimeConfiguration(
        deriveScopedGlobalConfiguration(projectDeliveryGraph(cfg), rootProject),
        cfg.workConfigurations[polId]
    );
    const subtree = materialiseEntitySubtree(runtime, materialiseViews, inspectTerm);
    const countLeaves = (node, root) => node.relations.length === 0
        ? (root ? 0 : 1)
        : node.relations.reduce((n, c) => n + countLeaves(c, false), 0);
    return {termChildren, dagLeaves: countLeaves(subtree, true)};
}

export function evaluateProjection({config, policyId, selectedViews, admissibleParent, admissibleKind, path,
                                    orderedParent, orderedChildType, unorderedParent, unorderedChildType}) {
    const cfg = toRuntime(config, policyId);
    const orderedIndex = constituentIndex(cfg, orderedParent, orderedChildType) ?? null;
    const unorderedIndex = constituentIndex(cfg, unorderedParent, unorderedChildType) ?? null;
    let selectionValid = true;
    let parentPermitted = true;
    let subtree;
    try {
        subtree = materialiseEntitySubtree(cfg, selectedViews, admissibleParent);
    } catch (error) {
        if (/^Configuration (projection requires |view .* does not permit value |does not permit the selected view context)/.test(error.message)) {
            selectionValid = false;
            parentPermitted = false;
        } else if (/^Configuration subtree root is not view-permitted:/.test(error.message)) {
            parentPermitted = false;
        } else {
            throw error;
        }
    }
    // The frozen API returns every kind. Keep the full result alongside the
    // requested slice so an extra child can never be hidden by this lookup.
    const children = subtree ? admissibleChildren(cfg, selectedViews, admissibleParent) : [];
    let resolvedPath = null;
    try {
        const stages = resolveDispatchPath(cfg, selectedViews,
            path.map(s => s.index === null ? {id: s.id} : {id: s.id, index: s.index}));
        resolvedPath = stages.map(s => ({id: s.entity.id, index: s.index ?? null}));
    } catch (error) {
        if (!/^Configuration (dispatch (path |root )|projection requires |view .* does not permit value |does not permit the selected view context)/.test(error.message)) throw error;
    }
    return {
        selectionValid,
        parentPermitted,
        allChildren: children.map(({kind, id}) => ({kind, id})),
        admissibleChildren: children.filter(e => e.kind === admissibleKind).map(e => e.id),
        materialised: subtree?.relations.map(e => e.id) ?? [],
        resolvedPath, orderedIndex, unorderedIndex
    };
}

const lexical = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const params = p => Object.entries(p ?? {}).map(([dim, allowed]) => ({dim, allowed}));
const restrictions = item => ({
    viewParameters: params(item.viewParameters),
    workConfigurations: (item.workConfigurations ?? []).map(r => ({id: r.id, viewParameters: params(r.viewParameters)}))
});

function graph(source) {
    return {
        nodes: source.entities.map(e => ({
            id: e.id, category: e.category, kind: e.kind, typeId: e.typeId ?? null,
            nominalId: e.nominal_id ?? null, aliases: e.aliases ?? [], ...restrictions(e),
            children: e.children.map(g => ({
                childKind: g.childKind, ordered: g.ordered,
                members: g.members.map(m => ({id: m.id, ...restrictions(m)}))
            }))
        })),
        dimensions: source.views.map(({id, values}) => ({id, values: values.map(v => v.id)})),
        kinds: source.kinds,
        names: Object.entries(source.semanticNames).map(([key, value]) => ({key, value}))
            .sort((a, b) => lexical(a.key, b.key)),
        indices: source.constituentIndices.toSorted((a, b) =>
            lexical(a.parentTypeId, b.parentTypeId) || lexical(a.childTypeId, b.childTypeId)),
        domains: source.entryViewDomains.map(params)
    };
}

function snapshot(scope) {
    return structuredClone({
        entryId: scope.entryId, graph: graph(scope),
        policies: Object.entries(scope.workConfigurations).map(([id, p]) => ({
            id, dispatchKind: p.dispatchKind, photoCap: p.photosPerWorkerPerEntity,
            capabilityKeys: Object.keys(p.capabilities),
            roles: p.roles.map(key => ({key, ...p.capabilities[key], capTenths: p.workerAccountCaps[key] * 10}))
        })).sort((a, b) => lexical(a.id, b.id))
    });
}

export function scopeAndFlatten({config, entryRoot, labelRoles}) {
    const global = toGlobal(config);
    const scope = deriveScopedGlobalConfiguration(projectDeliveryGraph(global), entryRoot);
    const once = snapshot(scope);
    const twice = snapshot(deriveScopedGlobalConfiguration(scope, entryRoot));
    const policy = global.entities.find(e => e.id === entryRoot).workConfigurations[0].id;
    const runtime = projectRuntimeConfiguration(scope, global.workConfigurations[policy]);
    const inputs = accountInputsForScope(global, entryRoot);
    return {
        once, twice, runtime: graph(runtime),
        formattedLabels: labelRoles.map(r => workerRoleDisplayLabel(r.roleIndex, labelRoles) ?? null),
        admissionInputs: inputs.roles.map(r => ({...r, cap: inputs.workerAccountCaps[r.roleIndex]}))
    };
}

export function configurationIdentityCheck({left, right, runtimeRoot, runtimePolicy}) {
    const pair = [toGlobal(left), toGlobal(right)];
    const pin = g => projectRuntimeConfiguration(
        deriveScopedGlobalConfiguration(projectDeliveryGraph(g), runtimeRoot), g.workConfigurations[runtimePolicy]);
    // A bijection over this call's observed digests. Preserve every equality
    // across the six identifiers, including cross-version collisions.
    const keys = new Map();
    const intern = digest => {
        if (typeof digest !== "string" || !/^[0-9a-f]{64}$/.test(digest)) throw new Error("Invalid identity");
        if (!keys.has(digest)) keys.set(digest, keys.size);
        return keys.get(digest);
    };
    return {
        runtime: pair.map(g => intern(configurationIdentity(pin(g)))),
        global: pair.map(g => intern(globalConfigurationIdentity(g))),
        legacyGlobal: pair.map(g => intern(legacyGlobalConfigurationIdentity(g)))
    };
}
