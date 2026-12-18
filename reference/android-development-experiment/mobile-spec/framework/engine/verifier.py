"""Independent oracle. No native package or generated consumer imports this module."""
import re
import subprocess

from .model import canonical, decode, digest, require


def matches(schema, v):
    if isinstance(schema, str):
        return {"bool": type(v) is bool, "int": type(v) is int and abs(v) < 2**53,
                "string": isinstance(v, str), "null": v is None,
                "undefined": v == {"$": "undefined"}}.get(schema, False)
    if not isinstance(schema, dict):
        return False
    if schema.keys() == {"oneOf"}:
        return any(matches(k, v) for k in schema["oneOf"])
    if schema.keys() == {"array"}:
        return isinstance(v, list) and all(matches(schema["array"], item) for item in v)
    if schema.keys() == {"dictionary"}:
        return isinstance(v, dict) and "$" not in v and all(matches(schema["dictionary"], x) for x in v.values())
    if schema.keys() == {"tuple"}:
        return isinstance(v, list) and len(v) == len(schema["tuple"]) and all(
            matches(k, item) for k, item in zip(schema["tuple"], v))
    if schema.keys() == {"literal"}:
        return canonical(v) == canonical(schema["literal"])
    if schema.keys() in ({"record"}, {"record", "optional"}):
        fields = schema["record"]
        return (isinstance(v, dict) and "$" not in fields and
                (fields.keys() - set(schema.get("optional", []))) <= v.keys() <= fields.keys()
                and all(matches(fields[k], item) for k, item in v.items()))
    return False


def oracle(op):
    mode = op.get("oracle", "finite")
    require(mode in ("finite", "predicate", "exact"), f"Unsupported oracle {mode}")
    return mode


def needs_driver(mode, checker):
    if mode == "predicate":
        require(checker is not None,
                "Open predicate requires the extracted specification driver. "
                "Use proof mode or prove finite completeness.")
        return True
    return mode == "exact" and checker is not None


def evaluate_probes(checker, calls):
    """Evaluate actual values against captured F* inputs in a single driver invocation."""
    if not calls:
        return []
    require(checker is not None, "Predicate observations require the extracted specification driver")
    payload = [[key, value] for key, value, _ in calls]
    result = subprocess.run([checker, "--evaluate"], input=canonical(payload), text=True,
                            capture_output=True, timeout=45)
    require(result.returncode == 0, f"Predicate driver exited {result.returncode}: {result.stderr[:900]}")
    responses = decode(result.stdout)
    require(isinstance(responses, list) and len(responses) == len(calls),
            "Incomplete predicate responses")
    decisions = []
    for response, (key, value, laws) in zip(responses, calls):
        require(isinstance(response, list) and len(response) == 2 and response[0] == key,
                f"Wrong predicate response for {key}")
        probe = response[1]
        if probe is None:
            decisions.append(None)  # Typed decoder rejected the observation.
            continue
        require(isinstance(probe, dict) and probe.keys() in ({"value", "holds"}, {"value", "holds", "transitions"})
                and isinstance(probe["holds"], list) and len(probe["holds"]) == len(laws)
                and all(type(flag) is bool for flag in probe["holds"]),
                f"Malformed predicate response for {key}")
        require(canonical(probe["value"]) == canonical(value),
                f"Decoder lost information for {key}")
        decisions.append(probe)
    return decisions


def evaluate(checker, calls):
    """Replay fixed values under a candidate specification for mutation analysis."""
    return [probe["holds"] if probe is not None else None for probe in evaluate_probes(checker, calls)]


def transition_marks(op, probe):
    names = op.get("transitions", {})
    marks = probe.get("transitions", [])
    require(isinstance(names, dict) and (not names or "transitions" in probe) and isinstance(marks, list)
            and all(isinstance(m, str) and m in names for m in marks)
            and len(marks) == len(set(marks)), f"Malformed transition evidence for {op['name']}")
    return marks


def coverage(op, passed=None):
    """Separate generated controls from transitions actually witnessed on passing calls."""
    partitions = op.get("partitions", {})
    transitions = op.get("transitions", {})
    if passed is None:
        ids = {row["id"] for row in op["cases"]}
        for groups in (partitions, transitions):
            require(isinstance(groups, dict), f"Invalid coverage groups for {op['name']}")
            for name, hits in groups.items():
                require(isinstance(name, str) and name.strip() and isinstance(hits, list)
                        and all(isinstance(key, str) and key in ids for key in hits)
                        and len(hits) == len(set(hits)), f"Invalid coverage group {op['name']}/{name}")
        for name, hits in transitions.items():
            positive = {row["id"] for row in op["cases"]
                        if any(name in transition_marks(op, p) for p in row["allowed"])}
            require(positive == set(hits), f"Transition controls disagree for {op['name']}/{name}")
    else:
        partitions = {name: [key for key in hits if key in passed] for name, hits in partitions.items()}
        transitions = {name: [key for key, marks in passed.items() if name in marks] for name in transitions}
    return {"partitions": partitions, "transitions": transitions,
            "uncoveredPartitions": sorted(k for k, v in partitions.items() if not v),
            "uncoveredTransitions": sorted(k for k, v in transitions.items() if not v)}


def validate_input_shape(schema):
    """Reject fixture selectors in a projected record, including nested variants."""
    if isinstance(schema, str):
        return
    require(isinstance(schema, dict), "Expected an input schema")
    if "record" in schema:
        fields = schema["record"]
        optional = schema.get("optional", [])
        require(isinstance(fields, dict) and fields and isinstance(optional, list)
                and len(set(optional)) == len(optional) and set(optional) <= fields.keys(),
                "Invalid input record or unknown optional field")
        for key, field in fields.items():
            require(not re.fullmatch(r"(?:test|case|fixture|scenario|example)(?:[_-]?(?:id|name|index|tag))?",
                                     key, re.I), f"Test selector in input shape: {key}")
            validate_input_shape(field)
        if len(fields) == 1:
            field, = fields
            require(not (field.lower() in {"tag", "variant", "kind", "mode", "script", "follow"}
                         and fields[field] in ("string", "int")),
                    "A single selector cannot describe a record stimulus")
    elif "oneOf" in schema or "tuple" in schema:
        for choice in schema.get("oneOf", schema.get("tuple")):
            validate_input_shape(choice)
    elif "array" in schema or "dictionary" in schema:
        validate_input_shape(schema.get("array", schema.get("dictionary")))


def inspect(plan, leaves, counts, checker=None):
    """Validate positive controls and find countermodels to single-law deletion."""
    controls, original = [], []
    names = set()
    used = set()
    analysis = {}
    for index, op in enumerate(plan):
        require(isinstance(op, dict), f"Typed projection rejected a non-satisfying or non-singleton answer at operation {index + 1}")
        name, laws = op["name"], op["laws"]
        mode = oracle(op)
        checked = needs_driver(mode, checker)
        require(re.fullmatch(r"[\w.-]+", name) and name not in names, f"Invalid operation {name}")
        names.add(name)
        validate_input_shape(op["domain"])
        require(laws and len(laws) == len(set(laws)) and set(laws) <= leaves, f"Bad laws for {name}")
        for row in op["cases"]:
            active = row.get("active", laws)
            require(active and set(active) <= set(laws) and len(set(active)) == len(active),
                    f"Invalid active rules for {name}")
            used.update(active)
        require(op["coverage"] and 0 < len(op["cases"]) == counts.get(name), f"Case count for {name}")
        failed = [key for key, holds in op["properties"].items() if holds is not True]
        require(op["properties"] and not failed, f"Independent checks failed for {name}: {failed}")
        witnesses = {}
        ids, meanings = set(), {}
        for row in op["cases"]:
            case_id = row["id"]
            require(isinstance(case_id, str) and case_id and case_id not in ids,
                    f"Empty or duplicate obligation {name}/{case_id}")
            ids.add(case_id)
            require(matches(op["domain"], row["input"]), f"Bad stimulus {name}/{case_id}")
            require(row["allowed"], f"No outcome for {name}/{case_id}")
            allowed = {canonical(p["value"]) for p in row["allowed"]}
            meaning = (set(row.get("active", laws)), allowed)
            require(meanings.setdefault(canonical(row["input"]), meaning) == meaning,
                    f"Same encoded stimulus has conflicting obligations in {name}/{case_id}")
            require(mode != "exact" or len(allowed) == 1, f"Non-unique exact answer for {name}/{case_id}")
            observed = {}
            for probe in row["allowed"] + row["probes"]:
                value, flags = probe["value"], probe["holds"]
                marks = transition_marks(op, probe)
                require(observed.setdefault(canonical(value), (marks, flags)) == (marks, flags),
                        f"Ambiguous probe evidence for {name}/{case_id}")
                require(matches(op["codomain"], value) and len(flags) == len(laws)
                        and all(type(v) is bool for v in flags), f"Bad probe {name}/{case_id}")
                if checked:
                    controls.append((name + "/" + case_id, value, laws))
                    original.append(probe)
                # A predicate can admit outputs outside the positive controls.
                if mode != "predicate" or canonical(value) in allowed:
                    require(all(flags) == (canonical(value) in allowed),
                            f"Law/permission disagreement {name}/{case_id} at {value!r}, laws {flags}")
                if flags.count(False) == 1:
                    key = laws[flags.index(False)]
                    require(key in row.get("active", laws), f"Inactive deletion witness {name}/{case_id}/{key}")
                    witnesses.setdefault(key, {"case": case_id, "input": row["input"], "alternative": value})
        analysis[name] = {"oracle": mode, "coverage": op["coverage"], "count": len(ids),
                          "laws": laws, "properties": list(op["properties"]), "independenceWitnesses": witnesses,
                          "undecidedLaws": sorted(set(laws)-witnesses.keys()), **coverage(op)}
    require(used == leaves, f"Unbound leaf requirements {leaves-used}")
    require(names == counts.keys(), "Missing operation")
    for (key, _, _), expected, probe in zip(controls, original, evaluate_probes(checker, controls), strict=True):
        require(probe == expected, f"Observation decoder disagrees with typed control for {key}")
    return analysis


def requests(plan):
    return [{"operation": op["name"], "id": op["name"] + "/" + row["id"], "input": row["input"]}
            for op in plan for row in op["cases"]]


def case_rules(plan):
    """Return the obligations active for each stimulus, keyed by native case ID."""
    return {op["name"] + "/" + row["id"]: row.get("active", op["laws"])
            for op in plan for row in op["cases"]}


def outcomes(plan):
    return {op["name"] + "/" + row["id"]: [p["value"] for p in row["allowed"]]
            for op in plan for row in op["cases"]}


def wire(value):
    """Validate the transport independently of the required business result."""
    if isinstance(value, list):
        return all(wire(item) for item in value)
    if isinstance(value, dict):
        if "$" not in value:
            return all(wire(item) for item in value.values())
        if value == {"$":"undefined"}:
            return True
        if value.keys() != {"$", "value"} or value["$"] != "number":
            return False
        number = value["value"]
        if not isinstance(number, str):
            return False
        if number in ("NaN", "Infinity", "-Infinity"):
            return True
        return (bool(re.fullmatch(r"-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?", number))
                and (not float(number).is_integer() or abs(float(number)) >= 2**53))
    return value is None or type(value) in (str, bool) or (type(value) is int and abs(value) < 2**53)


def verify(plan, observed, checker=None):
    required = {r["id"]: r for r in requests(plan)}
    operations = {op["name"]: op for op in plan}
    checked = {name for name, op in operations.items() if needs_driver(oracle(op), checker)}
    actual = {}
    require(isinstance(observed, list), "Runner did not return an observation array")
    for row in observed:
        require(isinstance(row, dict) and row.keys() == {"id", "actual"}, "Malformed observation")
        key, value = row["id"], row["actual"]
        require(isinstance(key, str) and key in required and key not in actual,
                f"Unknown or duplicate observation {key}")
        require(wire(value), f"Malformed observation value {key}")
        actual[key] = value
    require(actual.keys() == required.keys(), f"Unexercised IDs {sorted(required.keys()-actual.keys())[:8]}")
    calls = [(key, actual[key], operations[item["operation"]]["laws"])
             for key, item in required.items() if item["operation"] in checked]
    decisions = {key: p for (key, _, _), p in zip(calls, evaluate_probes(checker, calls), strict=True)}
    controls = {op["name"] + "/" + row["id"]: row["allowed"] for op in plan for row in op["cases"]}
    passed = {op["name"]: {} for op in plan if op.get("partitions") or op.get("transitions")}
    failures = []
    for key, item in required.items():
        op = operations[item["operation"]]
        value = actual[key]
        valid = matches(op["codomain"], value)
        encoded = canonical(value)
        control = next((p for p in controls[key] if canonical(p["value"]) == encoded), None)
        permitted = valid and control is not None
        if key in decisions:
            probe = decisions[key]
            flags = probe["holds"] if probe is not None else None
            holds = valid and flags is not None and all(flags)
            if oracle(op) == "exact":
                require(holds == permitted, f"Exact table and predicate disagree for {key}")
                if holds:
                    require(transition_marks(op, probe) == transition_marks(op, control),
                            f"Exact transition disagreement for {key}")
        else:
            probe, holds = control, permitted
        if not holds:
            expected = [p["value"] for p in controls[key]]
            detail = {"allowed": expected}
            if key in decisions:
                detail = {"examples": expected, "decoded": probe is not None}
                if probe is not None:
                    detail["failedLaws"] = [law for law, ok in zip(op["laws"], probe["holds"]) if not ok]
            failures.append({**item, **detail, "actual": value, "inCodomain": valid})
        elif op["name"] in passed:
            passed[op["name"]][key.split("/", 1)[1]] = transition_marks(op, probe)
    return {"count": len(actual), "observations": actual, "sha256": digest(actual),
            "coverage": {name: coverage(operations[name], hits) for name, hits in passed.items()},
            "failureIds": [f["id"] for f in failures], "mismatches": len(failures), "counterexample": failures[0] if failures else None}


def execute(plan, executable, backend, work, checker=None):
    command = executable if backend == "process" else (
        ["node", executable] if backend == "javascript" else [executable])
    # The subprocess receives neither the law matrix nor the permitted outputs.
    result = subprocess.run(command, input=canonical(requests(plan)), text=True, cwd=work,
                            capture_output=True, timeout=45)
    require(result.returncode == 0, f"Runner exited {result.returncode}: {result.stderr[:900]}")
    return verify(plan, decode(result.stdout), checker=checker)
