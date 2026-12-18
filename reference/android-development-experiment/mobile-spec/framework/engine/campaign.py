"""Isolated first-order mutation campaigns against a passing, frozen baseline."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import hashlib
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from threading import Lock

from . import equivalence, model, packages, spec_mutations, verifier
from .model import canonical, decode, digest, require


def checked_edit(source, edit):
    lines = source.splitlines(keepends=True)
    row, col = edit["line"] - 1, edit["column"] - 1
    require(0 <= row < len(lines) and 0 <= col < len(lines[row]), "Mutation outside input")
    offset = sum(map(len, lines[:row])) + col
    old, new = edit["before"], edit["after"]
    require(old and old != new and source.startswith(old, offset)
            and source[:offset] + new + source[offset+len(old):] == edit["source"],
            "Mutation does not match the single declared site")


def _values(probes):
    # Comparison of encoded values must distinguish e.g. false and integer zero.
    return {canonical(p["value"]) for p in probes}


def _verdicts(op, row):
    table = {}
    for probe in row["allowed"] + row["probes"]:
        key, flags = canonical(probe["value"]), probe["holds"]
        valid_flag = probe.get("valid", True)
        require(verifier.matches(op["codomain"], probe["value"]) and
                len(flags) == len(op["laws"]) and all(type(f) is bool for f in flags)
                and type(valid_flag) is bool,
                "Invalid mutant probe")
        require(key not in table or (table[key]["holds"], table[key].get("valid", True)) == (flags, valid_flag),
                "Contradictory laws on one encoded output")
        table[key] = probe
    return table


def compare_models(base, candidate, checker=None):
    """Require a fixed semantic check or a change of verdict at a fixed point."""
    if not isinstance(candidate, list) or not all(isinstance(op, dict) for op in candidate):
        return {"status": "inconclusive", "reason": "mutant rejected during typed projection"}
    if canonical(verifier.requests(base)) != canonical(verifier.requests(candidate)):
        return {"status": "inconclusive", "reason": "stimuli moved",
                "changed": {"fixture": digest(verifier.requests(candidate))}}

    # Validate obligation identities and independent properties BEFORE checking
    # mutant probe codomain bounds, so an out-of-range mutant output that breaks
    # an independent control (e.g. safe-integer overflow) is credited accurately.
    answers_moved = probes_moved = False
    for original, variant in zip(base, candidate, strict=True):
        keys = ("name", "laws", "coverage", "domain", "codomain", "oracle")
        if (any(canonical(original.get(k)) != canonical(variant.get(k)) for k in keys)
                or original["properties"].keys() != variant["properties"].keys()):
            return {"status": "inconclusive", "reason": "obligations moved"}
        for fixed, current in zip(original["cases"], variant["cases"], strict=True):
            answers_moved |= _values(fixed["allowed"]) != _values(current["allowed"])
            probes_moved |= _values(fixed["probes"]) != _values(current["probes"])
    changed = {"expected": digest(verifier.outcomes(candidate))} if answers_moved else {}
    if probes_moved:
        changed["probes"] = True
    for original, variant in zip(base, candidate, strict=True):
        for prop, holds in variant["properties"].items():
            if original["properties"][prop] is True and holds is False:
                return {"status": "detected", "property": prop, "operation": original["name"],
                        "changed": changed}

    # Permitted observations and alternative probes are sets. Their order and
    # multiplicity carry no meaning. Neither an edited answer nor a change of
    # which clauses reject an already rejected value is a counterexample.
    checks, calls, replay, witness_violations = [], [], [], []
    for original, variant in zip(base, candidate, strict=True):
        for fixed, current in zip(original["cases"], variant["cases"], strict=True):
            where = {"operation": original["name"], "case": fixed["id"], "input": fixed["input"]}
            before, after = _verdicts(original, fixed), _verdicts(variant, current)
            for point in current["allowed"]:
                if not (all(point["holds"]) and point.get("valid", True)):
                    witness_violations.append((where, point))
            for key, point in before.items():
                if checker is not None and verifier.oracle(original) != "finite":
                    # Invoke the mutant's laws on the original values, including
                    # any controls no longer emitted by a changed witness.
                    calls.append((original["name"] + "/" + fixed["id"], point["value"], original["laws"]))
                    replay.append((where, point))
                elif key in after:
                    checks.append((where, point, after[key]["holds"], after[key].get("valid")))

    for (where, point), flags in zip(replay, verifier.evaluate(checker, calls), strict=True):
        checks.append((where, point, flags, None))
    for where, point, flags, valid_flag in checks:
        base_ok = all(point["holds"])
        clauses_ok = flags is not None and all(flags)
        valid_ok = base_ok if valid_flag is None else valid_flag
        if clauses_ok != base_ok or valid_ok != base_ok:
            return {"status": "detected", **where, "changed": changed,
                    "value": point["value"], "baseline": point["holds"],
                    "variant": flags, **({"valid": valid_flag} if valid_flag is not None else {})}
    if witness_violations:
        where, point = witness_violations[0]
        return {"status": "detected", **where, "changed": changed,
                "value": point["value"], "baseline": True,
                "variant": point["holds"], **({"valid": point["valid"]} if "valid" in point else {})}
    if answers_moved:
        return {"status": "inconclusive", "reason": "answers moved without an independent rejection",
                "changed": changed}
    if probes_moved:
        return {"status": "inconclusive", "reason": "probe values moved", "changed": changed}
    return {"status": "survived"}


def probe_baseline(suite, config, plan, directory):
    """A diagnostic projection can omit a uniqueness proof, never change a verdict."""
    checks, leaves = model.extract(suite, config, directory, probe=True)
    original = [dict(op, oracle="predicate") if verifier.oracle(op) == "exact" else op for op in plan]
    require(canonical(original) == canonical(checks), "Diagnostic projection differs from the certified suite")
    verifier.inspect(checks, leaves, config["counts"], directory / "_build/default/ocaml/driver.exe")
    return checks


def _diagnostic_outcome(suite, config, module, source, plan, directory):
    """Evaluate mutated clauses/valid/controls on frozen stimuli without certification aborts."""
    diag_dir = directory / "diagnostic-eval"
    try:
        variant, _ = model.extract(suite, config, diag_dir, edit=(module, source), diagnostic=True)
    except model.ProofError as err:
        return {"status": "invalid", "reason": str(err)[:1500]}
    return compare_models(plan, variant, diag_dir / "_build/default/ocaml/driver.exe")


def spec_trial(suite, config, scope, source, plan, directory, diagnostics=None):
    module = scope["module"]
    proof = directory / "proof"
    try:
        variant, _ = model.extract(suite, config, proof, edit=(module, source),
                                   prefix=directory.parent / "proof")
    except model.ProofError as error:
        if model.is_ill_typed_proof_error(str(error)):
            return {"status": "invalid", "reason": str(error)[:1500]}
        if diagnostics is not None:
            # Recheck the mutated predicates with F* in their original module order.
            # This driver is never used to generate tests or judge production.
            probe = directory / "diagnostic"
            try:
                variant, _ = model.extract(suite, config, probe, edit=(module, source), probe=True,
                                           prefix=directory.parent / "probe-baseline")
            except model.ProofError as probe_error:
                if model.is_ill_typed_proof_error(str(probe_error)) or "Error 19" in str(probe_error):
                    return {"status": "invalid", "reason": str(probe_error)[:1500]}
                raise
            outcome = compare_models(diagnostics, variant, probe / "_build/default/ocaml/driver.exe")
            if outcome["status"] != "detected":
                outcome = {"status": "inconclusive", "reason": "Certification failed without a counterexample"}
            return dict(outcome, probeModule=config["probeModule"], proofDiagnostic=str(error)[:1500])
        outcome = _diagnostic_outcome(suite, config, module, source, plan, directory)
        if outcome["status"] == "invalid":
            return dict(outcome, proofDiagnostic=str(error)[:1500])
        if outcome["status"] != "detected":
            outcome = {"status": "inconclusive", "reason": "Certification failed without a counterexample"}
        return dict(outcome, diagnosticEvaluation=True, proofDiagnostic=str(error)[:1500])
    outcome = compare_models(plan, variant, proof / "_build/default/ocaml/driver.exe")
    if outcome["status"] == "inconclusive" and outcome.get("reason") in (
        "mutant rejected during typed projection",
        "answers moved without an independent rejection",
        "probe values moved",
    ):
        diag = _diagnostic_outcome(suite, config, module, source, plan, directory)
        if diag["status"] == "detected":
            outcome = dict(diag, diagnosticEvaluation=True)
    try:
        model.prove(suite, config, proof)
    except model.ProofError as error:
        # A failed solver query by itself is never a semantic counterexample.
        if outcome["status"] == "survived":
            outcome.update(status="inconclusive", reason="proof unresolved")
        outcome["proofDiagnostic"] = str(error)[:1500]
    if outcome["status"] == "survived" and "equivalenceDomain" in scope:
        outcome.update(equivalence.compare(proof, model.module_path(suite, config, module).parent, scope))
    return outcome


def discriminate(plan, program, work, clean=None, checker=None, prior=()):
    try:
        return verifier.execute(plan, program, "javascript", work, checker=checker)
    except ValueError as batch_error:
        # Starting a fresh process can change a stateful result. Require the
        # clean program to pass the same fresh replay before crediting a fault.
        if clean is None:
            raise
        def replay(op, cases):
            if not cases:
                return None
            batch = [{**op, "cases": cases}]
            try:
                result = verifier.execute(batch, program, "javascript", work, checker=checker)
                crash_error = None
            except ValueError as err:
                result, crash_error = None, str(err)
            if result is not None and not set(result["failureIds"]).difference(prior):
                return None
            if len(cases) == 1:
                case_id = op["name"] + "/" + cases[0]["id"]
                if case_id in prior:
                    return None
                if result is None and crash_error is None:
                    return None
                try:
                    control = verifier.execute(batch, clean / "consumer.mjs", "javascript", clean,
                                               checker=checker)
                except ValueError:
                    return None
                if not control["mismatches"]:
                    if result is not None:
                        failure = result["counterexample"]
                        failure.update(isolatedReplay=True, cleanObservation=control["observations"][failure["id"]])
                        return result
                    detail = crash_error[:1500]
                    return {
                        "count": 1,
                        "observations": {case_id: {"$": "error", "message": detail}},
                        "sha256": digest({"crash": case_id, "error": detail}),
                        "coverage": {}, "failureIds": [case_id], "mismatches": 1,
                        "counterexample": {"id": case_id, "isolatedReplay": True, "crash": True,
                                           "error": detail,
                                           "cleanObservation": control["observations"][case_id]},
                    }
                return None
            # Probe smaller groups only to find candidates. A kill still
            # requires a single, independently replayed clean/mutant pair.
            mid = len(cases) // 2
            return replay(op, cases[:mid]) or replay(op, cases[mid:])

        for op in plan:
            single = replay(op, op["cases"])
            if single is not None:
                return single
        raise batch_error


def native_trial(original, file, source, target, plan, directory, checker, baseline):
    work = directory / "variant"
    shutil.copytree(original, work, symlinks=True,
                    ignore=lambda folder, names: {"coverage"} if Path(folder) == original else set())
    path = packages._under(work / "source", file)
    path.write_bytes(source.encode())
    roots = target.get("packages", [])
    index = next((i for i, root in enumerate(roots) if path.is_relative_to(work / "source" / root)), None)
    if index is not None:
        packages.rebuild(work, roots[index:], compiler=target.get("compiler", "tsc"), declarations=False,
                         build=target.get("build", True))
    elif roots:
        # Service entry points are imported directly or bundled by the adapter
        # at execution time. Never mutate an adapter or a generated observer.
        require(any(path.is_relative_to(work / "source" / root) for root in target.get("extraSources", [])),
                "Mutation is outside the archived implementation")
    # Reuse the exact JS observer and binding, untouched by the mutated program.
    program = work / "consumer.mjs"
    for file in ("consumer.mjs", "runner.mjs", "bindings.json"):
        require((work / file).read_bytes() == (original / file).read_bytes(), "Consumer changed")
    runtime = target.get("runtime", "node")
    if runtime == "node":
        result = discriminate(plan, program, work, original, checker, baseline["failureIds"])
    else:
        # A host bundle contains the target. Rebundle after each edit and
        # run the same generated registrations on the named engine.
        from . import javascript, run
        javascript.stage(run.signatures(plan), target["bindings"], original, work, runtime=runtime)
        result = run.observe(plan, work, "javascript", checker, False)
    return production_verdict(result, baseline, plan)


def production_verdict(result, baseline, plan):
    # A pinned defect cannot kill every mutant. Credit only new violations.
    novel = [key for key in result["failureIds"] if key not in baseline["failureIds"]]
    outcome = {"status": "survived", "observedDigest": result["sha256"]}
    if novel:
        key = novel[0]
        evidence = result["counterexample"]
        if evidence["id"] != key:
            evidence = {"id": key, "allowed": verifier.outcomes(plan)[key],
                        "actual": result["observations"][key]}
        outcome.update(status="detected", counterexample={**evidence, "clean": baseline["observations"][key]})
    return outcome


def apply_reviews(suite, baseline, trials, *, bounded=False):
    """Attach explicit, scoped arguments to surviving production edits only."""
    path = packages._under(suite.resolve(), "reviews.json")
    if not path.exists():
        return
    document = decode(path.read_bytes())
    require(isinstance(document, dict) and document.keys() == {"projectionDigest", "reviews"}
            and document["projectionDigest"] == baseline["projectionDigest"]
            and isinstance(document["reviews"], list) and document["reviews"],
            "Missing or stale review projection")
    eligible = {t["id"]: t for t in trials if t["status"] == "survived" and t["layer"] == "production"}
    selected_ids = {t["id"] for t in trials}
    fields = {"id", "sourceDigest", "bindingDigest", "classification",
              "assumptions", "reasoning", "evidence"}
    decisions = []
    for review in document["reviews"]:
        require(isinstance(review, dict) and review.keys() == fields and isinstance(review["id"], str)
                and review["classification"] == "conditional-equivalence", "Invalid survivor review")
        if bounded and review["id"] not in selected_ids:
            continue
        trial = eligible.pop(review["id"], None)
        require(trial and review["sourceDigest"] == trial["sourceDigest"]
                and review["bindingDigest"] == baseline["targets"][trial["target"]]["bindingDigest"],
                f"Unmatched, duplicate or stale review for {review['id']}")
        assumptions = review["assumptions"]
        require(isinstance(assumptions, list) and assumptions and all(
            isinstance(item, str) and item.strip() for item in [review["reasoning"], *assumptions]),
            "Equivalence requires reasoning and explicit assumptions")
        require(isinstance(review["evidence"], dict) and review["evidence"], "Missing review evidence")
        for name, checksum in review["evidence"].items():
            evidence = packages._under(suite.resolve(), name)
            require(evidence.is_file() and hashlib.sha256(evidence.read_bytes()).hexdigest() == checksum,
                    f"Missing or stale review evidence for {name}")
        decisions.append((trial, review))
    for trial, review in decisions:
        trial.update(status="reviewed-equivalent", review=review)


def _scope(config, staged, selected):
    """List omissions separately from gaps inside a requested campaign."""
    layers = {"vocabulary", "law", "witness", "production"}
    excluded = {}
    for name, target in config["targets"].items():
        # Identically named exports in two files or packages are distinct sites.
        exports, mapped = [], set()
        for site in target.get("mutations", []) if name in staged else []:
            if "operations" in site:
                ops = site["operations"]
                require(isinstance(ops, list) and ops and all(isinstance(op, str) for op in ops)
                        and len(set(ops)) == len(ops) and set(ops) <= target["bindings"].keys(),
                        f"Invalid operation mapping for {name}/{site['export']}")
                require(site["file"] != target.get("adapter") and
                        any(Path(site["file"]).is_relative_to(root)
                            for root in [*target.get("packages", []), *target.get("extraSources", [])]),
                        "Operation mapping must name staged production code")
                mapped.update(ops)
            exports.append((site["file"], site["export"]))
            if target.get("backend") == "swift":
                exports.append((None, site["export"]))
                continue
            for root in target.get("packages", []):
                if Path(site["file"]).is_relative_to(root):
                    package = packages._manifest(staged[name] / "source" / root)
                    exports.append((package["name"], site["export"]))
        unselected = {op: b["export"] for op, b in target["bindings"].items()
                      if op not in mapped and (b.get("module", b.get("file")), b["export"]) not in exports}
        if unselected:
            excluded[name] = unselected
    return {"extent": "declared first-order sites only", "selected": selected,
            "unselectedSpecificationLayers": sorted(layers - {s["layer"] for s in selected}),
            "unselectedExports": excluded}


def assess(plan, leaves, suite, config, staged, operations, work, baseline, limit=None):
    trials, seen, gaps, selected = [], {}, [], []
    duplicates = 0
    # Diagnostic progress only. The durable verdict must still pass the
    # end-of-run fingerprint checks and includes all trials and reviews.
    journal = work / "trials.jsonl"
    lock = Lock()
    (work / "baseline.json").write_text(canonical(baseline))
    print(f"Mutation progress in scratch: {journal}", flush=True)

    def exercise(context, path, edits, run):
        nonlocal duplicates
        source = path.read_bytes().decode()
        scope_trials = []
        pending = []
        if limit is not None and len(edits) > limit:
            gaps.append({**context, "reason": "trial budget", "omitted": len(edits) - limit})
        for edit in edits[:limit]:
            checked_edit(source, edit)
            unique = (context["target"], context["file"], digest(edit["source"]))
            if unique in seen:
                duplicates += 1
                scope_trials.append(seen[unique])
                continue
            entry = {**context, "sourceDigest": digest(source),
                     **{k:v for k,v in edit.items() if k != "source"}}
            entry["id"] = digest(entry)[:24]
            pending.append((entry, edit["source"]))
            trials.append(entry)
            seen[unique] = entry
            scope_trials.append(entry)

        def attempt(job):
            entry, replacement = job
            try:
                with TemporaryDirectory(dir=work) as scratch:
                    entry.update(run(replacement, Path(scratch)))
            except packages.CompilationError as exc:
                entry.update(status="invalid", reason=str(exc)[:2000])
            except (ValueError, OSError, RuntimeError, TypeError, IndexError, KeyError,
                    subprocess.SubprocessError) as exc:
                entry.update(status="inconclusive", reason=str(exc)[:2000])
            with lock, journal.open("a") as stream:
                stream.write(canonical(entry) + "\n")
                print(f"{entry['id']} {entry['file']}:{entry['line']} {entry['operator']} {entry['status']}",
                      flush=True)

        # Swift incrementally rebuilds the same private checkout. Only F* and
        # Node have a fresh tree for every edit. Preserve discovery order above.
        parallel = 1 if context["version"] == "swift-syntax-v1" else 3
        with ThreadPoolExecutor(max_workers=parallel) as pool:
            list(pool.map(attempt, pending))

        selected.append({**context, "discovered": len(edits), "trialIds": [t["id"] for t in scope_trials]})
        if not edits:
            gaps.append({**context, "reason": "no eligible sites"})
        elif all(t["status"] == "invalid" for t in scope_trials):
            gaps.append({**context, "reason": "no valid mutation"})

    diagnostics = (probe_baseline(suite, config, plan, work / "probe-baseline")
                   if "probeModule" in config else None)
    for scope in config.get("specMutations", []):
        name = scope["module"]
        require(name in config["modules"] and scope["layer"] in ("vocabulary", "law", "witness"),
                "Invalid specification scope")
        file = model.module_path(suite, config, name)
        exercise({"target": "specification", "version": "fst-ast-v1", "file": file.name, **scope},
                 file, spec_mutations.discover(file, scope["definition"]),
                 lambda source, tmp: spec_trial(suite, config, scope, source, plan, tmp, diagnostics))

    for name, directory in staged.items():
        target = config["targets"][name]
        subset = [op for op in plan if op["name"] in target["bindings"]]
        for scope in target.get("mutations", []):
            path = packages._under(directory / "source", scope["file"])
            if target.get("backend") == "swift":
                from . import swift
                require(path.suffix == ".swift", "Expected a Swift production file")
                exercise({"target": name, "version": "swift-syntax-v1", "layer": "production", **scope},
                         path, swift.mutations(path, work),
                         lambda source, tmp: swift.mutation_trial(directory, path, source, subset, baseline["targets"][name]))
                continue
            require(target.get("backend", "javascript") == "javascript",
                    "Unsupported production mutation runtime")
            require(path.suffix in (".js", ".ts", ".mts", ".mjs") and not path.name.endswith(".d.ts"),
                    "Expected a runtime mutation source")
            cmd = ["node", Path(__file__).with_name("mutations.cjs"), path]
            cmd.append(scope["export"])
            if scope.get("includeHelpers"):
                cmd.append("--helpers")
            edits = decode(subprocess.check_output(cmd, timeout=60))
            exercise({"target": name, "version": "ts-ast-v1", "layer": "production",
                      "file": scope["file"], "export": scope["export"],
                      **({"operations": scope["operations"]} if "operations" in scope else {})}, path, edits,
                     lambda source, tmp: native_trial(directory, scope["file"], source, target,
                                                       subset, tmp, work / "proof/_build/default/ocaml/driver.exe",
                                                       baseline["targets"][name]))

    if not selected:
        gaps.append({"reason": "no mutation scope selected"})
    apply_reviews(suite, baseline, trials, bounded=(limit is not None))
    counts = Counter(t["status"] for t in trials)
    undecided = {k:v["undecidedLaws"] for k,v in baseline["operations"].items() if v["undecidedLaws"]}
    scope = _scope(config, staged, selected)
    adequate = bool(counts["detected"]) and not (
        scope["unselectedSpecificationLayers"] or scope["unselectedExports"] or
        gaps or undecided or counts["inconclusive"] or counts["survived"] or baseline["unexercisedTargets"])
    print(f"Mutation results {dict(counts)}, {duplicates} duplicates, {len(gaps)} gaps")
    return {"scope": scope,
            "counts":dict(counts), "duplicates":duplicates, "gaps":gaps, "trials":trials,
            "undecidedLaws":undecided, "adequate":adequate}
