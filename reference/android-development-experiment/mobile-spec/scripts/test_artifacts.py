"""Exercise catalogue identity, configuration changes and closed-world verification."""
import copy
from pathlib import Path
import os
from types import SimpleNamespace
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import ears
import artifacts
import checkpoint
from engine import model, run


class ArtifactTests(unittest.TestCase):
    def test_historical_exceptions_are_specific_to_the_frozen_checkout(self):
        revision = artifacts.legacy.BASELINE
        target = dict(source="../../development/core/testing", revision=revision,
                      expectedFail={"revision": revision})
        artifacts.historical_target(artifacts.ROOT, target)
        for changed in [dict(source="../../development/experimental/shared-swift-android"),
                        dict(revision="HEAD"), dict(expectedFail={"revision": "HEAD"})]:
            with self.assertRaisesRegex(ValueError, "frozen testing"):
                artifacts.historical_target(artifacts.ROOT, {**target, **changed})

    def test_all_resource_types_reject_embedded_tenants_and_digests(self):
        for suffix in ("swift", "mjs", "lua", "json", "fst"):
            for token in ("Handback", "Class-701", "450001", "SWR", "ab" * 32):
                path = self.tree / ("fixture." + suffix)
                path.write_text('{"name":"https://example.invalid/' + token + '"}')
                with self.subTest(path=path, token=token), self.assertRaises(ValueError):
                    artifacts.check_source(path)

    def test_nested_legacy_guards_do_not_hide_portable_dependencies(self):
        path = self.tree / "Bindings.swift"
        for line in ("@testable import Application", "import ComposableArchitecture", "let s = StoreOf<F>()"):
            path.write_text(f"#if LEGACY\n#if DEBUG\n{line}\n#endif\n#endif\n")
            artifacts.check_source(path)
            with self.subTest(portable_without_else=line), self.assertRaises(ValueError):
                artifacts.check_source(path, portable=True)
            for code in (line, f"#if LEGACY\n#else\n{line}\n#endif",
                         f"#if LEGACY || DEBUG\n{line}\n#endif", "while !ready { await Task.yield() }",
                         f'let trick = """\n#if LEGACY\n"""\n{line}\n'):
                path.write_text(code)
                with self.subTest(code=code), self.assertRaises(ValueError):
                    artifacts.check_source(path)

    def test_multiline_strings_python_scripts_numeric_json_and_allowlist(self):
        for name, content in [
            ("multiline.swift", 'let x = """\nhello Verification world\n"""\n'),
            ("multiline.lua", 'local s = [[\nBuildline tenant\n]]\n'),
            ("concat.mjs", 'const x = "Hand" + "back";\n'),
            ("fleet.json", '{"fleet": 450001}\n'),
            ("prepare.py", 'CODE = "import ComposableArchitecture"\n'),
            ("prepare_t.py", 'CODE = "Rework stage"\n'),
            ("prepare_y.py", 'CODE = "await Task.yield()"\n'),
        ]:
            path = self.tree / name
            path.write_text(content)
            with self.subTest(name=name), self.assertRaises(ValueError):
                artifacts.check_source(path)
        # Allowlist applies ONLY to readiness and surface, never editor.
        for folder, should_pass in (("readiness", True), ("surface", True), ("editor", False)):
            d = self.tree / folder
            d.mkdir(exist_ok=True)
            p = d / "Bindings.mjs"
            p.write_text('const legacySeverityView = "Handback";\n')
            if should_pass:
                artifacts.check_source(p)
            else:
                with self.assertRaises(ValueError):
                    artifacts.check_source(p)

    def setUp(self):
        scratch = TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(scratch.cleanup)
        self.tree = Path(scratch.name)
        self.files = self.tree / "generated"
        self.test = self.files / "blue" / "cases.test.mjs"
        self.test.parent.mkdir(parents=True)
        self.test.write_text("test('blue')\n")
        artifacts.write(self.files / "manifest.json", {"files": artifacts.files(self.files), "inputs": {}})

    def test_reject_fixture_dispatch(self):
        for suffix, source in [
                ("fst", 'type scenario = | A | B'),
                ("fst", 'type input = { scenario: string }'),
                ("fst", 'let stimulus = JObj [("case", JStr tag)]'),
                ("fst", 'let role = "Rework"'),
                ("fst", 'let role = "Survey"'),
                ("fst", 'let label = "private-in-rework"'),
                ("fst", 'let wf = "swr-1"'),
                ("fst", 'let id = "' + '1' * 64 + '"'),
                ("mjs", 'if (input["caseName"] === "bad") return true'),
                ("mjs", 'setTimeout(() => done(), 100)'),
                ("mjs", 'spawn("valkey-server", ["--port", "0"])'),
                ("py", 'time.sleep(1)'),
                ("swift", 'switch input.scenario {'),
                ("swift", 'try await Task.sleep(for: .seconds(1))'),
                ("swift", 'DispatchQueue.global().asyncAfter(deadline: .now() + 5) {}'),
                ("swift", 'let fields = Mirror(reflecting: value)'),
                ("swift", 'import ComposableArchitecture')]:
            path = self.tree / ("Binding." + suffix)
            path.write_text(source)
            with self.subTest(source=source), self.assertRaises(ValueError):
                artifacts.check_source(path, portable=True)
        path = self.tree / "Binding.swift"
        path.write_text('switch event { case .online: start() }')
        artifacts.check_source(path, portable=True)
        fst = self.tree / "Brand.fst"
        fst.write_text('let msg = "This version of Visaris Inspect requires a worker account."')
        artifacts.check_source(fst)

    def test_drift_and_caches(self):
        with patch.object(artifacts, "source_stamp", return_value={}):
            (self.files / ".build").mkdir()
            (self.files / ".build" / "index").write_text("disposable")
            artifacts.verify({}, self.files)
            pristine = self.test.read_bytes()
            for action in ("edit", "delete", "extra"):
                with self.subTest(action=action), self.assertRaisesRegex(ValueError, "Generated files changed"):
                    if action == "edit":
                        self.test.write_text("manually changed")
                    elif action == "delete":
                        self.test.unlink()
                    else:
                        self.test.with_suffix(".other").touch()
                    artifacts.verify({}, self.files)
                self.test.write_bytes(pristine)

    def test_regeneration_does_not_silently_delete_user_files(self):
        extra = self.files / "notes.md"
        extra.write_text("pending")
        with self.assertRaisesRegex(ValueError, "Unmanaged"):
            artifacts.publish(self.tree / "other", False, self.files)
        self.assertTrue(self.test.exists())
        self.assertEqual(extra.read_text(), "pending")

    def test_reject_alias_to_external_output(self):
        self.test.unlink()
        self.test.symlink_to(self.files / "manifest.json")
        with self.assertRaisesRegex(ValueError, "Unexpected"):
            artifacts.files(self.files)

    def test_scope_is_not_a_second_set_of_laws(self):
        chapter = self.tree / "requirements/requirement-1"
        chapter.mkdir(parents=True)
        text = ("<requirements>\n- 1. The unit shall choose a position.\n"
                "    - 1.1. The unit shall select a row.\n"
                "        - 1.1.1. The unit shall start at zero.\n"
                "    - 1.2. The unit shall stop.\n</requirements>\n")
        file = chapter / "REQUIREMENT.md"
        file.write_text(text)
        suite = chapter / "blue"
        suite.mkdir()
        cfg = {"requirements": ["1.1"]}
        self.assertEqual(model.selection(suite, cfg)[1], {"1.1.1"})
        pin = model.selection(suite, cfg)[2]
        file.write_text(text.replace("shall stop", "shall return"))
        self.assertEqual(model.selection(suite, cfg)[2], pin)
        file.write_text(text.replace("choose", "update"))
        self.assertNotEqual(model.selection(suite, cfg)[2], pin)

    def test_revision_is_separate_from_interface_and_oracle(self):
        path = artifacts.ROOT / "requirements/requirement-6/phase"
        config = model.configuration(path)
        pin = run.oracle_digest(path, config)
        node = config["targets"]["node"]
        interface = run.binding_digest(node)
        node["revision"] = "HEAD"
        self.assertEqual(run.binding_digest(node), interface)
        node["bindings"]["phase"]["export"] = "anotherImplementation"
        self.assertNotEqual(run.binding_digest(node), interface)
        self.assertEqual(run.oracle_digest(path, config), pin)

    def test_frozen_scope_and_corruption(self):
        prior = dict(conformance="passed", framework="f", specification="s", projectionDigest="p",
                     fixtureDigest="i", expectedDigest="o", declaredTargets=["one"],
                     targets={"one": dict(bindingDigest="b", nativeDigest="n", revision="old")})
        candidate = copy.deepcopy(prior)
        candidate["targets"]["one"]["revision"] = "new"
        run.check_pin(candidate, prior)
        for key in ("bindingDigest", "nativeDigest"):
            bad = copy.deepcopy(candidate)
            bad["targets"]["one"][key] = "changed"
            with self.assertRaisesRegex(ValueError, key):
                run.check_pin(bad, prior)
        with self.assertRaisesRegex(ValueError, "removed"):
            run.check_pin(dict(candidate, declaredTargets=["other"]), prior)
        with self.assertRaisesRegex(ValueError, "all declared"):
            run.check_pin(candidate, dict(prior, unexercisedTargets=["two"]))
        new = dict(candidate, declaredTargets=["one", "two"], targets={"two": {}})
        run.check_pin(new, prior)
        self.assertEqual(new["addedTargets"], ["two"])

    def test_null_and_omitted_suites_never_freeze(self):
        path = self.tree / "frozen.json"
        args = SimpleNamespace(frozen=path, suite=None)
        for suites in [{"x": None}, {"x": {"conformance": "passed"}, "y": {}}]:
            artifacts.write(path, {"verifier": checkpoint.verifier_stamp(),
                                   "conformance": "passed", "suites": suites})
            with self.assertRaises(ValueError):
                checkpoint.read_reference(args, ["x"])

    def test_operation_subset(self):
        plan = [{"name": "left"}, {"name": "right"}]
        self.assertEqual(run.projection(plan, {"bindings": {"right": {}}}), plan[1:])
        for invalid in ({}, {"third": {}}):
            with self.assertRaisesRegex(ValueError, "operation"):
                run.projection(plan, {"bindings": invalid})

    def test_zero_coverage_cannot_pass(self):
        args = SimpleNamespace(suite=None, target=None, mutate=True, controls=False,
                               revision=None, check_declarations=False)
        with self.assertRaises(ValueError):
            checkpoint.selection(args, {})

    def test_testing_selection_preserves_frozen_config(self):
        cfg = {"targets": {"worker": {"source": "testing", "revision": "frozen"},
                           "other": {"source": "elsewhere", "revision": "HEAD"}}}
        checkout = self.tree / "testing"
        selected = checkpoint.testing_targets(self.tree, cfg, checkout, "frozen")
        self.assertEqual(list(selected), ["worker"])
        self.assertIn("other", cfg["targets"])
        with self.assertRaisesRegex(ValueError, "current testing revision"):
            checkpoint.testing_targets(self.tree, cfg, checkout, "later")

    def test_pinned_failures_still_fail_testing(self):
        result = {"targets": {"one": {"accepted": True, "mismatches": 3}},
                  "conformance": "passed", "expectedFailures": 3}
        checkpoint.record_testing_result(result)
        self.assertFalse(result["targets"]["one"]["accepted"])
        self.assertEqual(result["conformance"], "failed")
        self.assertEqual(result["expectedFailures"], 3)

    def test_case_rules_follow_each_stimulus(self):
        from engine import verifier
        plan = [{"name": "choice", "laws": ["a", "b"], "cases": [
            {"id": "all"}, {"id": "one", "active": ["b"]}, {"id": "none", "active": []}]}]
        self.assertEqual(verifier.case_rules(plan), {
            "choice/all": ["a", "b"], "choice/one": ["b"], "choice/none": []})

    def test_capture_digest_and_undecided_laws_gate(self):
        # Capture digest authenticates requirements, scripts, targets, framework and manifest.
        d1 = checkpoint.capture_digest()
        self.assertEqual(len(d1), 64)
        self.assertEqual(d1, checkpoint.capture_digest())
        # Platform suites with undecidedLaws or omitted active laws fail suite_tests.
        fake_plan = [{"name": "op", "oracle": "finite", "coverage": "c", "domain": "int",
                      "codomain": "int", "laws": ["1"], "properties": {"ok": True},
                      "cases": [{"id": "a", "input": 1,
                                 "allowed": [{"value": 1, "holds": [True]}],
                                 "probes": []}]}]
        with patch.object(artifacts.run, "compiled", return_value=(fake_plan, {"1"}, None)):
            with self.assertRaisesRegex(ValueError, "independent deletion evidence"):
                artifacts.suite_tests("demo", self.tree, {"requirements": ["1"], "counts": {"op": 1}, "targets": {}},
                                      self.tree / "out", self.tree / "work")
        fake_plan[0]["cases"][0]["probes"] = [{"value": 2, "holds": [False]}]
        with patch.object(artifacts.run, "compiled", return_value=(fake_plan, {"1"}, None)):
            with self.assertRaisesRegex(ValueError, "explicit active-law selection"):
                artifacts.suite_tests("demo", self.tree, {"requirements": ["1"], "counts": {"op": 1}, "targets": {}},
                                      self.tree / "out2", self.tree / "work2")

    def test_owned_adapter_resources(self):
        self.assertEqual(run.adapter_files({"adapter": "Run.swift"}, self.tree),
                         {"Run.swift": self.tree / "Run.swift"})
        for cfg in [{"resources": ["../other"]}, {"fixtureKeyStore": "../real.swift"},
                    {"adapter": "x", "resources": ["requirements/x"]}]:
            with self.subTest(cfg=cfg), self.assertRaises(ValueError):
                run.adapter_files(cfg, self.tree)

    def test_shared_offline_workflow_fixture(self):
        import json
        import runpy
        device = runpy.run_path(str(artifacts.ROOT / "devices/offline/scenario.py"))
        sample = device["stimulus"]("seed")
        sample["delivery"] = json.loads(sample["delivery"])
        sample["admission"]["body"] = json.loads(sample["admission"]["body"])
        path = artifacts.ROOT / "requirements/requirement-7/relational/sample.json"
        # Device and host fixtures share the evidence and topology. The host
        # generates identities from the graph instead of copying device keys.
        for key in ("command", "rollback"):
            del sample[key]
        body = sample["admission"]["body"]
        workflow = body["workflow"]
        self.assertEqual(workflow.pop("configuration_id"), body["configuration"].pop("configuration_id"))
        self.assertEqual(workflow["holdings"][0].pop("datum"), workflow["datums"][0].pop("id"))
        workflow_id = workflow.pop("workflow_id")
        for key in ("admission", "save", "completion", "surface"):
            self.assertEqual(sample[key].pop("workflowId"), workflow_id)
        policy = sample["delivery"]["projectPolicy"]
        for key, value in policy.items():
            self.assertEqual(body["configuration"].pop(key), value)
        self.assertEqual(sample["delivery"]["configuration"].pop("workConfigurations"), [["blue", policy]])
        fixture = json.loads(path.read_text())
        self.assertEqual(fixture, sample)
