"""One independently judged offline lifecycle on Apple and installed Android hosts."""
import argparse
import base64
from copy import deepcopy
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import time
import uuid
from scenario import FIXTURE, FINDING, NODE, OPENING, PHOTO, PIN, TRACES, WORKFLOW, compact, stimulus


def equal(actual, expected, where):
    if compact(actual) != compact(expected):
        raise ValueError(f"{where} expected {str(expected)[:240]}, observed {str(actual)[:240]}")


def single(rows, where):
    equal(len(rows), 1, where)
    return rows[0]


def observe_plan(plan):
    """The witnessed opening is synchronisation context. Only it may be excluded."""
    work, photos, sign_offs = [], [], []
    equal(plan["forks"], [], "pending forks")
    for emission in plan["emissions"]:
        equal(emission["workflowId"], WORKFLOW, "emission identity")
        if emission["signOff"]:
            sign_offs.append(emission["workflowId"])
        for encoded in emission["photos"]:
            photos.append(sha256(base64.b64decode(encoded, validate=True)).hexdigest())
        for encoded in emission["workSyncs"]:
            packet = json.loads(encoded)
            for row in packet["datums"]:
                if row["id"] == OPENING:
                    equal((row["delta"], row["witness"]), [0,"worker-a@example.invalid"], "opening witness")
                    continue
                if "witness" in row:
                    raise ValueError("An unacknowledged contribution acquired a witness")
                work.append(dict(workflowId=emission["workflowId"], datumId=row["id"], author=row["createdBy"],
                                 note=row["note"], createdAt=row["createdAt"], delta=row["delta"],
                                 placementIds=[r["node"] for r in packet["holdings"] if r["datum"] == row["id"]],
                                 photoDigests=row["photos"]))
    return dict(work=work, photoDigests=photos, signOffs=sign_offs)


def bind(report):
    value = single(report["editor"]["presentation"]["data"], "saved editor contribution")["value"]
    if not isinstance(value["id"], str) or not value["id"] or value["id"] == OPENING:
        raise ValueError("Invalid datum identity")
    return value["id"]


def validate(report, stage, datum, command, rollback=False):
    equal(report["opened"], True, "opened")
    if not single(report["cipher"], "cipher")["cipher_version"].strip():
        raise ValueError("No SQLCipher")
    equal(report["operationFailed"], rollback, "injected abort")
    equal(report["preCommitSignals"], 0, "early publication")
    for k in ("projectionSignals", "outboundSignals"):
        equal(report[k], int(not rollback and command != "read"), k)
    if stage == "foreign":
        equal([report[k] for k in ["workflowIds","after","inside","photoKeys","photoBytes"]], [[]]*5, "account isolation")
        equal(report["cached"], {}, "foreign publication")
        equal(observe_plan(report["plan"]), TRACES["plans"]["private"], "foreign plan")
        return
    equal(report["workflowIds"], [WORKFLOW], "workflow")
    equal(json.loads(report["cached"]["delivery"]), json.loads(stimulus("read")["delivery"]), "configuration delivery")
    projected = report["surface"]["projection"]
    has_item = stage != "empty"
    equal(projected["totalWorkItems"], int(has_item), "surface count")
    rows = report["after"]
    equal(len(rows), int(has_item) + 1, "committed rows")
    opening = single([r for r in rows if r["datum_id"] == OPENING], "opening")
    equal([opening[k] for k in ["workflow_id","configuration_id","delta","created_at","witness"]],
          [WORKFLOW,PIN,0,FIXTURE["opening"]["createdAt"],"worker-a@example.invalid"], "pinned opening")
    if rollback:
        written = single([r for r in report["inside"] if r["datum_id"] != OPENING], "write reached")
        equal([written["note"],written["object_key"],written["delta"]],
              [FINDING["note"],FIXTURE["photo"]["sha256"],1 if command == "complete" else None], "pre-abort write")
    else:
        equal(report["inside"], rows, "commit")
    equal(report["photoKeys"], [FIXTURE["photo"]["sha256"]] if has_item else [], "photo references")
    equal(report["photoBytes"], [FIXTURE["photo"]["bytesBase64"]] if has_item else [], "retained bytes")
    expected = TRACES["projections"][stage]["findings"]
    if has_item:
        item = single(projected["workItems"], "work item")
        status = expected[0]
        equal([item["id"], item["metadata"]["grid"]["gridNumber"], item["titleLabels"], item["status"]["label"]["text"]],
              [NODE, FINDING["grid"], FINDING["classification"], status["status"]], "work surface")
        editor = report["editor"]["presentation"]
        source = single(editor["data"], "editor rows")
        equal(editor["fieldPlan"]["quantity"]["visible"], False, "quantity")
        equal([not source["readOnly"], "saved" in source], [status["draftEditable"]]*2, "editability")
        value = dict(id=datum, createdBy=status["author"], createdAt=FINDING["createdAt"],
                     note=FINDING["note"], photos=[list(PHOTO)])
        if status["delta"] is not None:
            value["delta"] = status["delta"]
        equal(source["value"], value, "editor content and promotion identity")
        row = single([r for r in rows if r["datum_id"] != OPENING], "finding")
        equal([row[k] for k in ["workflow_id","configuration_id","node","datum_id","created_by","created_at",
                               "note","delta","witness","severity","object_key"]],
              [WORKFLOW,PIN,NODE,datum,status["author"],FINDING["createdAt"],FINDING["note"],status["delta"],
               None,FINDING["severity"].lower(),FIXTURE["photo"]["sha256"]], "relational content")
    else:
        equal(projected["workItems"], [], "empty surface")
    plan = TRACES["plans"]["pending" if stage == "pending" else "private"]
    substitutions = {"$workflow":WORKFLOW,"$datum":datum}
    equal(observe_plan(report["plan"]), resolve(plan, substitutions), "logical outbound work")


def resolve(value, bindings):
    if isinstance(value, list):
        return [resolve(x, bindings) for x in value]
    if isinstance(value, dict):
        return {k:resolve(v, bindings) for k,v in value.items()}
    return bindings.get(value, value)


def negative_controls(saved, pending, datum):
    changes = [
        (pending, "pending", lambda r: r["plan"].update(emissions=[])),
        (saved, "saved", lambda r: r.update(plan=pending["plan"])),
        (pending, "pending", lambda r: r["editor"]["presentation"]["data"][0]["value"].update(delta=0)),
        (saved, "saved", lambda r: r["editor"]["presentation"]["data"][0]["value"].update(id="replacement")),
        (pending, "pending", lambda r: r.update(photoBytes=["AA=="])),
        (pending, "pending", lambda r: r.update(preCommitSignals=1)),
    ]
    for base, phase, change in changes:
        mutant = deepcopy(base)
        change(mutant)
        try:
            validate(mutant, phase, datum, "save" if phase == "saved" else "complete")
        except ValueError:
            continue
        raise ValueError("Undetected invalid observation")
    return len(changes)


class Apple:
    def __init__(self, directory):
        self.home = directory
        self.probe = Path(os.environ["PROJECT_LOCAL_HOME"]) / "reference/probe"

    def __call__(self, name, data, key):
        folder = self.home / name
        folder.mkdir(exist_ok=True)
        path = folder / "input.json"
        path.write_text(compact(data))
        output = subprocess.check_output([self.probe, folder, key, path], text=True, timeout=30)
        return json.loads(output)


class Android:
    def __init__(self, serial):
        self.id = uuid.uuid4().hex
        self.adb = [os.getenv("ADB", "adb"), "-s", serial, "shell"]
        self.package = "com.visaris.inspect.probe"

    def __call__(self, name, data, key):
        payload = base64.b64encode(compact(data).encode()).decode()
        subprocess.run([*self.adb, "am", "force-stop", self.package], check=True)
        result = subprocess.check_output([*self.adb, "am", "instrument", "-w", "-e", "sample", payload,
                                          "-e", "key", key, "-e", "scope", self.id + "-" + name,
                                          self.package + "/com.visaris.inspect.Probe"], text=True, timeout=60)
        match = re.search(r"^INSTRUMENTATION_RESULT: observation=([A-Za-z0-9+/=]+)$", result, re.M)
        if not match or "INSTRUMENTATION_CODE: -1" not in result:
            raise ValueError("Android probe failed " + result[-600:])
        return json.loads(base64.b64decode(match[1], validate=True))


def run(host):
    records, metrics = {}, []
    def step(name, action, stage, *, rollback=False, key="original", **scope):
        nonlocal datum
        data = stimulus(action, rollback=rollback, **scope)
        start = time.monotonic()
        result = host(name, data, key)
        metrics.append(dict(action=action, trace=name, elapsedMS=round((time.monotonic()-start)*1000,2),
                            **result.pop("metrics", {})))
        if key != "original":
            equal(result, {"opened":False}, "denied key")
        else:
            if action == "save" and not rollback:
                datum = bind(result)
            validate(result, stage, datum, action, rollback)
        # Compare semantic data including the full projection. A scheduler clock and
        # engine-specific SQLCipher version are independently checked host details.
        outcome = deepcopy(result)
        outcome.pop("cipher", None)
        if "plan" in outcome:
            outcome["plan"] = observe_plan(outcome["plan"])
        records.setdefault(name, []).append(dict(action=action, scope=scope, key=key, rollback=rollback, result=outcome))
        return result
    datum = None
    for name in ["runtime-open","private-then-pending","rollback-save","rollback-complete","recover-original-key","scope-switch"]:
        datum = None
        step(name, "seed", "empty")
        if name == "runtime-open":
            continue
        if name == "rollback-save":
            step(name, "save", "empty", rollback=True)
            step(name, "read", "empty")
        saved = step(name, "save", "saved")
        if name == "recover-original-key":
            for key in ["wrong", "unavailable"]:
                step(name, "read", "saved", key=key)
        if name == "scope-switch":
            step(name, "read", "foreign", subject="worker-b")
        step(name, "read", "saved")
        if name == "rollback-complete":
            step(name, "complete", "saved", rollback=True)
            step(name, "read", "saved")
        if name in ("private-then-pending","scope-switch"):
            pending = step(name, "complete", "pending")
            if name == "scope-switch":
                step(name, "read", "foreign", tenant="project-green")
            else:
                controls = negative_controls(saved, pending, datum)
            step(name, "read", "pending")
    return dict(observations=records, metrics=metrics, controls=controls)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--android", metavar="SERIAL")
    parser.add_argument("--receipt", required=True, type=Path)
    args = parser.parse_args()
    with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as home:
        report = {"apple":run(Apple(Path(home)))}
        bundle = Path(os.environ["PROJECT_LOCAL_HOME"]) / "reference/local-data-javascriptcore.iife.js"
        report["bundleSha256"] = sha256(bundle.read_bytes()).hexdigest()
        if args.android:
            report["android"] = run(Android(args.android))
            equal(report["android"]["observations"], report["apple"]["observations"], "cross-host agreement")
        with args.receipt.open("x") as file:
            json.dump(report, file, indent=2, sort_keys=True)
        print("Verified", len(report["apple"]["metrics"]), "processes per host and",report["apple"]["controls"],"negative controls")
