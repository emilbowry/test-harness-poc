"""Extract once. Give native observers only the reviewed calls, IDs and stimuli."""
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from . import model, packages, verifier
from .model import ROOT, decode, digest, require


def revision(repo, rev):
    if rev == "HEAD":
        return subprocess.check_output(["git", "-C", repo, "rev-parse", "HEAD"], text=True).strip()
    require(re.fullmatch("[0-9a-f]{40}|[0-9a-f]{64}", rev), "Expected a pinned commit or HEAD")
    return rev


def fingerprint(paths, base):
    return digest({str(p.relative_to(base)): hashlib.sha256(p.read_bytes()).hexdigest()
                   for p in paths if p.is_file() and "__pycache__" not in p.parts
                   and not p.name.endswith((".checked", ".hints"))})


def stage_files(target, suite, work):
    """Snapshot prebuilt files without requiring a build system or repository."""
    base = (suite / target["source"]).resolve()
    files = target["artifacts"]
    require(files and len(files) == len(set(files)), "Expected distinct artifact paths")
    for name in files:
        path = packages._under(base, name)
        dest = work / "source" / name
        require(path.is_file(), f"Missing artifact {name}")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(path, dest)
    root = work / "source"
    pin = fingerprint(root.rglob("*"), root)
    if "sha256" in target:
        require(pin == target["sha256"], "Built artifact changed")
    return "sha256:" + pin


def adapter_files(target, suite):
    """Only test-owned adapter inputs cross into the staged source tree."""
    files = {}
    for key in ("adapter", "fixtureKeyStore", "fixtureSessionStore", "legacyPreparation"):
        if key in target:
            name = target[key]
            files[name] = packages._under(suite.resolve(), name)
    for name in target.get("resources", []):
        path = packages._under(ROOT.parent, name)
        require(path.name not in files, f"Duplicate adapter resource {path.name}")
        files[path.name] = path
    return files


def native(target, operations, suite, work, typecheck, generated=None):
    backend = target.get("backend", "javascript")
    work.mkdir()
    bindings = target["bindings"]
    require(set(bindings) == operations.keys(), "Expected exactly one binding per operation")
    if "artifacts" in target:
        require(backend in ("javascript", "process") and not typecheck and "packages" not in target,
                "Direct files use a runtime observer, without declaration checks")
        rev = stage_files(target, suite, work)
    else:
        repo = (suite / target["source"]).resolve()
        rev = revision(repo, target["revision"])
        roots = target["packages"]
        if target.get("legacy"):
            from . import legacy
            require(backend == "swift" and rev == legacy.BASELINE, "Frozen Swift source must stay pinned")
            legacy.seed_cache(repo, Path(os.environ["PROJECT_LOCAL_HOME"]) / "spm")
            legacy.prepare(repo, work / "source")
            if "legacyPreparation" in target:
                script = adapter_files(target, suite)[target["legacyPreparation"]]
                require(script.suffix == ".py" and script.is_file(), "Expected a legacy staging script")
                subprocess.run([sys.executable, "-B", script, (work / "source").resolve(), suite.resolve()],
                               cwd=work, check=True, timeout=60)
            if target.get("controlledClock"):
                legacy.controlled_clock(work / "source", adapter_files(target, suite)["ObservationClock.swift"])
            # Substitute only OS-backed stores in the disposable archive.
            for key, relative in (
                ("fixtureKeyStore", "libraries/data-model/applied/local-data/Sources/VisarisLocalData/LocalDataEncryptionKeyStore.swift"),
                ("fixtureSessionStore", "mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Session/KeychainCredentialStore.swift"),
            ):
                if key in target:
                    store = work / "source" / relative
                    require(store.is_file() and not store.is_symlink(), f"Missing frozen store {relative}")
                    shutil.copyfile(adapter_files(target, suite)[target[key]], store)
        elif backend == "javascript":
            deps = {name: Path(os.environ[env]) for name, env in target.get("dependencies", {}).items()}
            packages.prepare(repo, rev, roots, work, deps, compiler=target.get("compiler", "tsc"),
                             declarations=typecheck, build=target.get("build", True),
                             extra_sources=target.get("extraSources", ()))
            for name, path in adapter_files(target, suite).items():
                dest = packages._under((work / "source").resolve(), name)
                require(path.is_file() and not dest.exists(), f"Missing or colliding adapter file {name}")
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(path, dest)
        else:
            require(not typecheck, "Declaration checks apply only to typed JS packages")
            packages.snapshot(repo, rev, roots, work)
    if backend == "javascript":
        from . import javascript
        if typecheck:
            # A separate diagnostic for consumers of a declared package API.
            # The program used for observations is always the JS adapter below.
            from . import typescript
            typescript.generate(operations, bindings, work)
        if generated:
            exe = javascript.stage(operations, bindings, generated, work, runtime=target.get("runtime", "node"))
        else:
            require(target.get("runtime", "node") == "node", "Host engines require generated tests")
            exe = javascript.generate(operations, bindings, work)
    elif backend == "swift":
        from . import swift
        if "adapter" in target:
            require(generated is not None, "Adapter bindings require staged tests")
            return swift.stage(target, generated, work), rev
        (work / "packages").mkdir()
        for root in roots:
            shutil.copytree(work / "source" / root, work / "packages" / Path(root).name)
        if generated:
            require(decode((generated / "bindings.json").read_bytes()) == bindings, "Stale Swift bindings")
            exe = work / "swift-client"
            shutil.copytree(generated, exe, ignore=shutil.ignore_patterns(".build", ".swiftpm"))
        else:
            exe = swift.generate(operations, bindings, work)
    elif backend == "process":
        from . import process
        exe = process.generate(operations, bindings, work, target["command"])
    else:
        raise ValueError(f"Unavailable backend {backend}")
    return exe, rev


def binding_digest(target):
    # The subject under test can change independently of its observable interface.
    return digest({k: v for k, v in target.items() if k not in ("revision", "mutations", "source")})


def oracle_digest(suite, config):
    _, _, wording = model.selection(suite, config)
    require(config["wording"] == wording, f"EARS wording changed. Review against laws. Digest {wording}")
    names = config["modules"] + config.get("proofs", [])
    return digest({"wording": wording,
                   "policy": {k: config.get(k) for k in ("inScope", "regime", "requires", "testClass")},
                   "adapters": {os.path.relpath(path, suite): digest(path.read_text()) for t in config["targets"].values()
                                for path in adapter_files(t, suite).values()},
                   "modules": config["modules"], "proofs": config.get("proofs", []),
                   "sources": {name: digest(model.module_path(suite, config, name).read_text())
                               for name in names},
                   "counts": config["counts"], "supports": config.get("supports", {}),
                   "supportPartitions": config.get("supportPartitions", {})})


def framework_digest():
    base = ROOT.parent
    return fingerprint([base / "flake.nix", base / "flake.lock", *model.COMPILER.glob("*"),
                        *(ROOT / "engine").rglob("*")], base)


def check_pin(report, prior):
    require(prior.get("conformance") == "passed" and not prior.get("unexercisedTargets"),
            "Frozen reference must have passed all declared targets")
    for key in ("framework", "specification", "fixtureDigest", "expectedDigest", "projectionDigest"):
        require(report[key] == prior[key], f"Frozen {key} changed")
    frozen = prior["targets"]
    require(frozen and frozen.keys() <= set(report["declaredTargets"]), "Frozen targets removed")
    report["addedTargets"] = sorted(report["targets"].keys() - frozen.keys())
    for name in report["targets"].keys() & frozen.keys():
        for field in ("bindingDigest", "nativeDigest"):
            require(report["targets"][name][field] == frozen[name][field],
                    f"Frozen {field} changed for {name}")


def native_digest(directory):
    if (directory / "Package.swift.in").is_file():
        return digest([fingerprint(directory.glob("*"), directory), native_digest(directory.parent / "Tests")])
    paths = (p for folder, children, files in walk_sources(directory) for p in (folder / x for x in files))
    return fingerprint(paths, directory)


def walk_sources(directory):
    for folder, children, entries in directory.walk():
        children[:] = [n for n in children if n not in (".build", ".swiftpm")]
        yield folder, children, [n for n in entries if n != ".DS_Store"]


def signatures(plan):
    return {op["name"]: {k: op[k] for k in ("domain", "codomain")} for op in plan}


def projection(plan, target):
    """A binding can exercise just one operation out of a larger specification."""
    bound = target["bindings"]
    selected = [op for op in plan if op["name"] in bound]
    require(selected and len(selected) == len(bound), "Unknown or empty operation selection")
    return selected


def compiled(suite, config, work):
    proof = work / "proof"
    plan, leaves = model.extract(suite, config, proof)
    model.prove(suite, config, proof)
    return plan, leaves, proof / "_build/default/ocaml/driver.exe"


def observe(plan, directory, backend, checker, coverage, adapters=()):
    if backend == "javascript":
        from . import javascript
        rows, status = javascript.execute_tests(directory, coverage=coverage)
    else:
        from . import swift
        rows, status = swift.execute_tests(directory)
    result = verifier.verify(plan, rows, checker=checker)
    require(status == int(bool(result["mismatches"])), "Native test verdict disagrees with oracle")
    if coverage and backend == "javascript":
        from .coverage import collect
        result["implementation"] = collect(directory, adapters)
    return result


def classify_failures(target, record):
    expected = target.get("expectedFail")
    if expected is None:
        return record["mismatches"] == 0
    require(set(expected) == {"revision", "reason", "count", "digest"} and expected["reason"].strip()
            and type(expected["count"]) is int and expected["count"] > 0
            and re.fullmatch("[0-9a-f]{64}", expected["digest"])
            and expected["revision"] == record["revision"], "Invalid or unpinned expected failure")
    # Equality over the complete ID -> actual map, not a count or a catch-all pattern.
    failed = {key: record["observations"][key] for key in record["failureIds"]}
    match = len(failed) == record["mismatches"] == expected["count"] and digest(failed) == expected["digest"]
    record["expectedFailure"] = {**expected, "matched": match, "observedDigest": digest(failed)}
    return match


def checkpoint(suite, work, args, *, generated=None, prior=None, config=None):
    config = config or model.configuration(suite)
    frozen_inputs = digest(config)
    if args.mutate or generated is None:
        plan, leaves, checker = compiled(suite, config, work)
        if generated:
            require(digest(plan) == digest(decode((generated / "plan.json").read_bytes())),
                    "Mutation baseline differs from committed tests")
    else:
        plan = decode((generated / "plan.json").read_bytes())
        _, leaves, _ = model.selection(suite, config)
        checker = None
    analysis = verifier.inspect(plan, leaves, config["counts"], checker=checker)
    targets = config["targets"]
    require(args.target is None or args.target in targets, "Missing required target")
    covered = {op["name"] for target in targets.values() for op in projection(plan, target)}
    require(covered == analysis.keys(), "Operation without a target")
    report = {"framework": framework_digest(), "frameworkRevision": revision(ROOT, "HEAD"),
              "specification": oracle_digest(suite, config),
              "fixtureDigest": digest(verifier.requests(plan)), "expectedDigest": digest(verifier.outcomes(plan)),
              "projectionDigest": digest(plan), "operations": analysis, "supports": config.get("supports", {}),
              "declaredTargets": sorted(targets),
              "targets": {name: {"bindingDigest": binding_digest(t),
                                 "nativeDigest": native_digest(generated / name) if generated else None}
                          for name, t in targets.items() if args.target in (None, name)}}
    if prior is not None:
        check_pin(report, prior)
    staged = {}
    preparing = getattr(args, "prepare", False)
    for name, record in report["targets"].items():
        target = targets[name]
        if getattr(args, "revision", None):
            require("revision" in target, "A prebuilt artifact has no Git revision")
            target = dict(target, revision=args.revision)
        directory = work / name
        backend = target.get("backend", "javascript")
        subset = projection(plan, target)
        path = generated / name if generated else None
        exe, rev = native(target, signatures(subset), suite, directory, args.check_declarations, path)
        runtime = target.get("runtime", "node" if backend == "javascript" else backend)
        record.update(revision=rev, backend=backend, runtime=runtime, declarationsChecked=args.check_declarations,
                      operations=[op["name"] for op in subset], fixtureDigest=digest(verifier.requests(subset)))
        staged[name] = directory
        if preparing:
            print(f"Prepared {name} at {rev} in {directory}")
            continue
        if path and backend in ("javascript", "swift"):
            observed = observe(subset, directory, backend, checker,
                               getattr(args, "coverage", False) and runtime == "node", adapter_files(target, suite))
        else:
            observed = verifier.execute(subset, exe, backend, directory, checker=checker)
        record.update(observed)
        record["accepted"] = classify_failures(target, record)
        print(f"{name} at {rev}: {observed['count']} observations, {observed['mismatches']} mismatches")
        if observed["counterexample"]:
            print(model.canonical(observed["counterexample"]), file=sys.stderr)
    if preparing:
        return {"conformance": "prepared"}
    passed = all(v["accepted"] for v in report["targets"].values())
    report["unexercisedTargets"] = sorted(targets.keys() - staged.keys())
    report["conformance"] = ("failed" if not passed else "partial" if report["unexercisedTargets"] else "passed")
    report["expectedFailures"] = sum(t["mismatches"] for t in report["targets"].values() if t["accepted"])
    if getattr(args, "controls", False):
        from . import swift
        require(passed, "Cannot run Swift controls on a failing baseline")
        report["controls"] = {
            name: swift.controls(path, targets[name], projection(plan, targets[name]),
                                 report["targets"][name], work)
            for name, path in staged.items()}
        if not all(t["status"] == "detected" for trials in report["controls"].values() for t in trials):
            report["conformance"] = "failed"
    if args.mutate:
        require(passed, "Cannot assess mutants on a failing baseline")
        from . import campaign
        report["campaign"] = campaign.assess(plan, leaves, suite, config, staged, signatures(plan), work, report, getattr(args, "mutation_limit", None))
    require(oracle_digest(suite, config) == report["specification"] and framework_digest() == report["framework"]
            and digest(model.configuration(suite)) == frozen_inputs, "Verifier, specification or bindings changed during run")
    return report
