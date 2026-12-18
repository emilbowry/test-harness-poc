"""Generate a SwiftPM observer and individually selectable Swift Testing cases."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
from tempfile import TemporaryDirectory
from textwrap import indent

from . import verifier
from .model import decode, require

TEMPLATES = Path(__file__).with_name("swift")
TESTS = Path("Tests/OperationTests")


def _native(schema):
    if isinstance(schema, str) and schema in ("int", "bool", "string"):
        return {"int": "Int", "bool": "Bool", "string": "String"}[schema]
    if isinstance(schema, dict) and set(schema) == {"array"}:
        return f'[{_native(schema["array"])}]'
    raise ValueError(f"Unsupported Swift value type {schema!r}")


def _literal(value):
    if not isinstance(value, str) or not value or not value.isprintable():
        raise ValueError(f"Invalid Swift wire name {value!r}")
    return '"' + value.replace('\\', '\\\\').replace('"', '\\"') + '"'


def _projection(signature, binding):
    domain = signature["domain"]
    if "arguments" in binding:
        names = binding["arguments"]
        if (not isinstance(domain, dict) or set(domain) - {"record", "optional"}
                or not isinstance(domain.get("record"), dict) or domain.get("optional", []) != []
                or not isinstance(names, list) or not all(isinstance(n, str) for n in names)
                or len(names) != len(domain["record"]) or set(names) != set(domain["record"])):
            raise ValueError("Swift arguments must cover each required record field exactly once")
        keys = [_literal(n) for n in names]
        types = [_native(domain["record"][n]) for n in names]
    else:
        keys, types = ['"input"'], [_native(domain)]
    result = _native(signature["codomain"])
    symbol = f'`{binding["module"]}`.`{binding["export"]}`'
    return keys, types, f'let call: ({", ".join(types)}) throws -> {result} = {symbol}'


def _operation(name, signature, binding):
    lines = [f"        case {_literal(name)}:"]
    keys, types, call = _projection(signature, binding)
    container = "fields"
    if "arguments" in binding:
        lines.extend(['            let args = try fields.nestedContainer(keyedBy: Key.self, forKey: "input")',
                      f'            try args.require([{", ".join(keys)}])'])
        container = "args"
    values = [f"v{i}" for i in range(len(keys))]
    for key, t, var in zip(keys, types, values):
        lines.append(f"            let {var} = try {container}.checked({t}.self, {key})")
    lines.append("            " + call)
    lines.append(f'            invoke = {{ try call({", ".join(values)}) }}')
    return "\n".join(lines)


def _sources(operations, bindings):
    if not operations or not isinstance(bindings, dict) or operations.keys() != bindings.keys():
        raise ValueError("Swift bindings must match the complete operation registry")
    packages, modules, cases = set(), {}, []
    for name in sorted(operations):
        binding = bindings[name]
        if (not isinstance(binding, dict) or set(binding) - {"module", "package", "export", "arguments"}
                or not all(isinstance(binding.get(key), str) for key in ("module", "package", "export"))
                or not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9._-]*", binding["package"])
                or not all(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", binding[k]) for k in ("module", "export"))):
            raise ValueError(f"Invalid Swift binding for {name}")
        module, package = binding["module"], binding["package"]
        if modules.setdefault(module, package) != package:
            raise ValueError(f"Multiple Swift packages own module {module}")
        packages.add(package)
        cases.append(indent(_operation(name, operations[name], binding), "    "))

    imports = "\n".join(f"import {m}" for m in sorted(modules))
    template = (TEMPLATES / "main.swift.in").read_text()
    source = template.replace("/* modules */", imports).replace("/* operations */", "\n".join(cases))
    dependencies = [f'.package(path: "../packages/{p}")' for p in sorted(packages)]
    products = [f'.product(name: "{m}", package: "{p}")' for m, p in sorted(modules.items())]
    manifest = f"""// swift-tools-version: 6.2
import PackageDescription
let package = Package(
    name: "Observer",
    platforms: [.macOS(.v26)],
    dependencies: [{", ".join(dependencies)}],
    targets: [
        .executableTarget(name: "Observer", dependencies: [{", ".join(products)}]),
        .testTarget(name: "OperationTests", dependencies: [{", ".join(products)}])
    ]
)
"""
    return manifest, source


def materialize(operations, bindings, dest: Path) -> Path:
    """Freeze the package and public call signatures without reading a target."""
    manifest, source = _sources(operations, bindings)
    main = dest / "Sources/Observer/main.swift"
    main.parent.mkdir(parents=True, exist_ok=True)
    (dest / TESTS).mkdir(parents=True, exist_ok=True)
    (dest / "bindings.json").write_text(json.dumps(bindings, sort_keys=True, indent=2) + "\n")
    (dest / "Package.swift").write_text(manifest)
    main.write_text(source)
    shutil.copyfile(TEMPLATES / "Observation.swift.in", dest / TESTS / "Observation.swift")
    return main


def _value(value):
    if isinstance(value, list):
        return "[" + ", ".join(map(_value, value)) + "]"
    if isinstance(value, str):
        # Swift interpolation and control characters must remain data.
        return '"' + "".join(
            "\\" + c if c in '"\\' else c if c.isprintable() else f"\\u{{{ord(c):x}}}"
            for c in value) + '"'
    return json.dumps(value, allow_nan=False)


def tests(plan, dest: Path, suite: str) -> list[dict]:
    """One independent Swift Testing function per finite or proven-exact case."""
    require(suite and plan and all(verifier.oracle(op) != "predicate" for op in plan),
            "Open predicate cases require the extracted driver")
    operations = {op["name"]: op for op in plan}
    bindings = decode((dest / "bindings.json").read_bytes())
    # Reject a changed binding before embedding a different call in the tests.
    manifest, source = _sources(operations, bindings)
    require((dest / "Package.swift").read_text() == manifest
            and (dest / "Sources/Observer/main.swift").read_text() == source,
            "Swift tests and materialized observer must use the same bindings")
    requests, outcomes = verifier.requests(plan), verifier.outcomes(plan)
    require(requests and len(requests) == len(outcomes) and len(operations) == len(plan),
            "Empty or duplicate Swift test cases")
    file = TESTS / "Cases.swift"
    modules = sorted({b["module"] for b in bindings.values()})
    lines = ["import Testing", *(f"import {m}" for m in modules), "", "@Suite",
             "struct GeneratedCases {"]
    catalog = []
    laws = verifier.case_rules(plan)
    for index, request in enumerate(requests):
        name, case, value = request["operation"], request["id"], request["input"]
        binding, op = bindings[name], operations[name]
        required, allowed = laws[case], outcomes[case]
        require(required and all(isinstance(k, str) and k for k in required) and allowed,
                f"Missing laws or outcomes for {case}")
        require(verifier.matches(op["domain"], value) and
                all(verifier.matches(op["codomain"], a) for a in allowed), f"Bad Swift value for {case}")
        _, _, call = _projection(op, binding)
        args = [value[k] for k in binding["arguments"]] if "arguments" in binding else [value]
        test_id = f"{suite}/{case}"
        title = _literal(test_id + " EARS " + ", ".join(required))
        slug = re.sub("[^a-zA-Z0-9_]", "_", test_id)[:80]
        suffix = hashlib.sha256(test_id.encode()).hexdigest()[:12]
        lines += [f"    @Test({title})", f"    func test_{slug}_{suffix}() throws {{",
                  f"        {call}",
                  f"        let result = try observe({_literal(case)}, index: {index}, count: {len(requests)},",
                  f"                                 permitted: {_value(allowed)}) {{",
                  f'            try call({", ".join(map(_value, args))})',
                  "        }", '        #expect(result.accepted, "Observed \\(result.actual)")', "    }", ""]
        catalog.append({"id": test_id, "case": case, "suite": suite, "law": name,
                        "requirements": required, "file": str(file)})
    (dest / file).write_text("\n".join([*lines, "}", ""]))
    return catalog


def _environment(home):
    xcode = os.getenv("MOBILE_SPEC_XCODE") or os.getenv("CONFORMANCE_XCODE") or next(
        (str(p / "Contents/Developer") for p in [
            Path("/Applications/Xcode.app"), Path.home() / "Applications/Xcode-beta.app"
        ] if p.is_dir()), None)
    if not xcode or not Path("/usr/bin/xcrun").is_file():
        raise ValueError("The Swift target needs Xcode. Set CONFORMANCE_XCODE to Contents/Developer.")
    (home / "home").mkdir(exist_ok=True, parents=True)
    return dict(PATH="/usr/bin:/bin:/usr/sbin:/sbin", HOME=str(home / "home"), CFFIXED_USER_HOME=str(home / "home"),
                PROJECT_LOCAL_HOME=str(home), DEVELOPER_DIR=xcode,
                CLANG_MODULE_CACHE_PATH=str(home / "clang"),
                SWIFTPM_MODULECACHE_OVERRIDE=str(home / "modules"))


def _swift(work, action, capture=None, *, timeout=900, filter_pattern=None, extra_args=()):
    home = (Path(os.environ["PROJECT_LOCAL_HOME"]) / "swift").resolve()
    env = _environment(home)
    cache = (Path(os.environ["PROJECT_LOCAL_HOME"]).resolve() / "spm"
             if (work / "swift-client/Package.resolved").exists() else home / "cache")
    client = work / "swift-client"
    cmd = ["/usr/bin/xcrun", "swift", action, "--package-path", client,
           "--scratch-path", work / "swift-build", "--force-resolved-versions", "--jobs", "4",
           "--cache-path", cache, "--config-path", home / "config",
           "--security-path", home / "security", *extra_args]
    if capture is not None:
        cmd.append("--disable-xctest")
        if filter_pattern is not None:
            cmd.extend(["--filter", filter_pattern])
        env["NATIVE_OBSERVATIONS"] = str(capture)
    # A mutant can suspend a child test indefinitely. Reap the test process
    # group before the next trial reuses this private SwiftPM directory.
    with subprocess.Popen(cmd, env=env, cwd=client, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, text=True, start_new_session=True) as process:
        try:
            output, _ = process.communicate(timeout=timeout)
        except BaseException:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            process.wait()
            raise
        return subprocess.CompletedProcess(cmd, process.returncode, output)


def execute_tests(work: Path, *, timeout=900) -> tuple[list[dict], int]:
    """Execute only the staged package. An incomplete batch cannot earn a verdict."""
    with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
        capture = Path(temp).resolve()
        result = _swift(work.resolve(), "test", capture, timeout=timeout)
        paths = list(capture.iterdir())
        diagnostics = [s for s in result.stdout.splitlines() if "error:" in s or "✘" in s]
        failure = f"Swift test run incomplete ({result.returncode})\n" + "\n".join(diagnostics[:8]) + result.stdout[-1500:]
        require(paths and result.returncode in (0, 1), failure)
        rows, failures = [], 0
        for i in range(len(paths)):
            path = capture / f"{i}.json"
            require(path.is_file() and not path.is_symlink(), failure)
            row = decode(path.read_bytes())
            require(isinstance(row, dict) and row.keys() == {"id", "actual", "accepted", "count"}
                    and type(row["count"]) is int and row["count"] == len(paths) and type(row["accepted"]) is bool
                    and isinstance(row["id"], str) and row["id"] and verifier.wire(row["actual"]), failure)
            failures += not row["accepted"]
            rows.append({"id": row["id"], "actual": row["actual"]})
        require(len({row["id"] for row in rows}) == len(rows) and
                result.returncode == int(failures > 0), failure)
        return rows, result.returncode


def generate(operations: dict[str, dict], bindings: dict[str, dict], work: Path) -> Path:
    work = work.resolve()
    materialize(operations, bindings, work / "swift-client")
    for binding in bindings.values():
        package = binding["package"]
        require((work / "packages" / package / "Package.swift").is_file(), f"Missing Swift package {package}")
    process = _swift(work, "build")
    if process.returncode:
        raise ValueError(f"Swift consumer compilation failed\n{process.stdout[-4000:]}")
    return work / "swift-build/debug/Observer"


def _symbol(value):
    require(isinstance(value, str) and re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", value),
            f"Invalid Swift identifier {value!r}")
    return value


def _construct(value, name, target):
    """Preserve record fields, nil, enum tags and numeric zero through the call site."""
    if value is None:
        return "nil"
    if isinstance(value, list):
        return "[" + ", ".join(_construct(x, name, target) for x in value) + "]"
    if name == ".case":
        return "." + _symbol(value)
    if name == "[String: String]":
        require(isinstance(value, dict) and all(isinstance(x, str) for x in value.values()),
                "Expected a string map")
        return "[" + (", ".join(f"{_value(k)}: {_value(v)}" for k, v in sorted(value.items())) or ":") + "]"
    if isinstance(value, dict):
        fields = target["records"][_symbol(name)]
        require(len(fields) == len(value) and set(fields) == value.keys(), f"Unbound fields in {name}")
        def argument(key):
            bound = target.get("fields", {}).get(name + "." + key)
            return f"{_symbol(key)}: {_construct(value[key], bound, target)}"
        return name + "(" + ", ".join(map(argument, fields)) + ")"
    return _value(value)


def adapted_tests(plan, suite, shared, dest, name, target):
    """Construct Swift inputs and expected values at generation time, never via a table index."""
    from . import packages
    bindings = target["bindings"]
    product = _symbol(target["product"])
    root, = target["packages"]
    require(re.fullmatch(r"[A-Za-z0-9_/-]+", root), "Invalid Swift package root")
    dependencies = [f'.package(path: "../source/{root}")']
    products = [f'.product(name: "{product}", package: "{Path(root).name}")']
    flags = "[]"
    if target.get("legacy"):
        dependencies.append('.package(path: "../source/swift-composable-architecture")')
        products.append('.product(name: "ComposableArchitecture", package: "swift-composable-architecture")')
        flags = '[.define("LEGACY")]'
    manifest = f"""// swift-tools-version: 6.2
import PackageDescription
let package = Package(
    name: "Checkpoint", platforms: [.macOS(.v26)],
    dependencies: [{", ".join(dependencies)}],
    targets: [.testTarget(name: "OperationTests", dependencies: [{", ".join(products)}],
                          swiftSettings: {flags})]
)
"""
    dest.mkdir(parents=True)
    (dest / "Package.swift.in").write_text(manifest)
    (dest / "bindings.json").write_text(json.dumps(bindings, sort_keys=True, indent=2) + "\n")
    tree = shared / TESTS
    tree.mkdir(exist_ok=True, parents=True)

    def emit(path, source):
        require(not path.exists() or path.read_text() == source, "Cannot coalesce unequal Swift projections")
        path.write_text(source)
    emit(tree / "Bindings.swift", packages._under(suite, target["adapter"]).read_text())
    emit(tree / "Observation.swift", (TEMPLATES / "Observation.swift.in").read_text())

    total = sum(len(op["cases"]) for op in plan)
    catalog = []
    for op in plan:
        require(verifier.oracle(op) != "predicate", "A native test needs a closed oracle")
        key = _symbol(op["name"])
        binding = bindings[key]
        symbol = _symbol(binding["export"])
        wait = "await " if binding.get("async") else ""
        for offset in range(0, len(op["cases"]), 64):
            path = tree / f"{key}_{offset:04}.swift"
            lines = ["// Generated by the external specification.", "import Testing", ""]
            for row in op["cases"][offset:offset + 64]:
                case = key + "/" + row["id"]
                title = f"{name}/{case}"
                rules = row.get("active", op["laws"])
                actual = _construct(row["input"], binding["input"], target)
                permitted = ", ".join(_construct(p["value"], binding["output"], target) for p in row["allowed"])
                slug = re.sub("[^a-zA-Z0-9_]", "_", case)
                lines.extend([f'@Test({_literal(title + " EARS " + ", ".join(rules))})',
                              f'func test_{slug}() async throws {{',
                              f'    let input = {actual}',
                              f'    let result = try await observeAsync({_literal(case)}, index: {len(catalog)}, count: {total},',
                              f'        permitted: [{permitted}]) {{ try {wait}{symbol}(input) }}',
                              '    #expect(result.accepted)', '}', ''])
                catalog.append(dict(id=title, case=case, requirements=rules, law=key, suite=name,
                                    file="../" + str(path.relative_to(shared))))
            emit(path, "\n".join(lines))
    return catalog


def stage(target, generated, work):
    client = work / "swift-client"
    client.mkdir()
    require(decode((generated / "bindings.json").read_bytes()) == target["bindings"], "Stale Swift adapter")
    shutil.copyfile(generated / "Package.swift.in", client / "Package.swift")
    shutil.copytree(generated.parent / "Tests", client / "Tests")
    if target.get("legacy"):
        shutil.copyfile(work / "source" / target["packages"][0] / "Package.resolved", client / "Package.resolved")
    return client


def mutations(path, work):
    home = (Path(os.environ["PROJECT_LOCAL_HOME"]) / "swift").resolve()
    env = _environment(home)
    compiler = Path(subprocess.check_output(["/usr/bin/xcrun", "-f", "swiftc"], env=env, text=True).strip())
    host = compiler.parents[1] / "lib/swift/host"
    tool = work / "swift-discovery"
    if not tool.exists():
        subprocess.run(["/usr/bin/xcrun", "swiftc", "-I", host, "-L", host, "-Xlinker", "-rpath", "-Xlinker", host,
                        Path(__file__).with_name("SwiftMutations.swift"), "-o", tool], env=env, check=True)
    sites = decode(subprocess.check_output([tool, path], env=env, timeout=60))
    raw = path.read_bytes()
    edits = []
    for site in sites:
        prefix = raw[:site["offset"]].decode()
        old, new = site["before"], site["after"]
        source = prefix + new + raw[site["offset"] + len(old.encode()):].decode()
        edits.append({"line": prefix.count("\n")+1, "column": len(prefix.rsplit("\n", 1)[-1])+1,
                      "operator": site["kind"], "source": source, "before": old, "after": new})
    return edits


def controls(directory, target, subset, baseline, work):
    """Run one reviewed, syntax-discovered production mutation per worker operation."""
    from .campaign import checked_edit
    from .packages import _under
    from .model import digest
    require(target["backend"] == "swift" and target.get("mutations"), "Missing Swift control sites")
    trials = []
    for site in target["mutations"]:
        path = _under(directory / "source", site["file"])
        source = path.read_text()
        edits = [e for e in mutations(path, work)
                 if e["line"] == site["controlLine"] and e["before"] == site["controlToken"]]
        require(len(edits) == 1, f"Missing or ambiguous Swift control in {site['file']}")
        edit, = edits
        checked_edit(source, edit)
        result = mutation_trial(directory, path, edit["source"], subset, baseline)
        require(path.read_text() == source, "Failed to restore staged source")
        trials.append({**site, "sourceDigest": digest(source), **result,
                       **{k: v for k, v in edit.items() if k != "source"}})
    require(sorted(s["export"] for s in trials) == sorted(b["export"] for b in target["bindings"].values()),
            "Expected one control per Swift operation")
    return trials


def _collect_partial_observations(capture):
    rows = {}
    for path in sorted(capture.iterdir()):
        if not path.is_file() or path.is_symlink() or path.suffix != ".json":
            continue
        try:
            row = decode(path.read_bytes())
        except Exception:
            continue
        if isinstance(row, dict) and isinstance(row.get("id"), str) and row["id"]:
            rows[row["id"]] = row
    return rows


def _swift_test_slug(case_id):
    return "test_" + re.sub("[^a-zA-Z0-9_]", "_", case_id)


def _run_filtered_case(directory, case_id, *, timeout=90):
    with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
        capture = Path(temp).resolve()
        res = _swift(directory.resolve(), "test", capture, timeout=timeout,
                     filter_pattern=f"{_swift_test_slug(case_id)}$")
        rows = _collect_partial_observations(capture)
        return res, rows


def mutation_trial(directory, path, replacement, subset, baseline):
    """Reuse the incremental build only in a disposable, archived source snapshot."""
    from . import packages
    original = path.read_bytes()
    prior_failures = set(baseline["failureIds"])
    try:
        path.write_bytes(replacement.encode())
        # Compile tests explicitly first so Swift compiler errors are classified invalid,
        # never conflated with runtime crashes/traps during execution.
        build = _swift(directory.resolve(), "build", timeout=180, extra_args=("--build-tests",))
        if build.returncode != 0:
            raise packages.CompilationError(f"Swift compilation failed\n{build.stdout[-2000:]}")
        with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
            capture = Path(temp).resolve()
            proc = _swift(directory.resolve(), "test", capture, timeout=90)
            partial = _collect_partial_observations(capture)
            expected_ids = [r["id"] for r in verifier.requests(subset)]
            complete = (len(partial) == len(expected_ids) and set(partial) == set(expected_ids)
                        and proc.returncode in (0, 1))
            if complete:
                rows = [{"id": cid, "actual": partial[cid]["actual"]} for cid in expected_ids]
                result = verifier.verify(subset, rows)
                previous = baseline["observations"]
                unexpected = [key for key in result["failureIds"] if key not in prior_failures]
                # Fixing an existing discrepancy is not a detection. A changed legacy discrepancy
                # alone also cannot earn credit against the independent requirements.
                changed = [k for k in result["observations"] if result["observations"][k] != previous[k]]
                if unexpected:
                    key = unexpected[0]
                    return {"status": "detected", "observedDigest": result["sha256"],
                            "counterexample": {"id": key, "clean": previous[key], "actual": result["observations"][key]}}
                return {"status": "survived", "changed": len(changed), "observedDigest": result["sha256"]}
            # Compiled cleanly, then crashed or trapped during test execution (e.g. Fatal error / SIGTRAP).
            # Check if build error occurred inside test target compilation first.
            if "error:" in proc.stdout and "Swift Testing" not in proc.stdout and "Test run started" not in proc.stdout:
                raise packages.CompilationError(f"Swift test build failed\n{proc.stdout[-2000:]}")
            # Isolate one crashing/failing non-pinned case by checking operation groups first,
            # then confirming the clean baseline passes that exact single test.
            missing = [cid for cid in expected_ids if cid not in partial and cid not in prior_failures]
            failed_partial = [cid for cid, r in partial.items()
                              if not r.get("accepted") and cid not in prior_failures]
            if failed_partial:
                key = failed_partial[0]
                return {"status": "detected",
                        "counterexample": {"id": key, "clean": baseline["observations"][key],
                                           "actual": partial[key]["actual"], "partialBatch": True}}
            crashing_ops = []
            for op in subset:
                op_cases = [op["name"] + "/" + row["id"] for row in op["cases"]
                            if (op["name"] + "/" + row["id"]) not in prior_failures]
                if not op_cases:
                    continue
                with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as op_tmp:
                    op_cap = Path(op_tmp).resolve()
                    op_res = _swift(directory.resolve(), "test", op_cap, timeout=60,
                                    filter_pattern=f"test_{op['name']}_")
                    op_rows = _collect_partial_observations(op_cap)
                if len(op_rows) < len(op["cases"]) or op_res.returncode not in (0, 1):
                    crashing_ops.append((op, [cid for cid in op_cases if cid not in op_rows] or op_cases))
            ordered_candidates = [cid for _, cids in crashing_ops for cid in cids] or (
                missing or [cid for cid in expected_ids if cid not in prior_failures]
            )
            for cid in ordered_candidates[:12]:
                m_res, m_rows = _run_filtered_case(directory, cid, timeout=45)
                mut_crashed = (cid not in m_rows) or (m_res.returncode not in (0, 1)) or (not m_rows[cid].get("accepted"))
                if not mut_crashed:
                    continue
                # Verify clean baseline passes this exact isolated test!
                path.write_bytes(original)
                c_res, c_rows = _run_filtered_case(directory, cid, timeout=45)
                if c_res.returncode == 0 and cid in c_rows and c_rows[cid].get("accepted"):
                    diag = [s for s in m_res.stdout.splitlines() if "Fatal error" in s or "error:" in s or "✘" in s]
                    detail = "\n".join(diag[:6]) or m_res.stdout[-1200:]
                    return {"status": "detected",
                            "counterexample": {"id": cid, "isolatedReplay": True, "crash": True,
                                               "returncode": m_res.returncode, "error": detail[:1500],
                                               "clean": c_rows[cid]["actual"]}}
                path.write_bytes(replacement.encode())
            diagnostics = [s for s in proc.stdout.splitlines() if "error:" in s or "✘" in s]
            raise ValueError(f"Swift test run incomplete ({proc.returncode})\n"
                             + "\n".join(diagnostics[:8]) + proc.stdout[-1500:])
    finally:
        path.write_bytes(original)
