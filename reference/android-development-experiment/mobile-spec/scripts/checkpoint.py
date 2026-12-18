"""Run the committed native suites. Use ./generate to change their contents."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import nullcontext
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory, mkdtemp

import artifacts
import ears
from engine import run
from engine.model import decode, digest, require

ROOT, DEST = artifacts.ROOT, artifacts.DEST


def catalogue(name):
    return decode((DEST / name / "catalogue.json").read_bytes())


def selection(args, suites):
    if args.target == "both":
        args.suite, args.target = ["worker"], None
    names = args.suite or [n for n, (_, cfg) in suites.items()
                           if "requirements" in cfg and cfg.get("inScope", True)
                           and (not args.target or args.target in cfg["targets"])
                           and (not args.check_declarations or all(t.get("backend", "javascript") == "javascript"
                                                                   for t in cfg["targets"].values()))]
    require(names and len(names) == len(set(names)) and set(names) <= suites.keys(),
            f"Choose distinct suites from {', '.join(suites)}")
    levels = ["pre-commit", "pre-push", "nightly"]
    chosen = []
    for name in names:
        cfg = suites[name][1]
        require(cfg.get("inScope", True), f"Disabled suite {name}")
        require(args.target is None or args.target in cfg["targets"], f"Missing target in {name}")
        if (levels.index(cfg.get("regime", levels[0])) <= levels.index(args.regime)
                and (cfg.get("requires", "offline") == "offline" or args.infra)
                and (not args.test_class or cfg.get("testClass", "contract") == args.test_class)):
            chosen.append(name)
        else:
            require(not args.suite, f"Explicit suite {name} excluded by checkpoint policy")
    require(chosen, "Empty checkpoint selection")
    return chosen


def linked_cases(names, target):
    for name in names:
        for case in catalogue(name):
            if not target or target in case["targets"]:
                yield name, case


def requirement_coverage(names, suites, target):
    _, nodes = ears.read(ROOT)
    leaves = [k for k, n in nodes.items() if not n["children"]]
    platform = [n for n in names if "requirements" in suites[n][1]]
    linked = {rule for _, entry in linked_cases(platform, target) for rule in entry["requirements"]}
    require(linked <= set(leaves), "A test references an unknown requirement or a scope")
    return {"linked": [k for k in leaves if k in linked], "totalLeaves": len(leaves),
            "unlinked": [k for k in leaves if k not in linked]}


def verifier_stamp():
    scripts = ("checkpoint.py", "artifacts.py")
    return run.fingerprint([ROOT / "checkpoint", *(ROOT / "scripts" / name for name in scripts)], ROOT)


def capture_digest():
    """Authenticate the full reviewed capture: requirements, mutation configs, targets, framework, scripts, generated manifest."""
    paths = [ROOT / "flake.nix", ROOT / "flake.lock", ROOT / "checkpoint", ROOT / "generate",
             ROOT / "INDEX.md", ROOT / "BEHAVIOUR.md", DEST / "manifest.json"]
    for folder in ("requirements", "targets", "framework", "scripts", "devices"):
        base = ROOT / folder
        if base.is_dir():
            for parent, _, entries in run.walk_sources(base):
                paths.extend(parent / name for name in entries)
    return run.fingerprint(sorted(set(paths)), ROOT)


def read_reference(args, names):
    if not args.frozen:
        return {}
    reference = decode(args.frozen.read_bytes())
    require(reference["conformance"] == "passed" and reference["verifier"] == verifier_stamp()
            and set(names) <= reference["suites"].keys()
            and all(isinstance(reference["suites"][n], dict) and reference["suites"][n] for n in names),
            "Reference must cover every requested suite with the same verifier")
    if not args.suite:
        require(set(names) == reference["suites"].keys(), "Reference suite selection changed")
    return reference["suites"]


def testing_targets(path, cfg, checkout, revision):
    """Select only bindings to the exact current source of the testing checkout."""
    selected = {k: t for k, t in cfg["targets"].items()
                if (path / t["source"]).resolve() == checkout}
    require(selected and all(t.get("revision") == revision for t in selected.values()),
            f"{path.name} has no binding for the current testing revision {revision}")
    require(len(selected) in (1, len(cfg["targets"])), f"Ambiguous testing selection in {path}")
    return selected


def record_testing_result(result):
    """Keep the pinned comparison separate from the strict product verdict."""
    for target in result["targets"].values():
        target["accepted"] = target["mismatches"] == 0
    result["conformance"] = "passed" if all(t["accepted"] for t in result["targets"].values()) else "failed"


def execute(args, suites, home):
    names = selection(args, suites)
    manifest = artifacts.verify(suites)
    if args.list or args.requirement:
        if args.requirement:
            require(args.requirement in ears.read(ROOT)[1], "Unknown platform requirement")
        found = 0
        for name, case in linked_cases(names, args.target):
            if args.requirement and ("requirements" not in suites[name][1] or not any(
                    k == args.requirement or k.startswith(args.requirement + ".") for k in case["requirements"] + case.get("supports", []))):
                continue
            indirect = " supports " + ",".join(case["supports"]) if case.get("supports") else ""
            print(f"{name}\t{case['id']}\t{case['law']}\t{','.join(case['requirements'])}{indirect}")
            found += 1
        print(f"{found} matching tests", file=sys.stderr)
        return 0 if found else 1
    references = read_reference(args, names)
    links = requirement_coverage(names, suites, args.target)
    git = lambda *opts: subprocess.check_output(["git", *opts], cwd=ROOT, text=True).strip()
    report = {"utc": datetime.now(timezone.utc).isoformat(), "spec": git("rev-parse", "HEAD"),
              "modified": bool(git("status", "--porcelain")), "manifestDigest": digest(manifest),
              "captureDigest": capture_digest(),
              "requirements": links, "selection": {"regime": args.regime, "testClass": args.test_class,
              "infra": args.infra, "omitted": [n for n, (_, cfg) in suites.items() if "requirements" in cfg and n not in names]}, "verifier": verifier_stamp(), "suites": {}}
    if args.testing:
        checkout = (ROOT / "../../development/core/testing").resolve()
        revision = run.revision(checkout, "HEAD")
        report["selection"]["testingRevision"] = revision
        report["selection"]["excludedBindings"] = {}
    print(f"Selected tests link to {len(links['linked'])} of {links['totalLeaves']} platform leaves")
    scratch = (nullcontext(mkdtemp(dir=home, prefix="prepared-")) if args.prepare else
               TemporaryDirectory(dir=home, prefix="execute-"))
    with scratch as tmp:
        def execute_suite(name):
            work = Path(tmp) / name
            work.mkdir()
            print(f"Suite {name}")
            prior = references.get(name)
            path, cfg = suites[name]
            run_args = args
            if args.testing:
                selected = testing_targets(path, cfg, checkout, revision)
                omitted = sorted(cfg["targets"].keys() - selected.keys())
                if omitted:
                    report["selection"]["excludedBindings"][name] = omitted
                    # Keep the full frozen configuration for verifier drift checks.
                    run_args = argparse.Namespace(**{**vars(args), "target": next(iter(selected))})
            try:
                result = run.checkpoint(path, work, run_args, generated=DEST / name, prior=prior, config=cfg)
            except Exception as exc:
                # Another suite may still be running a long campaign. Surface
                # this failure as soon as it happens, even in a later future.
                print(f"Suite {name} incomplete: {exc}", file=sys.stderr, flush=True)
                raise
            if args.testing:
                record_testing_result(result)
            return name, result

        # Each suite has a separate archive, build directory and coverage output.
        # A native Swift build already uses four jobs.
        with ThreadPoolExecutor(max_workers=4 if args.mutate else 3) as pool:
            report["suites"] = dict(pool.map(execute_suite, names))
    require(verifier_stamp() == report["verifier"]
            and artifacts.verify(artifacts.registry()) == manifest
            and capture_digest() == report["captureDigest"],
            "Generation inputs or tests changed during execution")
    if args.prepare:
        return 0
    states = {suite["conformance"] for suite in report["suites"].values()}
    report["conformance"] = "failed" if "failed" in states else "partial" if "partial" in states else "passed"
    report["expectedFailures"] = sum(s.get("expectedFailures", 0) for s in report["suites"].values())
    if report["expectedFailures"]:
        print(f"Matched {report['expectedFailures']} pinned historical differences. See target failureIds.")
    if args.testing:
        require(run.revision(checkout, "HEAD") == revision, "Testing revision changed during execution")
        results = [t for s in report["suites"].values() for t in s["targets"].values()]
        total = sum(t["count"] for t in results)
        failed = sum(t["mismatches"] for t in results)
        report["totals"] = {"observations": total, "passed": total - failed, "failed": failed}
        print(f"Current testing ran {total} observations, {total-failed} passed and {failed} failed")
    if args.receipt:
        require(not args.receipt.resolve().is_relative_to(DEST), "Keep results outside generated/")
        with args.receipt.open("x") as file:
            json.dump(report, file, sort_keys=True, indent=2, allow_nan=False)
            file.write("\n")
    if report["conformance"] == "failed":
        return 1
    if args.mutate and not all(suite["campaign"]["adequate"] for suite in report["suites"].values()):
        return 3
    if "partial" in states:
        print("Target selection is partial. This receipt cannot serve as a frozen reference.")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--generate", action="store_true", help="rebuild all tests from the specification")
    mode.add_argument("--check-generated", action="store_true", help="regenerate privately and check every byte")
    mode.add_argument("--list", action="store_true", help="list logical test IDs, laws and requirement IDs")
    mode.add_argument("--prepare", action="store_true", help="leave runnable packages in the external project home")
    mode.add_argument("--controls", action="store_true", help="run Swift worker production controls on both snapshots")
    parser.add_argument("--suite", action="append", help="choose one or more suites, including examples by explicit name")
    parser.add_argument("--target", help="binding name in CONFIG.pkl, or spec to check generation")
    parser.add_argument("--requirement", help="list tests for a requirement or subtree")
    parser.add_argument("--testing", action="store_true",
                        help="run only current testing bindings and report all mismatches as failures")
    parser.add_argument("--revision", help="override the selected Git implementation revision")
    parser.add_argument("--regime", choices=("pre-commit", "pre-push", "nightly"), default="pre-commit")
    parser.add_argument("--test-class", choices=("contract", "integration", "device"))
    parser.add_argument("--infra", action="store_true", help="include suites needing infrastructure")
    parser.add_argument("--mutate", action="store_true", help="check selected source mutations against a verified baseline")
    parser.add_argument("--coverage", action="store_true", help="collect Node V8 production coverage in the receipt")
    parser.add_argument("--check-declarations", action="store_true", help="additional TypeScript package diagnostic")
    parser.add_argument("--frozen", type=Path, help="compare verification fingerprints with a complete receipt")
    parser.add_argument("--receipt", "--report", type=Path, help="write a new JSON receipt")
    parser.add_argument("--mutation-limit", type=int, help="smoke test at most N sites per scope, report omissions")
    args = parser.parse_args()
    if args.controls:
        if (args.suite not in (None, ["worker"]) or any((args.testing, args.mutate, args.revision, args.target,
                args.frozen, args.requirement, args.coverage, args.check_declarations, args.test_class))):
            parser.error("--controls exercises both pinned worker bindings without other execution options")
        args.suite = ["worker"]
    if args.testing and any((args.target, args.revision, args.list, args.requirement, args.prepare,
                             args.frozen, args.mutate)):
        parser.error("--testing runs the selected suites against the pinned testing checkout")
    if args.mutation_limit is not None and (not args.mutate or args.mutation_limit < 1):
        parser.error("--mutation-limit requires --mutate and a positive value")
    if args.target == "spec":
        args.check_generated, args.target = True, None
    if args.generate or args.check_generated:
        if any(v for k, v in vars(args).items() if k not in ("generate", "check_generated", "regime")):
            parser.error("Regeneration checks the whole suite separately from execution")
    elif args.list or args.requirement or args.prepare:
        if any([args.receipt, args.frozen, args.mutate, args.coverage]) or args.requirement and args.prepare:
            parser.error("Use execution options only when running tests")
    if args.coverage and not args.receipt:
        parser.error("--coverage requires --receipt PATH")
    home = Path(os.environ["PROJECT_LOCAL_HOME"]).resolve()
    require(not home.is_relative_to(ROOT), "Use an external project home")
    suites = artifacts.registry()
    if args.generate or args.check_generated:
        with TemporaryDirectory(dir=home, prefix="generate-") as tmp:
            artifacts.publish(artifacts.build(suites, Path(tmp)), args.check_generated)
        return 0
    return execute(args, suites, home)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, RuntimeError, TypeError, KeyError, subprocess.SubprocessError) as error:
        sys.exit(f"Checkpoint incomplete. {error}")
