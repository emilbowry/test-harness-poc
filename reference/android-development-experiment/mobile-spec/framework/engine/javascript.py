"""Emit reviewable JavaScript calls independently of a staged implementation."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

from . import verifier
from .model import decode

_RUNNER = Path(__file__).with_name("js") / "runner.mjs"
_CASES = _RUNNER.with_name("cases.mjs")
_HOSTS = {
    "javascriptcore": ["/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"],
    "quickjs-ng": ["qjs", "--std"],
}
_PACKAGE = re.compile(r"(?:@[A-Za-z0-9_][\w.-]*/)?[A-Za-z0-9_][\w.-]*(?:/[A-Za-z0-9_][\w.-]*)*")
_OPTIONS = {"module", "file", "global", "export", "arguments", "observe", "outcome", "addFields"}


def _require(condition, reason):
    if not condition:
        raise ValueError(reason)


def _keys(value):
    return isinstance(value, list) and all(isinstance(k, str) and k for k in value)


def _record(schema):
    _require(isinstance(schema, dict) and schema.keys() <= {"record", "optional"}
             and isinstance(schema.get("record"), dict), "Expected a record domain")
    fields, optional = schema["record"], schema.get("optional", [])
    _require(_keys(list(fields)) and "$" not in fields and _keys(optional)
             and len(set(optional)) == len(optional) and set(optional) <= fields.keys(),
             "Invalid record fields in input domain")
    return fields, optional


def _constant(value):
    if isinstance(value, dict):
        return all(isinstance(k, str) and k != "$" and _constant(v) for k, v in value.items())
    if isinstance(value, list):
        return all(_constant(v) for v in value)
    return value is None or type(value) in (str, bool) or (type(value) is int and abs(value) < 2**53)


def validate_projection(domain, binding):
    """A positional call consumes every field. Fixed adapter data can only extend a record."""
    if "arguments" not in binding and "addFields" not in binding:
        return
    fields, optional = _record(domain)
    if "arguments" in binding:
        keys = binding["arguments"]
        _require(not optional and _keys(keys) and sorted(keys) == sorted(fields),
                 "Arguments must name every required field exactly once")
    if "addFields" in binding:
        additions = binding["addFields"]
        _require(isinstance(additions, dict) and additions, "Expected native field additions")
        for name, extra in additions.items():
            _require(name in fields and name not in optional, "Expected a required input record")
            nested, _ = _record(fields[name])
            _require(isinstance(extra, dict) and extra and _constant(extra)
                     and nested.keys().isdisjoint(extra), "Expected disjoint constant native fields")


def _validate(binding):
    _require(isinstance(binding, dict) and binding.keys() <= _OPTIONS
             and ("module" in binding) != ("file" in binding), "Expected a module or a file binding")
    if "module" in binding:
        module = binding["module"]
        _require(isinstance(module, str) and _PACKAGE.fullmatch(module) and "global" not in binding,
                 "Expected a bare JavaScript module name")
    else:
        filename = binding["file"]
        _require(isinstance(filename, str) and filename and "\x00" not in filename,
                 "Expected a JavaScript file")
        path = Path(filename)
        _require(not path.is_absolute() and ".." not in path.parts,
                 f"Unsafe JavaScript file {filename!r}")
        if "global" in binding:
            _require(isinstance(binding["global"], str) and binding["global"], "Invalid IIFE global")
        else:
            _require(path.suffix in {".js", ".mjs", ".cjs"}, "Expected a built JavaScript file")
    export = binding.get("export")
    _require(export and (isinstance(export, str) or _keys(export)), "Invalid export path")
    _require(_keys(binding.get("observe", [])), "Invalid observation path")
    _require(isinstance(binding.get("outcome", False), bool), "Invalid outcome mode")


def _check_bindings(operations, bindings):
    _require(isinstance(bindings, dict) and bindings and _keys(list(bindings))
             and set(operations) == bindings.keys(),
             "Expected one JavaScript binding per operation")
    for name, binding in bindings.items():
        _validate(binding)
        signature = operations[name]
        validate_projection(signature.get("domain") if isinstance(signature, dict) else None, binding)


def validate(operations, bindings, work: Path) -> None:
    """Check the staged artefacts before execution, without regenerating tests."""
    _check_bindings(operations, bindings)
    work = work.resolve()
    for binding in bindings.values():
        if "file" in binding:
            path = work / "source" / binding["file"]
            _require(path.resolve() == path and path.is_file(),
                     f"Missing or unsafe staged JavaScript file {binding['file']!r}")
            continue
        module = binding["module"]
        parts = module.split("/")
        count = 2 if module.startswith("@") else 1
        name = "/".join(parts[:count])
        manifest = work / "node_modules" / name / "package.json"
        _require(manifest.is_file(), f"Module {name} is not staged")
        package = json.loads(manifest.read_text())
        _require(package.get("name") == name and (len(parts) == count or "exports" in package),
                 f"Missing public package or export in {name}")


def _identifier(name):
    return re.sub(r"[^a-zA-Z0-9_$]", "_", name)


def _runtime(runtime):
    _require(runtime == "node" or runtime in _HOSTS, f"Unsupported JavaScript runtime {runtime!r}")
    return f"const runtime = {json.dumps(runtime)};"


def _check_runtime(runtime, bindings):
    _runtime(runtime)
    if runtime == "node":
        return
    for binding in bindings.values():
        _require("module" in binding and binding.keys() <= {"module", "export", "arguments", "addFields"}
                 and isinstance(binding["export"], str)
                 and re.fullmatch(r"[a-zA-Z_$][a-zA-Z0-9_$]*", binding["export"]),
                 "Host engines support synchronous named package exports with plain data only")


def _consumer(bindings, runtime):
    lines = [
        "// Generated native calls. Only inputs cross into the target process.",
        'import {field, run} from "./runner.mjs";', "",
    ]
    imports, calls = [], []
    for i, name in enumerate(sorted(bindings)):
        binding = bindings[name]
        export = binding["export"]
        call = "call_" + _identifier(export if isinstance(export, str) else export[-1])
        test = f"test_{i}_{_identifier(name)}"
        args = "input"
        if "arguments" in binding:
            args = ", ".join(f"field(input, {json.dumps(k)})" for k in binding["arguments"])
        if runtime != "node":
            call = f"{call}_{i}"
            imports.append(f'import {{ {export} as {call} }} from {json.dumps(binding["module"])};')
        params = f"input, {call}" if runtime == "node" else "input"
        lines += [
            f"function {test}({params}) {{",
            f"    return {call}({args});",
            "}", "",
        ]
        calls.append(f"    [{json.dumps(name)}, {test}],")
    launch = "await run" if runtime == "node" else "run"
    return "\n".join([*imports, *lines, f"{launch}(new Map([", *calls, "]));", ""])


def materialize(operations, bindings, dest: Path, *, runtime="node") -> Path:
    """Write deterministic, oracle-free calls and their selected runtime."""
    _check_bindings(operations, bindings)
    _check_runtime(runtime, bindings)
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "bindings.json").write_text(json.dumps(bindings, sort_keys=True, indent=2) + "\n")
    adapter = _RUNNER.with_name("node.mjs" if runtime == "node" else "host.mjs")
    (dest / "runner.mjs").write_text(_RUNNER.read_text() + "\n" + adapter.read_text())
    consumer = dest / "consumer.mjs"
    consumer.write_text(_consumer(bindings, runtime))
    return consumer


def stage(operations, bindings, generated: Path, work: Path, *, runtime="node") -> Path:
    """Stage the reviewed tests. Host engines require a single neutral script."""
    validate(operations, bindings, work)
    _check_runtime(runtime, bindings)
    _require(decode((generated / "bindings.json").read_bytes()) == bindings, "Stale JS bindings")
    _require((generated / "cases.test.mjs").read_text().startswith(_runtime(runtime) + "\n"),
             "Stale JavaScript test runtime")
    for name in ("consumer.mjs", "runner.mjs", "bindings.json", "cases.test.mjs"):
        shutil.copyfile(generated / name, work / name)
    if runtime == "node":
        return work / "consumer.mjs"
    _require(shutil.which(os.getenv("JSC", _HOSTS[runtime][0]) if runtime == "javascriptcore" else _HOSTS[runtime][0]), f"Unavailable JavaScript runtime {runtime}")
    result = subprocess.run([
        "esbuild", "consumer.mjs", "--bundle", "--platform=neutral", "--format=iife",
        "--target=es2022", "--main-fields=module,main", "--outfile=observer.js",
    ], cwd=work, env={**os.environ, "NODE_PATH": ""}, capture_output=True, text=True, timeout=60)
    _require(result.returncode == 0, f"Bundling for {runtime} failed\n{result.stderr[:2000]}")
    return work / "observer.js"


def generate(operations, bindings: dict[str, dict], work: Path) -> Path:
    validate(operations, bindings, work)
    return materialize(operations, bindings, work.resolve())


def _json_string(value):
    # Parsing JSON preserves a data property named "__proto__" in native JS.
    data = json.dumps(value, sort_keys=True, allow_nan=False)
    return "'" + data.replace("\\", "\\\\").replace("'", "\\'") + "'"


def tests(plan, dest: Path, suite: str, *, runtime="node") -> list[dict]:
    """Register each obligation as a selectable native test with a stable catalogue ID."""
    _require(isinstance(suite, str) and suite and plan, "Expected a named native test suite")
    _require(all(verifier.oracle(op) != "predicate" for op in plan),
             "Native tests need a closed oracle. Open predicate cases require the extracted driver.")
    requests, outcomes = verifier.requests(plan), verifier.outcomes(plan)
    _require(requests and len(requests) == len(outcomes), "Empty or duplicate JavaScript test cases")
    laws = verifier.case_rules(plan)
    command = {"node": "[process.execPath]", "javascriptcore": "[process.env.JSC || 'jsc']",
               "quickjs-ng": json.dumps(_HOSTS["quickjs-ng"])}[runtime]
    catalog, lines = [], [_runtime(runtime), f"const command = {command};", _CASES.read_text()]
    for request in requests:
        op, case = request["operation"], request["id"]
        test_id, required = f"{suite}/{case}", laws[case]
        _require(required and _keys(required) and outcomes[case], f"Missing laws or outcomes for {case}")
        catalog.append({"id": test_id, "requirements": required, "law": op, "suite": suite, "case": case})
        title = test_id + " EARS " + ", ".join(required)
        lines += [f"test({json.dumps(title)}, check(",
                  f"    {_json_string(request)},",
                  f"    {_json_string(outcomes[case])},", "));", ""]
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "cases.test.mjs").write_text("\n".join(lines))
    return catalog


def execute_tests(dest: Path, *, coverage=False) -> tuple[list[dict], int]:
    """Retain actual values on assertion failures, never on an incomplete run."""
    with TemporaryDirectory(dir=os.environ.get("PROJECT_LOCAL_HOME", dest)) as temporary:
        capture = Path(temporary).resolve() / "observations.json"
        result = subprocess.run(["node", "--test", "--test-reporter=tap", "cases.test.mjs"], cwd=dest,
                                env={**os.environ, "NATIVE_OBSERVATIONS": str(capture),
                                     **({"NODE_V8_COVERAGE": str(dest / "coverage")} if coverage else {}),
                                     "JSC": os.getenv("JSC", _HOSTS["javascriptcore"][0])},
                                capture_output=True, text=True, timeout=60)
        _require(capture.is_file() and result.returncode in (0, 1),
                 f"Native test run incomplete ({result.returncode})\n{(result.stdout + result.stderr)[:1800]}")
        receipt = decode(capture.read_bytes())
    _require(isinstance(receipt, dict) and receipt.keys() == {"observations", "mismatches"},
             "Invalid native test receipt")
    rows, failed = receipt["observations"], receipt["mismatches"]
    _require(isinstance(rows, list) and rows and all(
        isinstance(row, dict) and row.keys() == {"id", "actual"} and isinstance(row["id"], str)
        and row["id"] and verifier.wire(row["actual"]) for row in rows)
        and len({row["id"] for row in rows}) == len(rows), "Malformed native observations")
    # A failing assertion and a broken runner both exit 1. Cross-check the
    # native test count so an additional infrastructure failure cannot hide.
    counts = {k: int(n) for k, n in re.findall(r"^# (tests|pass|fail) (\d+)$", result.stdout, re.M)}
    _require(type(failed) is int and 0 <= failed <= len(rows) and result.returncode == int(failed > 0)
             and counts == {"tests": len(rows), "pass": len(rows) - failed, "fail": failed},
             "Native test status disagrees with assertions")
    return rows, result.returncode
