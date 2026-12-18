"""Materialise deterministic stimuli independently of either production engine."""
import base64
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TRACES = json.loads((ROOT / "requirements/requirement-7/TRACES.json").read_text())
FIXTURE = TRACES["fixture"]
FINDING = FIXTURE["finding"]
PHOTO = base64.b64decode(FIXTURE["photo"]["bytesBase64"], validate=True)
assert FIXTURE["photo"]["sha256"] == "$photoDigest"
FIXTURE["photo"]["sha256"] = sha256(PHOTO).hexdigest()
for plan in TRACES["plans"].values():
    for packet in [plan, *plan["work"]]:
        assert all(key == "$photoDigest" for key in packet["photoDigests"])
        packet["photoDigests"] = [FIXTURE["photo"]["sha256"] for _ in packet["photoDigests"]]
WORKFLOW = sha256(b"mobile-spec/workflow-blue").hexdigest()
PIN = sha256(b"mobile-spec/published-blue").hexdigest()
OPENING = sha256(b"mobile-spec/opening").hexdigest()
NODE = FINDING["nodeIds"][-1]
VEHICLE = FIXTURE["path"][-1]

def compact(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


def stimulus(command, *, rollback=False, subject=FIXTURE["subject"], tenant=FIXTURE["tenant"]):
    path = FIXTURE["path"]
    ids = ["class", "unit", VEHICLE, *FINDING["nodeIds"]]
    kinds = ["class", "unit", "vehicle", "component", "defect"]
    names = dict(zip(ids, path[-3:] + FINDING["classification"], strict=True))
    roles = ["opening", "service", "checking"]
    policy = dict(roles=roles, capabilities=[[role, dict(commit=True, propagate=role != "service")] for role in roles],
                  dispatchKind="vehicle", workerAccountCaps=[[role, 2] for role in roles], photosPerWorkerPerEntity=4)
    entities = []
    for i, (node, kind) in enumerate(zip(ids, kinds)):
        children = [] if node == NODE else [dict(childKind=kinds[i+1], ordered=False, members=[dict(id=ids[i+1])])]
        if i < 3:
            entities.append(dict(id="type-" + kind, category="type", kind=kind, children=[]))
            entities.append(dict(id=node, nominal_id=node, category="term", typeId="type-" + kind, kind=kind, children=children))
        else:
            entities.append(dict(id=node, nominal_id=node, category="type", kind=kind, children=children))
    graph = dict(views=[dict(id="regime", values=[dict(id="routine")]),
                        dict(id="area", values=[dict(id="interior")])],
                 kinds=kinds, entities=entities, semanticNames=sorted({**names, "routine":path[0], "interior":path[1],
                     "opening":"Opening", "service":"Service", "checking":"Checking"}.items()))
    configuration = dict(configuration_id=PIN, **policy, **graph)
    delivery = dict(publicationId=FIXTURE["publication"], projectPolicy=policy,
                    configuration=dict(**graph, entryId=ids[0], entryViewDomains=[], constituentIndices=[],
                                       workConfigurations=[["blue", policy]]))
    nodes = [dict(node=node, nominal_id=node, meta_data=dict(views=["routine", "interior"], severity="high" if i >= 3 else "low",
                                          location=[0.625, 0.375, 0] if i >= 3 else "n/a"))
             for i, node in enumerate(ids)]
    opening = dict(id=OPENING, note=None, photos=[], createdBy=FIXTURE["subject"], createdAt=FIXTURE["opening"]["createdAt"],
                   delta=0, witness=f"{FIXTURE['subject']}@example.invalid")
    workflow = dict(workflow_id=WORKFLOW, configuration_id=PIN, nodes=nodes,
                    entity_tree=[dict(parent=a, child=b) for a,b in zip(ids,ids[1:])],
                    datums=[opening], holdings=[dict(node=ids[0], datum=OPENING)], members=FIXTURE["opening"]["members"])
    role = dict(roleIndex=FIXTURE["roleIndex"], workflowId=WORKFLOW)
    return dict(command=command, subject=subject, tenant=tenant, rollback=rollback, delivery=compact(delivery),
                admission=dict(workflowId=WORKFLOW, body=compact(dict(workflow=workflow, configuration=configuration))),
                save=dict(**role, node=NODE, content=dict(note=FINDING["note"], photos=[list(PHOTO)], createdAt=FINDING["createdAt"])),
                completion=dict(**role, node=NODE, control="complete", createdAt=FINDING["createdAt"]),
                surface=dict(**role, closedHistory=False, selectedNavigatorId=VEHICLE,
                             selectedFilterIds={k:[] for k in ["component", "defect", "severity", "grid", "status"]},
                             grid=dict(columns=4, rows=4)))
