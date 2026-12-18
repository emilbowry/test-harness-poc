"""Check the structure and cross-references of group 7's trace data, without a target."""
import base64
import json
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(f"requirement-7/TRACES.json: {message}")


def unique_object(pairs):
    result = {}
    for name, value in pairs:
        require(name not in result, f"duplicate key {name!r}")
        result[name] = value
    return result


def fields(value, names, where):
    require(isinstance(value, dict) and value, f"expected nonempty object at {where}")
    missing = set(names.split()) - value.keys()
    require(not missing, f"missing {sorted(missing)} at {where}")


def names(value, where):
    require(isinstance(value, list) and value and
            all(isinstance(item, str) and item.strip() for item in value),
            f"expected nonempty list of names at {where}")
    require(len(set(value)) == len(value), f"duplicate name at {where}")


def references(value, bound, where):
    if isinstance(value, str) and value.startswith("$"):
        require(value in bound, f"unbound {value} at {where}")
    elif isinstance(value, dict):
        for item in value.values():
            references(item, bound, where)
    elif isinstance(value, list):
        for item in value:
            references(item, bound, where)


def check(root: Path, sentences: dict[str, str]) -> int:
    path = root / "requirements/requirement-7/TRACES.json"
    data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    fields(data, "scope version fixture projections plans traces", "document")
    require(data["scope"] == "7" and type(data["version"]) is int and data["version"] == 1,
            "unrecognised group or version")

    fixture = data["fixture"]
    fields(fixture, "issuer subject tenant roleIndex session publication path opening "
           "network clock photo finding", "fixture")
    fields(fixture["opening"], "createdAt witnessed phase members local closed", "opening")
    fields(fixture["finding"], "classification grid severity quantity note createdAt photos nodeIds",
           "finding")
    fields(fixture["photo"], "mediaType bytesBase64 sha256", "photo")
    encoded = fixture["photo"]["bytesBase64"]
    require(isinstance(encoded, str) and encoded, "empty photograph")
    require(base64.b64decode(encoded, validate=True), "empty photograph bytes")
    digest = "$photoDigest"
    require(digest == fixture["photo"]["sha256"], "photograph digest must be derived from bytes")
    require(fixture["finding"]["photos"] == ["photo"], "unresolved finding photograph")

    fields(data["projections"], "", "projections")
    for name, projection in data["projections"].items():
        fields(projection, "workflowId configurationId openingId findings", name)
        require(isinstance(projection["findings"], list), f"expected array at {name}.findings")
        for finding in projection["findings"]:
            fields(finding, "id author content status draftEditable delta witnessed", name)
            require(finding["content"] == "finding", f"unknown content at {name}")

    fields(data["plans"], "", "plans")
    for name, plan in data["plans"].items():
        fields(plan, "work photoDigests signOffs", name)
        for key in ("work", "photoDigests", "signOffs"):
            require(isinstance(plan[key], list), f"expected array at {name}.{key}")
        for packet in plan["work"]:
            fields(packet, "workflowId datumId author note createdAt placementIds delta photoDigests",
                   name)
            names(packet["placementIds"], f"{name}.placementIds")
            require(isinstance(packet["photoDigests"], list), f"missing photo list at {name}")
        for entry in [plan, *plan["work"]]:
            require(all(photo == digest for photo in entry["photoDigests"]),
                    f"unknown photo digest at {name}")

    traces = data["traces"]
    require(isinstance(traces, list) and traces, "no traces")
    seen = set()
    parents = {rule.rpartition(".")[0] for rule in sentences}
    leaves = {rule for rule in sentences if rule.startswith("7.") and rule not in parents}
    for index, trace in enumerate(traces):
        fields(trace, "id phase rules steps", f"trace {index}")
        name = trace["id"]
        require(isinstance(name, str) and name.strip() and name not in seen,
                f"invalid or duplicate trace ID {name!r}")
        seen.add(name)
        require(trace["phase"] in ("offline", "portable-runtime", "connected"),
                f"unknown phase at {name}")
        names(trace["rules"], f"{name}.rules")
        invalid = set(trace["rules"]) - leaves
        require(not invalid, f"expected group 7 leaf IDs at {name}, got {sorted(invalid)}")
        require(isinstance(trace["steps"], list) and trace["steps"], f"no steps at {name}")
        bound = {"$workflow", "$pin", "$opening", "$bundle", digest}
        for number, step in enumerate(trace["steps"], start=1):
            where = f"{name} step {number}"
            fields(step, "action expect", where)
            require(isinstance(step["action"], str) and step["action"].strip(),
                    f"missing action at {where}")
            fields(step["expect"], "", f"{where}.expect")
            if step["action"] == "save":
                require(step.get("input") == "finding", f"unknown save input at {where}")
            for key in ("bytes", "peerPhotoBytes"):
                if key in step["expect"]:
                    require(step["expect"][key] == "photo", f"unknown photo at {where}")
            references({k: v for k, v in step.items() if k not in ("bind", "expect")}, bound, where)
            if "bind" in step:
                require(step["bind"] == "$datum" and "$datum" not in bound and
                        step["action"] == "save" and "fault" not in step,
                        f"invalid binding at {where}")
                bound.add("$datum")
            references(step["expect"], bound, where)
            for key, section in (("projection", "projections"), ("peerProjection", "projections"),
                                 ("plan", "plans")):
                if key in step["expect"]:
                    ref = step["expect"][key]
                    require(isinstance(ref, str) and ref in data[section],
                            f"unknown {key} at {where}")
                    references(data[section][ref], bound, where)
    return len(seen)
