"""Build, compare or authenticate persistent tests without reading implementation code."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil

import ears
import traces
from engine import javascript, legacy, model, run, verifier
from engine import swift as swift_backend
from engine.model import decode, digest, require

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "generated"


def historical_target(path, target):
    if "expectedFail" in target:
        require((path / target["source"]).resolve() == (ROOT / "../../development/core/testing").resolve()
                and target.get("revision") == target["expectedFail"].get("revision") == legacy.BASELINE,
                "Only frozen testing may declare historical differences")


def registry():
    suites = {}
    paths = [path.parent for folder in ("requirements", "framework/examples")
             for path in sorted((ROOT / folder).rglob("suite.json"))]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for path, config in zip(paths, pool.map(model.configuration, paths), strict=True):
            name = config.get("name", path.name)
            require(re.fullmatch("[a-z][a-z0-9-]*", name) and name not in suites,
                    f"Invalid or repeated suite name {name}")
            for target in config["targets"].values():
                historical_target(path, target)
            suites[name] = (path, config)
    return suites


# Only generated integrity metadata may contain digest pins. Fixtures use
# derived identities, including proposals which are supplied as JSON data.
_TENANT = re.compile(r"(?i)(?<![a-z0-9])(?:inspect|rework|verify|verification|handback|swr|survey|saloon|gangway|"
                     r"buildline|marker light|450|450001|63001|480001|701001|class-701)(?![a-z0-9])")
_FLEET_INTS = {450, 450001, 63001, 480001, 701001}
_DIGEST = re.compile(r"(?i)(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])")
_SWIFT_LEGACY = re.compile(
    r"\bimport\s+ComposableArchitecture\b|@testable\b|"
    r"\b(?:StoreOf|TestStore|LockIsolated|WithDependencies|withDependencies)\b|"
    r"\bStore\s*(?:<|\()"
)


def check_literal(value, path):
    cleaned = value.replace("Visaris Inspect", "").replace("visaris-inspect.com", "")
    require(not _TENANT.search(cleaned), f"Tenant fixture literal {value[:100]!r} in {path}")
    require(not _DIGEST.search(value), f"SHA-256 digest literal in {path}")


def check_data(value, path, keys=()):
    if isinstance(value, dict):
        for key, item in value.items():
            check_literal(key, path)
            check_data(item, path, (*keys, key))
    elif isinstance(value, list):
        for item in value:
            check_data(item, path, (*keys, "*"))
    elif type(value) is int:
        require(value not in _FLEET_INTS, f"Tenant numeric fleet literal {value} in {path}")
    elif isinstance(value, str):
        pin = ((path.name == "suite.json" and keys == ("wording",)) or
               (path.name == "reviews.json" and (keys in {
                   ("projectionDigest",), ("reviews", "*", "sourceDigest"),
                   ("reviews", "*", "bindingDigest")} or keys[:3] == ("reviews", "*", "evidence"))))
        if not (pin and _DIGEST.fullmatch(value)):
            check_literal(value, path)


def _strip_comments_and_collect_strings(code, suffix):
    """Tokenize string literals and comments accurately, including Swift/Lua/Python multiline strings."""
    if suffix == ".swift":
        str_pat = r'#"[\s\S]*?"#|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"'
        cmt_pat = r'/\*[\s\S]*?\*/|//[^\n]*'
    elif suffix == ".lua":
        str_pat = r'\[(?P<ls>=*)\[[\s\S]*?\](?P=ls)\]|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\''
        cmt_pat = r'--\[(?P<lc>=*)\[[\s\S]*?\](?P=lc)\]|--[^\n]*'
    elif suffix == ".py":
        str_pat = r'"""[\s\S]*?"""|\'\'\'[\s\S]*?\'\'\'|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\''
        cmt_pat = r'#[^\n]*'
    elif suffix == ".fst":
        str_pat = r'"(?:\\.|[^"\\])*"'
        cmt_pat = r'\(\*[\s\S]*?\*\)|//[^\n]*'
    else:
        str_pat = r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`'
        cmt_pat = r'/\*[\s\S]*?\*/|//[^\n]*'
    token_pat = re.compile(f"(?P<str>{str_pat})|(?P<cmt>{cmt_pat})")
    literals = []
    # Keep newlines in redacted code so line-based directive checks cannot be spoofed by strings.
    def strip_to_newlines(text):
        return "\n" * text.count("\n")

    def unquote(raw):
        if raw.startswith('#"') and raw.endswith('"#'):
            return raw[2:-2]
        if (raw.startswith('"""') and raw.endswith('"""')) or (raw.startswith("'''") and raw.endswith("'''")):
            return raw[3:-3]
        if suffix == ".lua" and raw.startswith("["):
            m = re.match(r'^\[(=*)\[([\s\S]*)\]\1\]$', raw)
            if m:
                return m.group(2)
        return raw[1:-1]

    no_comments = token_pat.sub(lambda m: m.group("str") if m.group("str") is not None else strip_to_newlines(m.group(0)), code)
    # Fold simple literal string concatenations ("Hand" + "back") before checking literals.
    concat_pat = re.compile(r'("(?:\.|[^"\\])*")\s*\+\s*("(?:\.|[^"\\])*")|\'(?:\.|[^\'\\])*\'\s*\+\s*\'(?:\.|[^\'\\])*\'')
    folded = no_comments
    for _ in range(4):
        nxt = re.sub(r'"((?:\\.|[^"\\])*)"\s*\+\s*"((?:\\.|[^"\\])*)"', r'"\1\2"', folded)
        nxt = re.sub(r"'((?:\\.|[^'\\])*)'\s*\+\s*'((?:\\.|[^'\\])*)'", r"'\1\2'", nxt)
        if nxt == folded:
            break
        folded = nxt
    for m in token_pat.finditer(folded):
        if m.group("str") is not None:
            literals.append(unquote(m.group("str")))
    redacted = token_pat.sub(lambda m: strip_to_newlines(m.group(0)), no_comments)
    return no_comments, redacted, literals


def check_swift(code, path, *, portable=False, redacted=None):
    # A nested ordinary #if does not erase the enclosing LEGACY constraint.
    # Neither #else nor a disjunction with another flag establishes it.
    if redacted is None:
        _, redacted, _ = _strip_comments_and_collect_strings(code, ".swift")
    guards = []
    saw_legacy_directive = False
    for line in redacted.splitlines():
        directive = re.match(r"\s*#(if|elseif|else|endif)\b(.*)", line)
        if directive:
            kind, condition = directive.groups()
            if kind != "if":
                require(guards, f"Unbalanced Swift directives in {path}")
                guards.pop()
            if kind != "endif":
                is_legacy = condition.strip() == "LEGACY"
                saw_legacy_directive |= is_legacy
                guards.append(is_legacy)
        elif not any(guards):
            require(not _SWIFT_LEGACY.search(line),
                    f"Swift legacy import or TCA usage outside #if LEGACY in {path}")
    require(not guards, f"Unbalanced Swift directives in {path}")
    if portable and saw_legacy_directive:
        # Dual-target adapters may carry #if LEGACY ... #else ... #endif, never an unguarded
        # legacy-only file on a portable target.
        require(re.search(r"(?m)^\s*#else\b", redacted),
                f"Portable Swift adapter {path} uses #if LEGACY without a portable #else branch")
    require(not re.search(r"\bTask\s*\.\s*yield\s*\(", redacted), f"Task.yield polling in {path}")


def check_source(path, *, portable=False):
    """Check the specification and executable ports, including legacy-only suites."""
    code = path.read_text()
    if path.suffix == ".json":
        check_data(decode(code), path)
        return
    is_engine = path.resolve().is_relative_to((ROOT / "framework/engine").resolve())
    if path.suffix in {".fst", ".mjs", ".js", ".ts", ".swift", ".lua"} or (path.suffix == ".py" and not is_engine):
        scan_code = code
        if path.suffix == ".mjs" and path.parent.name in {"readiness", "surface"}:
            # testing@c96c3a19 local-data/src/derivation.ts:61-66 has one
            # literal-only severity gate. This is the only legacy spelling.
            scan_code = re.sub(r"""(?m)^const legacySeverityView = (['"])Handback\1;$""", "", scan_code, count=1)
        no_comments, redacted, literals = _strip_comments_and_collect_strings(scan_code, path.suffix)
        for lit in literals:
            check_literal(lit, path)
        require(not _DIGEST.search(no_comments), f"SHA-256 digest literal in {path}")
    else:
        no_comments, redacted, _ = _strip_comments_and_collect_strings(code, path.suffix)
    if path.suffix == ".fst":
        require(not re.search(r'(?i)\btype\s+scenario\b|\b(?:case|scenario)(?:_?id|_?name)?\s*:|"(?:case|scenario)(?:Id|Name)?"\s*,', no_comments),
                f"Scenario/case selector anti-pattern in {path}")
        return
    if path.suffix == ".swift":
        check_swift(code, path, portable=portable, redacted=redacted)
    if path.suffix == ".py":
        require(not re.search(r'\b(?:time|asyncio)\s*\.\s*sleep\b|\bthreading\.Timer\b', redacted),
                f"Wall-clock timer or sleep probe in {path}")
        if not is_engine:
            require(not re.search(r'\bimport\s+ComposableArchitecture\b|@testable\b|\bTask\s*\.\s*yield\s*\(', no_comments),
                    f"Swift legacy or Task.yield leak in Python staging script {path}")
    else:
        require(not re.search(r'\b(?:Task|Thread)\s*\.\s*sleep\b|\b(?:usleep|sleep)\s*\(|\basyncAfter\b|\bset(?:Timeout|Interval)\s*\(', redacted),
                f"Wall-clock timer or sleep probe in {path}")
    require(not re.search(r'(?i)\bvalkey-server\b|\b(?:spawn|execFile|exec)(?:Sync)?\s*\([^)]*valkey', no_comments),
            f"External Valkey service spawning in {path}")
    require(not re.search(r'\bMirror\s*\(', redacted),
            f"Reflection lock-in (Mirror) in {path}")
    require(not re.search(r"""(?ix)(?:\.|\[\s*["'])(?:scenario|caseName|caseId)\b|
        \bswitch\s*\(?\s*(?:input\.)?(?:scenario|caseName|caseId)\b""", no_comments),
        f"Scenario/case dispatch in {path}")


def check_sources(suites):
    for root in (ROOT / "requirements", ROOT / "framework/examples"):
        for parent, _, entries in run.walk_sources(root):
            for filename in entries:
                path = parent / filename
                if path.suffix in {".fst", ".swift", ".mjs", ".lua", ".json", ".py"}:
                    check_source(path)
    for path in (ROOT / "framework/engine").rglob("*.py"):
        check_source(path)
    for folder, config in suites.values():
        for target in config["targets"].values():
            for path in run.adapter_files(target, folder).values():
                if path.suffix in {".swift", ".mjs", ".js", ".ts", ".py", ".json", ".lua"}:
                    check_source(path, portable=target.get("backend") == "swift" and not target.get("legacy"))


def source_stamp(suites):
    check_sources(suites)
    # Include all inputs to test generation. Candidate Git revisions, mutation selections,
    # runtime results and compiler caches do not belong to the generated test suite.
    sources = [ROOT / "flake.lock", ROOT / "flake.nix", ROOT / "scripts/artifacts.py",
               ROOT / "scripts/traces.py",
               ROOT / "requirements/requirement-7/TRACES.json"]
    _, nodes = ears.read(ROOT)
    return {
        "generator": digest([run.framework_digest(), run.fingerprint(sources, ROOT)]),
        "tree": digest({k: [n["sentence"], n["source"], n["line"]] for k, n in nodes.items()}),
        "suites": {name: {"specification": run.oracle_digest(path, config),
                          "targets": {n: run.binding_digest(t) for n, t in config["targets"].items()}}
                   for name, (path, config) in suites.items()}
    }


def files(tree):
    require(not tree.is_symlink(), f"Refusing symlink {tree}")
    checksums = {}
    if not tree.exists():
        return checksums
    for folder, _, entries in run.walk_sources(tree):
        for name in entries:
            path = folder / name
            require(path.is_file() and not path.is_symlink(), f"Unexpected generated entry {path}")
            checksums[path.relative_to(tree).as_posix()] = sha256(path.read_bytes()).hexdigest()
    return checksums


def drift(actual, expected):
    return sorted(k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k))


def verify(suites, tree=DEST):
    manifest = decode((tree / "manifest.json").read_bytes())
    actual = files(tree)
    actual.pop("manifest.json")
    changed = drift(actual, manifest["files"])
    require(not changed, f"Generated files changed {changed[:8]}. Restore them or run ./generate.")
    require(manifest["inputs"] == source_stamp(suites),
            "Specification, generator or binding changed. Review and run ./generate.")
    return manifest


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n")


def rows(path, items):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("[\n" + ",\n".join("  " + json.dumps(item, ensure_ascii=False, sort_keys=True,
                                                        allow_nan=False) for item in items) + "\n]\n")


def suite_tests(name, path, config, out, work):
    work.mkdir()
    plan, leaves, checker = run.compiled(path, config, work)
    analysis = verifier.inspect(plan, leaves, config["counts"], checker=checker)
    if "requirements" in config:
        missing = {op: detail["undecidedLaws"] for op, detail in analysis.items()
                   if detail["undecidedLaws"]}
        require(not missing, f"{name} lacks independent deletion evidence for {missing}")
        missing_active = [op["name"] for op in plan
                          if any("active" not in row for row in op["cases"])]
        require(not missing_active, f"{name} omits explicit active-law selection on {missing_active}")
    write(out / "plan.json", plan)
    operations = {op["name"]: op for op in plan}
    for key, groups in config.get("supportPartitions", {}).items():
        require(key in config.get("supports", {}) and groups, f"Missing proof reference for {key}")
        for op, names in groups.items():
            require(names and set(names) <= operations[op]["partitions"].keys(), f"Unknown input group for {key}")
    catalog = {}
    for target_name, target in config["targets"].items():
        subset = run.projection(plan, target)
        dest = out / target_name
        backend = target.get("backend", "javascript")
        ops = run.signatures(subset)
        if backend == "javascript":
            javascript.materialize(ops, target["bindings"], dest, runtime=target.get("runtime", "node"))
            cases = javascript.tests(subset, dest, name, runtime=target.get("runtime", "node"))
        elif backend == "swift" and "adapter" in target:
            cases = swift_backend.adapted_tests(subset, path, out, dest, name, target)
        elif backend == "swift":
            swift_backend.materialize(ops, target["bindings"], dest)
            cases = swift_backend.tests(subset, dest, name)
        elif backend == "process":
            # An executable supplied by a target may implement the observation protocol directly.
            write(dest / "bindings.json", target["bindings"])
            cases = [{"id": f"{name}/{op['name']}/{r['id']}", "case": f"{op['name']}/{r['id']}",
                      "requirements": r.get("active", op["laws"]), "suite": name, "law": op["name"]}
                     for op in subset for r in op["cases"]]
        else:
            raise ValueError(f"Unsupported backend {backend}")
        expected = {name + "/" + row["id"] for row in verifier.requests(subset)}
        require(len(cases) == len(expected) and {r["id"] for r in cases} == expected,
                f"Missing or duplicated test for {target_name}")
        required = verifier.case_rules(subset)
        for item in cases:
            require(item["requirements"] == required[item["case"]], f"Wrong active rules for {item['id']}")
            entry = {k: item[k] for k in ("id", "case", "requirements", "suite", "law")}
            operation, local = item["case"].split("/", 1)
            partitions = operations[operation].get("partitions", {})
            groups = [key for key, ids in partitions.items() if local in ids]
            if groups:
                entry["partitions"] = groups
            support = [key for key, names in config.get("supportPartitions", {}).items()
                       if set(groups).intersection(names.get(operation, []))]
            if support:
                entry["supports"] = support
            saved = catalog.setdefault(item["id"], {**entry, "targets": {}})
            require(all(saved[k] == v for k, v in entry.items()), f"Projections disagree on {item['id']}")
            saved["targets"][target_name] = item.get("file", "cases.test.mjs" if backend == "javascript" else None)
    require({e["case"] for e in catalog.values()} == verifier.outcomes(plan).keys(), "Operation without tests")
    rows(out / "catalogue.json", catalog.values())
    print(f"{name} generated {len(catalog)} obligations across {len(config['targets'])} targets")
    return list(catalog.values())


def index(out, catalogs, suites):
    _, nodes = ears.read(ROOT)
    leaves = {k for k, node in nodes.items() if not node["children"]}
    exercised = set()
    lines = ["# Generated tests", "", "Maintained by `./generate`. Run with `./checkpoint`. Native packages and engine bundles require `./checkpoint --prepare` first.",
             "The [requirement index](../INDEX.md) provides the full hierarchy. Case IDs are stable across targets.",
             "", "| Specification | Cases | Catalogue | Native tests by binding |",
             "| --- | ---: | --- | --- |"]
    for name, tests in catalogs.items():
        folder, spec = name, str(suites[name][0].relative_to(ROOT) / "Suite.fst")
        targets = {key: file for entry in tests for key, file in entry["targets"].items()}
        examples = spec.startswith("framework/examples/")
        links = [f"[{n}]({folder}/{file[3:]})" if file and file.startswith("../") else f"[{n}]({folder}/{n}/{file})" if file else f"{n} (process)" for n, file in targets.items()]
        label = f"example · {name}" if examples else name
        lines.append(f"| [{label}](../{spec}) | {len(tests)} | [IDs]({folder}/catalogue.json) | {', '.join(links)} |")
        if not examples:
            exercised.update(k for entry in tests for k in entry["requirements"])
    require(exercised <= leaves, f"Unexpected non-leaf IDs {exercised-leaves}")
    lines.extend(["", f"Tests link to {len(exercised)} of {len(leaves)} platform leaves. "
                  "These links identify the clauses checked by an operation. A particular case can satisfy "
                  "a conditional clause vacuously. Proof-only references and examples are excluded.", "",
                  "## Requirement navigation", ""])
    for key, node in nodes.items():
        for name, (path, config) in suites.items():
            if key in config.get("supports", {}):
                proof = config["supports"][key]
                lines.append(f"- [{key}](../{node['source']}#L{node['line']}) {node['sentence']} "
                             f"→ [proof](../{path.relative_to(ROOT)}/{proof}.fst), "
                             f"[indirect observations]({name}/catalogue.json)")
        if key in leaves:
            names = [name for name, tests in catalogs.items()
                     if "requirements" in suites[name][1]
                     and any(key in t["requirements"] for t in tests)]
            links = ", ".join(f"[{n}]({n}/catalogue.json)" for n in names)
            if links:
                lines.append(f"- [{key}](../{node['source']}#L{node['line']}) {node['sentence']} → {links}")
    (out / "README.md").write_text("\n".join(lines) + "\n")


def build(suites, work):
    sentences = ears.check(ROOT, work)
    traces.check(ROOT, sentences)
    stamp = source_stamp(suites)
    out = work / "generated"
    def generate(name):
        path, config = suites[name]
        return name, suite_tests(name, path, config, out / name, work / name)

    # Independent compilers and caches. Consume in registry order so timings
    # cannot affect the linked catalogue, plans or manifest.
    with ThreadPoolExecutor(max_workers=5) as pool:
        catalogs = dict(pool.map(generate, suites))
    index(out, catalogs, suites)
    require(source_stamp(registry()) == stamp, "Inputs changed during generation")
    write(out / "manifest.json", {"inputs": stamp, "files": files(out)})
    return out


def publish(out, check_only, dest=DEST):
    current, expected = files(dest), files(out)
    changed = drift(current, expected)
    if check_only:
        require(not changed, f"Generated suite differs at {changed[:8]}")
        print(f"Reproduced all {len(expected)} files byte for byte")
        return
    old = decode((dest / "manifest.json").read_bytes())["files"] if "manifest.json" in current else {}
    stale = current.keys() - expected.keys()
    require(all(current[name] == old.get(name) for name in stale),
            "Unmanaged or edited files in generated/. Review before pruning.")
    for name in sorted(changed, key=lambda item: item == "manifest.json"):
        path = dest / name
        if name in stale:
            path.unlink()
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(out / name, path)
    print(f"Updated {len(changed)} generated files")
