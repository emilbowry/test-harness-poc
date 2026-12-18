"""Checks on the real worker projection and the checkpoint boundary."""
import json
from types import SimpleNamespace
import unittest

import artifacts
import checkpoint
from engine import model, run


class WorkerTests(unittest.TestCase):
    def test_active_requirement_ids_in_catalogue_and_native_tests(self):
        tree = artifacts.DEST / "worker"
        rows = {case["case"]: case for case in checkpoint.catalogue("worker")}
        self.assertEqual(len(rows), 219 + 35 + 30)
        self.assertIn("configuration/pool-before-address", rows)
        for host in ("present-empty-host", "missing-host"):
            self.assertIn("1.3.8", rows["configuration/" + host]["requirements"])
            self.assertNotIn("1.3.9", rows["configuration/" + host]["requirements"])
        self.assertNotIn("1.1.22", rows["settings/initialize"]["requirements"])
        files = {}
        for op in json.loads((tree / "plan.json").read_text()):
            for row in op["cases"]:
                key = op["name"] + "/" + row["id"]
                entry = rows[key]
                self.assertEqual(entry["requirements"], row["active"])
                for target, relative in entry["targets"].items():
                    path = (tree / target / relative).resolve()
                    self.assertTrue(path.is_relative_to(tree / "Tests"))
                    if path not in files:
                        files[path] = path.read_text()
                    self.assertIn('"' + entry["id"] + " EARS " + ", ".join(row["active"]) + '"', files[path])

    def test_settings_covers_exactly_the_offered_transitions(self):
        plan = json.loads((artifacts.DEST / "worker/plan.json").read_text())
        settings = next(op for op in plan if op["name"] == "settings")
        # Every setup prefix must itself be an observed history from a fresh workspace.
        states = {}
        for row in settings["cases"]:
            history = tuple((event["action"], event["value"]) for event in row["input"]["history"])
            self.assertNotIn(history, states)
            states[history] = row["allowed"][0]["value"]["state"]
        self.assertIn((), states)
        fields = {"canaryChanged": "canaryEnabled", "offersCostsChanged": "offersCosts",
                  "showsProjectSelectionChanged": "showsProjectSelection",
                  "showsCompletedWorkflowsChanged": "showsCompletedWorkflows",
                  "includesOnlineCompletedWorkflowsChanged": "includesOnlineCompletedWorkflows"}
        def key(state):
            return tuple(sorted(state.items()))
        edges = {(key(states[path[:-1]]), path[-1]) for path in states if path}
        required = set()
        for state in states.values():
            if state["isConfirmingSignOut"]:
                actions = {("signOutConfirmed", None), ("signOutCancelled", None)}
            else:
                actions = {(name, not state[field]) for name, field in fields.items()
                           if field == "canaryEnabled" or state["canaryEnabled"]}
                if not state["isSigningOut"]:
                    actions.add(("signOutTapped", None))
            required.update((key(state), action) for action in actions)
        self.assertEqual(len({key(s) for s in states.values()}), 54)
        self.assertEqual(len(edges), 218)
        self.assertEqual(edges, required)

    def test_historical_exceptions_require_the_exact_observation(self):
        revision = "b" * 40
        exception = dict(reason="historical input", revision=revision, count=1, digest=model.digest({"x": False}))
        target = dict(expectedFail=exception)
        def check(values, revision=revision):
            return run.classify_failures(target, dict(revision=revision, mismatches=len(values),
                                                    observations=values, failureIds=list(values)))
        self.assertTrue(check({"x": False}))
        for values in [{}, {"x": 0}, {"y": False}, {"x": False, "y": True}]:
            self.assertFalse(check(values))
        with self.assertRaisesRegex(ValueError, "unpinned"):
            check({"x": False}, "c" * 40)
        self.assertFalse(run.classify_failures({}, dict(mismatches=1)))

    def test_explicit_selection_cannot_bypass_infrastructure_or_scope(self):
        args = SimpleNamespace(target=None, regime="pre-commit", suite=None, test_class=None, infra=False,
                               check_declarations=False)
        suites = {name: (None, {**cfg, "requirements": ["1"]}) for name, cfg in [
            ("ordinary", {}), ("device", dict(testClass="device", requires="infra", regime="nightly")),
            ("disabled", dict(inScope=False))]}
        self.assertEqual(checkpoint.selection(args, suites), ["ordinary"])
        args.suite = ["device"]
        args.regime = "nightly"
        with self.assertRaisesRegex(ValueError, "excluded"):
            checkpoint.selection(args, suites)
        args.infra = True
        self.assertEqual(checkpoint.selection(args, suites), ["device"])
        args.suite = ["disabled"]
        with self.assertRaisesRegex(ValueError, "Disabled"):
            checkpoint.selection(args, suites)
