// testing@c96c3a19 local-data/src/derivation.ts:61-66 identifies the
// severity dimension by this exact spelling at the frozen boundary.
const legacySeverityView = 'Handback';
const nativeView = (config,key) => key === config.severityView ? legacySeverityView : key;
export const selectedView = config => nativeView(config,config.selected);
export const decodedView = (config,key) => key === legacySeverityView ? config.severityView : key;

function group(childKind,members) {
    return [{childKind,ordered:false,members}];
}
function type(id,kind,children=[]) {
    return {id,nominal_id:id,kind,category:"type",children};
}
function term(id,kind,children) {
    return {id,nominal_id:id,kind,typeId:kind,category:"term",children};
}
export function configuration(config) {
    const {root,dispatch,branches,views,policy,cap} = config;
    const choices = branches.flatMap(({parent,children}) => [parent,...children]);
    const names = choices.filter(c => c.label !== null).map(c => [c.key,c.label]);
    const children = [...new Set(branches.flatMap(b => b.children.map(c => c.key)))];
    const members = branches.map(b => b.views.length ? {
        id:b.parent.key,viewParameters:{Scope:b.views.map(key => nativeView(config,key))}
    } : {id:b.parent.key});
    return {...policy, photosPerWorkerPerEntity:cap,
        workerAccountCaps:Object.fromEntries(policy.roles.map(key => [key,2])),
        dispatchKind:"Vehicle", views:[{id:"Scope",values:views.map(key => ({id:nativeView(config,key)}))}],
        kinds:["Unit","Vehicle","Component","Defect"],semanticNames:Object.fromEntries(names),
        entities:[
            type("Unit","Unit"),term(root,"Unit",group("Vehicle",[{id:dispatch}])),
            type("Vehicle","Vehicle"),term(dispatch,"Vehicle",group("Component",members)),
            ...branches.map(b => type(b.parent.key,"Component",group("Defect",b.children.map(c => ({id:c.key}))))),
            ...children.map(id => type(id,"Defect"))
        ]
    };
}
