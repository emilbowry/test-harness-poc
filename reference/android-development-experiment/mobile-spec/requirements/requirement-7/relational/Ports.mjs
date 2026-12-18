// Synchronous versions of the public storage ports for isolated offline tests.
// The production package owns all workflow queries, writes and presentations.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {prepareRelationalStorage} from './libraries/data-model/applied/local-data/dist/src/relational/schema.js';
import {admitWorkflow, receiveConfigurationDelivery} from './libraries/data-model/applied/local-data/dist/src/javascriptcore.js';

import {configurationIdentity} from '@visaris/configuration';
import {decodeConfiguration} from '@visaris/contracts/api-contract';
import {deriveDatumId} from '@visaris/ontology';
import {workflowIdFromRootPrefix} from '@visaris/necessary-root-prefix-packet';

const seed = readFileSync(new URL('./sample.json', import.meta.url), 'utf8');

// All identities are derived from the supplied graph, policy and opening. The
// default policy is a fixture for callers that do not exercise role changes.
export function applyPolicy(sample, stages) {
    const {delivery, admission:{body:{configuration, workflow}}} = sample;
    const policy = delivery.projectPolicy;
    if (stages) {
        policy.roles = stages.map(stage => stage.key);
        policy.capabilities = stages.map(({key,commit,propagate}) => [key,{commit,propagate}]);
        policy.workerAccountCaps = stages.map(({key}) => [key,2]);
    }
    delivery.configuration.workConfigurations = [['blue', structuredClone(policy)]];
    Object.assign(configuration, structuredClone(policy));
    configuration.configuration_id = workflow.configuration_id = configurationIdentity(decodeConfiguration(configuration));
}

// Replay the supplied historical rows as one acquisition. Holdings on
// quantity copies point to the very same contribution identifier.
export function applyHistory(sample, records, copies = []) {
    const w = sample.admission.body.workflow;
    if (records.some(e => e.root)) {
        w.datums = [];
        w.holdings = [];
    }
    for (const e of records) {
        const content = {createdAt:new Date(e.at).toISOString(), createdBy:e.author, note:e.note, photos:[]};
        const id = deriveDatumId(content);
        w.datums.push({...content, id, witness:e.author + "@example.invalid",
            ...(e.delta === null ? {} : {delta:e.delta})});
        const nodes = e.root ? [w.nodes[0].node] : [sample.save.node, ...copies];
        for (const node of nodes) w.holdings.push({node,datum:id});
    }
}

export function sampleDocument() {
    const sample = JSON.parse(seed);
    const {workflow} = sample.admission.body;
    const opening = workflow.datums[0];
    workflow.holdings[0].datum = opening.id = deriveDatumId(opening);
    const id = workflowIdFromRootPrefix({nodes: workflow.nodes, relations: workflow.entity_tree,
        cut: sample.surface.selectedNavigatorId});
    workflow.workflow_id = id;
    for (const request of [sample.admission, sample.save, sample.completion, sample.surface]) request.workflowId = id;
    applyPolicy(sample);
    return sample;
}

export function openStore(mutate, filename = ':memory:', faults = {}, actor) {
    const sample = sampleDocument();
    if (actor !== undefined) sample.subject = actor;
    if (mutate) mutate(sample);
    const {subject, admission, completion} = sample;
    const db = new DatabaseSync(filename);
    const memory = filename === ':memory:';
    const media = new Map();
    const dir = filename + '.files';
    if (!memory) mkdirSync(dir, {recursive:true});
    const path = key => {
        if (!/^(?:cache|(?:object|configuration)-[a-f0-9]{64})$/.test(key))
            throw new Error('Unexpected document identifier');
        return dir + '/' + key;
    };
    function read(key) {
        if (memory) return media.get(key) ?? null;
        return existsSync(path(key)) ? readFileSync(path(key), 'utf8') : null;
    }
    function put(key, value) {
        if (memory) media.set(key, value);
        else writeFileSync(path(key), value);
    }
    const ports = {
        localAccountSubject: subject,
        sqliteBatch({statements}) {
            db.exec('SAVEPOINT host_batch');
            const changes = () => db.prepare('SELECT total_changes() AS n').get().n;
            const before = faults.beforeCommit ? changes() : undefined;
            try {
                const results = statements.map(({sql, parameters}) => {
                    const statement = db.prepare(sql);
                    return {rows: statement.all(parameters)};
                });
                if (before !== undefined && changes() !== before) faults.beforeCommit();
                db.exec('RELEASE host_batch');
                return {results};
            } catch (error) {
                db.exec('ROLLBACK TO host_batch; RELEASE host_batch');
                throw error;
            }
        },
        objectPut: values => values.map(value => {
            faults.beforeImage?.();
            const id = createHash('sha256').update(Buffer.from(value, 'base64')).digest('hex');
            put('object-' + id, value);
            return id;
        }),
        objectGet: ids => ids.map(id => read('object-' + id)),
        objectContains: ids => ids.map(id => read('object-' + id) !== null),
        configurationDocumentsPut: docs => docs.map(({configurationId, payload}) => {
            const key = 'configuration-' + configurationId;
            if (read(key) === null) put(key, payload);
            return configurationId;
        }),
        configurationDocumentsGet: ids => ids.map(id => read('configuration-' + id)),
        cachedConfigurationDocumentGet: () => read('cache'),
        cachedConfigurationDocumentPut(value) {
            put('cache', value);
            return value;
        }
    };
    const previous = new Map(Object.keys(ports).map(k => [k, Object.getOwnPropertyDescriptor(globalThis,k)]));
    const activate = () => Object.assign(globalThis, ports);
    function close() {
        db.close();
        for (const [k, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, k, descriptor);
            else delete globalThis[k];
        }
    }
    activate();
    try {
        prepareRelationalStorage();
        if (mutate !== null) {
            receiveConfigurationDelivery(JSON.stringify({body: JSON.stringify(sample.delivery)}));
            admitWorkflow(JSON.stringify({...admission, body: JSON.stringify(admission.body)}));
        }
        return {db, sample, subject, workflowId:admission.workflowId, node:completion.node,
                opening:admission.body.workflow.datums[0], close, activate};
    } catch (error) {
        close();
        throw error;
    }
}
