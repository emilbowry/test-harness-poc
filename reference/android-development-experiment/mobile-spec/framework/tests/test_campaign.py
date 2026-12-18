"""Mutation evidence requires a distinct, independently rejected observation."""
from copy import deepcopy
import hashlib
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from engine import campaign, verifier


def probe(value, *holds):
    return {"value": value, "holds": list(holds)}


def fixture():
    return [{
        "name": "choose", "laws": ["1.2", "1.3"], "properties": {"fixed example": True},
        "coverage": "one input", "domain": "int", "codomain": "int",
        "cases": [{"id": "small", "input": 1, "allowed": [probe(0, True, True), probe(1, True, True)],
                   "probes": [probe(-1, False, True), probe(2, True, False)]}],
    }]


class ModelTests(unittest.TestCase):
    def setUp(self):
        self.base = fixture()
        self.variant = deepcopy(self.base)
        self.row = self.variant[0]["cases"][0]

    def compare(self):
        return campaign.compare_models(self.base, self.variant)

    def test_uncertified_diagnostic_cannot_replace_the_frozen_projection(self):
        self.row["input"] = 2
        with patch.object(campaign.model, "extract", return_value=(self.variant, set())), \
             self.assertRaisesRegex(ValueError, "differs from the certified"):
            campaign.probe_baseline(None, {}, self.base, Path("unused"))

    def test_failed_proof_requires_a_fixed_counterexample(self):
        cfg = {"probeModule": "Observations"}
        for altered in (False, True):
            self.row["probes"][0]["holds"] = [altered, True]
            error = campaign.model.ProofError("uniqueness unresolved")
            with patch.object(campaign.model, "extract", side_effect=[error, (self.variant, set())]):
                outcome = campaign.spec_trial(None, cfg, {"module": "Choice"}, "edit", self.base,
                                              Path("unused"), self.base)
            self.assertEqual(outcome["status"], "detected" if altered else "inconclusive")
            if altered:
                self.assertEqual(outcome["value"], -1)

    def test_permission_and_probe_order_do_not_change_the_verdict(self):
        self.row["allowed"].reverse()
        self.row["probes"].reverse()
        for plan in [self.base, self.variant]:
            verifier.inspect(plan, {"1.2", "1.3"}, {"choose": 1})
            for value in (-1, 0, 1, 2):
                score = verifier.verify(plan, [{"id": "choose/small", "actual": value}])
                self.assertEqual(score["mismatches"], int(value not in (0, 1)))
        self.assertEqual(self.compare()["status"], "survived")

    def test_different_answers_alone_do_not_detect_a_fault(self):
        self.row["allowed"] = [probe(9, True, True)]
        self.assertNotEqual(self.compare()["status"], "detected")

    def test_different_reason_for_rejection_is_not_a_counterexample(self):
        self.row["probes"][0]["holds"] = [False, False]
        self.assertNotEqual(self.compare()["status"], "detected")

    def test_newly_permitted_probe_discriminates(self):
        self.row["probes"][0]["holds"] = [True, True]
        outcome = self.compare()
        self.assertEqual((outcome["status"], outcome["value"]), ("detected", -1))

    def test_rejected_projection_is_not_a_counterexample(self):
        for projection in (None, [None]):
            result = campaign.compare_models([], projection)
            self.assertEqual(result["status"], "inconclusive")

    def test_fixed_example_rejects_mutation(self):
        self.variant[0]["properties"]["fixed example"] = False
        self.assertEqual(self.compare()["status"], "detected")

    def test_no_credit_if_stimuli_move(self):
        self.variant[0]["properties"]["fixed example"] = False
        self.row["input"] = 2
        self.assertEqual(self.compare()["status"], "inconclusive")

    def test_changed_probe_is_not_evidence_but_an_independent_rejection_is(self):
        self.row["probes"][1]["value"] = 3
        self.assertEqual(self.compare()["status"], "inconclusive")
        self.variant[0]["properties"]["fixed example"] = False
        self.assertEqual(self.compare()["property"], "fixed example")

    def test_predicate_replays_the_original_values_even_if_mutated_probes_move(self):
        self.base[0]["oracle"] = self.variant[0]["oracle"] = "predicate"
        self.row["probes"][1]["value"] = 3
        with patch.object(verifier, "evaluate",
                          return_value=[[True, True], [True, True], [False, True], [True, True]]) as check:
            result = campaign.compare_models(self.base, self.variant, Path("candidate"))
        self.assertEqual([value for _, value, _ in check.call_args.args[1]], [0, 1, -1, 2])
        self.assertEqual((result["status"], result["value"]), ("detected", 2))

    def test_properties_detected_before_out_of_range_mutant_probe(self):
        # Reproduces safe-integer overflow (e.g. 2^53) where an independent control
        # already falsifies the mutant before probe codomain validation runs.
        self.row["allowed"] = [probe(2**53, True, True)]
        self.variant[0]["properties"]["fixed example"] = False
        result = self.compare()
        self.assertEqual((result["status"], result["property"]), ("detected", "fixed example"))

    def test_diagnostic_valid_flag_and_witness_violation_detect_faults(self):
        # Law mutation reflected in valid=False on fixed baseline allowed value.
        self.row["allowed"][0]["valid"] = False
        self.assertEqual(self.compare()["status"], "detected")
        # Weakening s.valid reflected in valid=True on a baseline-rejected probe (even if holds stays False).
        self.setUp()
        self.row["probes"][0]["valid"] = True
        self.assertEqual((self.compare()["status"], self.compare()["value"]), ("detected", -1))
        # Witness mutation emitting a novel value rejected by unchanged laws.
        self.setUp()
        self.row["allowed"] = [{"value": 9, "holds": [True, False], "valid": False}]
        result = self.compare()
        self.assertEqual((result["status"], result["value"]), ("detected", 9))

    def test_ill_typed_fstar_proof_error_classified_invalid(self):
        from engine import model
        self.assertTrue(model.is_ill_typed_proof_error("Policy: * Error 19: Subtyping check failed; expected type Prims.nat"))
        self.assertTrue(model.is_ill_typed_proof_error("Policy: * Error 12: Expected expression of type int"))
        self.assertFalse(model.is_ill_typed_proof_error("Suite: * Error 19 at Suite.fst(40,2): assertion failed"))


class ReplayTests(unittest.TestCase):
    def test_bad_batch_replays_against_the_clean_observer_too(self):
        plan = fixture()
        plan[0]["cases"] = [{"id": str(i), "input": 0, "allowed": [probe(i, True, True)]}
                            for i in (1, 2)]
        with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
            base, mutant = (Path(temp) / name for name in ("base", "mutant"))
            base.mkdir()
            mutant.mkdir()
            runner = """
                let raw = "";
                for await (const chunk of process.stdin) raw += chunk;
                const batch = JSON.parse(raw);
                %s
                console.log(JSON.stringify(batch.map(({id}, i) => ({ id, actual: i + 1 }))));
            """
            (base / "consumer.mjs").write_text(runner % "")
            path = mutant / "consumer.mjs"
            path.write_text(runner % "if (batch.length > 1) throw new Error('batch failure');")
            self.assertEqual(verifier.execute(plan, base / "consumer.mjs", "javascript", base)["mismatches"], 0)
            # Case 2 starts from a fresh process and returns 1 on *both* programs.
            with self.assertRaisesRegex(ValueError, "batch failure"):
                campaign.discriminate(plan, path, mutant, base)
            path.write_text(path.read_text().replace("i + 1", "i + 9"))
            result = campaign.discriminate(plan, path, mutant, base)
            self.assertEqual(result["counterexample"]["id"], "choose/1")
            self.assertTrue(result["counterexample"]["isolatedReplay"])
            self.assertEqual(result["counterexample"]["cleanObservation"], 1)

    def test_deterministic_single_case_crash_on_clean_passing_case_is_detected(self):
        plan = fixture()
        plan[0]["cases"] = [{"id": "ok", "input": 0, "allowed": [probe(1, True, True)]}]
        with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
            base, mutant = (Path(temp) / name for name in ("base", "mutant"))
            base.mkdir()
            mutant.mkdir()
            (base / "consumer.mjs").write_text(
                'console.log(JSON.stringify([{id:"choose/ok", actual: 1}]));\n'
            )
            (mutant / "consumer.mjs").write_text('throw new TypeError("boom in mutant");\n')
            result = campaign.discriminate(plan, mutant / "consumer.mjs", mutant, base)
            self.assertEqual(result["failureIds"], ["choose/ok"])
            self.assertTrue(result["counterexample"]["crash"])
            self.assertIn("boom in mutant", result["counterexample"]["error"])

    def test_mutations_cjs_helpers_closure_excludes_uncalled_sibling_exports(self):
        import subprocess
        with TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as temp:
            src = Path(temp) / "sample.ts"
            src.write_text(
                "function usedHelper(x: number): number { return x + 1; }\n"
                "export function target(x: number): number { return usedHelper(x) > 0 ? 1 : 0; }\n"
                "export function unrelatedSibling(x: number): number { return x - 10; }\n"
            )
            script = Path(campaign.__file__).with_name("mutations.cjs")
            out = json.loads(subprocess.check_output(["node", str(script), str(src), "target", "--helpers"], timeout=30))
            lines = {e["line"] for e in out}
            self.assertIn(1, lines)
            self.assertIn(2, lines)
            self.assertNotIn(3, lines)


class ScopeTests(unittest.TestCase):
    def test_a_preexisting_failure_is_never_a_kill(self):
        baseline = {"observations": {"old": 0, "choose/small": 1}, "failureIds": ["old"]}
        mutant = {"observations": {"old": -1, "choose/small": 1}, "failureIds": ["old"],
                  "counterexample": {"id": "old"}, "sha256": "changed"}
        self.assertEqual(campaign.production_verdict(mutant, baseline, fixture())["status"], "survived")
        mutant["failureIds"].append("choose/small")
        mutant["observations"]["choose/small"] = 2
        verdict = campaign.production_verdict(mutant, baseline, fixture())
        self.assertEqual(verdict["status"], "detected")
        self.assertEqual(verdict["counterexample"]["id"], "choose/small")

    def test_adapter_mapping_is_scoped_and_cannot_cover_an_unbound_operation(self):
        site = {"file": "service/server.ts", "export": "accept", "operations": ["left"]}
        self.config["targets"]["node"] = {
            "adapter": "Bindings.mjs", "extraSources": ["service"],
            "bindings": {n: {"file": "Bindings.mjs", "export": n} for n in ("left", "right")},
            "mutations": [site]}
        def scope():
            return campaign._scope(self.config, {"node": self.root}, [])
        self.assertEqual(scope()["unselectedExports"], {"node": {"right": "right"}})
        for bad in (["unknown"], ["left", "left"], [], "left"):
            site["operations"] = bad
            with self.assertRaisesRegex(ValueError, "operation mapping"):
                scope()
        site.update(file="Bindings.mjs", operations=["left"])
        with self.assertRaisesRegex(ValueError, "staged production"):
            scope()

    def setUp(self):
        tmp = TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.config = {"targets": {"node": {"bindings": {"choose": {"export": "selectValue"}}}},
                       "modules": ["First", "Second"], "specMutations": []}
        self.baseline = {"operations": {"choose": {"undecidedLaws": []}}, "unexercisedTargets": []}
        for module in self.config["modules"]:
            (self.root / (module + ".fst")).write_text("0")
        self.edit = {"line": 1, "column": 1, "before": "0", "after": "1", "source": "1",
                     "operator": "increment"}

    def assess(self, discovered=(), outcomes=()):
        with patch.object(campaign.spec_mutations, "discover", side_effect=discovered), \
                patch.object(campaign, "spec_trial", side_effect=outcomes):
            return campaign.assess([], set(), self.root, self.config, {"node": self.root},
                                   {}, self.root, self.baseline)

    def test_no_scope_is_not_adequate(self):
        result = self.assess()
        self.assertFalse(result["adequate"])
        self.assertEqual(result["gaps"], [{"reason": "no mutation scope selected"}])
        self.assertEqual(result["scope"]["unselectedExports"], {"node": {"choose": "selectValue"}})

    def test_declared_scope_only(self):
        self.config["specMutations"].append({"module": "First", "layer": "law", "definition": "l"})
        result = self.assess([[self.edit]], [{"status": "detected"}])
        self.assertFalse(result["adequate"])
        self.assertEqual(result["scope"]["unselectedSpecificationLayers"], ["production", "vocabulary", "witness"])
        self.assertEqual(result["scope"]["selected"][0]["trialIds"], [result["trials"][0]["id"]])

    def test_export_names_are_scoped_to_their_file(self):
        self.config["targets"]["node"] = {
            "bindings": {"one": {"file": "a.mjs", "export": "select"},
                         "two": {"file": "b.mjs", "export": "select"}},
            "mutations": [{"file": "a.mjs", "export": "select"}],
        }
        scope = campaign._scope(self.config, {"node": self.root}, [])
        self.assertEqual(scope["unselectedExports"], {"node": {"two": "select"}})

    def test_missing_or_invalid_sites_are_not_covered_by_other_detections(self):
        for module in self.config["modules"]:
            self.config["specMutations"].append({"module": module, "layer": "law", "definition": "l"})
        for sites, reason in [([], "no eligible sites"), ([self.edit], "no valid mutation")]:
            with self.subTest(reason=reason):
                result = self.assess([[self.edit], sites], [{"status": "detected"},
                                                            campaign.packages.CompilationError("invalid")])
                self.assertFalse(result["adequate"])
                self.assertEqual([(g["module"], g["reason"]) for g in result["gaps"]], [("Second", reason)])


class ReviewTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.proof = self.root / "Proof.fst"
        self.proof.write_bytes(b"model")
        self.trial = {"id": "a" * 24, "sourceDigest": "b" * 64, "status": "survived",
                      "layer": "production", "target": "node"}
        self.baseline = {"projectionDigest": "c" * 64, "targets": {"node": {"bindingDigest": "d" * 64}}}
        self.review = {"id": self.trial["id"], "sourceDigest": self.trial["sourceDigest"],
                       "bindingDigest": "d" * 64, "classification": "conditional-equivalence",
                       "reasoning": "Same result for every reachable case.",
                       "assumptions": ["Small integers only."],
                       "evidence": {"Proof.fst": hashlib.sha256(self.proof.read_bytes()).hexdigest()}}

    def apply(self, *reviews):
        value = {"projectionDigest": "c" * 64, "reviews": list(reviews)}
        (self.root / "reviews.json").write_text(json.dumps(value))
        campaign.apply_reviews(self.root, self.baseline, [self.trial])

    def test_record_review_without_detection_or_proof_credit(self):
        self.apply(self.review)
        self.assertEqual(self.trial["status"], "reviewed-equivalent")
        self.assertEqual(self.trial["review"], self.review)

    def test_stale_or_unsupported_review_fails(self):
        for key, value in [("id", "1"*24), ("sourceDigest", "2"*64), ("bindingDigest", "3"*64),
                           ("assumptions", []), ("reasoning", ""), ("classification", "detected"),
                           ("evidence", {}), ("evidence", {"../Proof.fst": "4"*64})]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.apply({**self.review, key: value})
        with self.assertRaises(ValueError):
            self.apply(self.review, self.review)
        self.proof.write_bytes(b"edited")
        with self.assertRaises(ValueError):
            self.apply(self.review)

    def test_unresolved_or_changed_scope_cannot_be_waived(self):
        for status in ("invalid", "inconclusive", "detected", "proven-equivalent"):
            self.trial["status"] = status
            with self.subTest(status=status), self.assertRaises(ValueError):
                self.apply(self.review)
        self.trial["status"] = "survived"
        self.baseline["projectionDigest"] = "e"*64
        with self.assertRaises(ValueError):
            self.apply(self.review)


if __name__ == "__main__":
    unittest.main()
