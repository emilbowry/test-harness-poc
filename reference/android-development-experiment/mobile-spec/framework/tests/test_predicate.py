"""An open predicate needs proof of uniqueness to run from a single positive control."""
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from engine import model, verifier


def plan(mode):
    return [{"name": "answer", "oracle": mode, "coverage": "one integer input",
             "domain": "int", "codomain": "int", "laws": ["1"], "properties": {"anchor": True},
             "cases": [{"id": "a", "input": 4, "allowed": [{"value": 4, "holds": [True]}],
                        "probes": [{"value": 3, "holds": [False]}]}]}]


class RuntimeTests(unittest.TestCase):
    def test_nested_selector_shapes_and_invalid_optional_fields(self):
        for schema in ({"record": {"history": {"array": {"record": {"fixtureId": "int"}}}}},
                       {"record": {"variant": "string"}},
                       {"record": {"id": "string"}, "optional": ["mode"]}):
            with self.subTest(schema=schema), self.assertRaisesRegex(ValueError, "selector|optional"):
                verifier.validate_input_shape(schema)
        verifier.validate_input_shape({"record": {"history": {"array": {"record": {
            "action": "string", "value": "bool"}}}}})

    def test_hidden_mode_cannot_change_oracle_for_same_encoded_input(self):
        projection = plan("finite")
        original = projection[0]["cases"][0]
        projection[0]["cases"].append(dict(original, id="b", allowed=[{"value": 6, "holds": [True]}]))
        with self.assertRaisesRegex(ValueError, "conflicting obligations"):
            verifier.inspect(projection, {"1"}, {"answer": 2})

    def test_exact_table_runs_without_a_compiler(self):
        projection = plan("exact")
        with patch.object(verifier.subprocess, "run", side_effect=AssertionError):
            verifier.inspect(projection, {"1"}, {"answer": 1})
            for value in [4, 5, False, None]:
                result = verifier.verify(projection, [{"id": "answer/a", "actual": value}])
                self.assertEqual(result["mismatches"], int(value != 4))
        projection[0]["cases"][0]["allowed"].append({"value": 5, "holds": [True]})
        with self.assertRaisesRegex(ValueError, "Non-unique"):
            verifier.inspect(projection, {"1"}, {"answer": 1})

    def test_never_treat_open_examples_as_exhaustive(self):
        for mode in ["predicate", "unknown"]:
            with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "driver|Unsupported oracle"):
                verifier.verify(plan(mode), [{"id": "answer/a", "actual": 4}])

    def test_require_one_observation_per_requested_id(self):
        row = {"id": "answer/a", "actual": 4}
        for observations in [[], [row, row], [row, dict(row, id="answer/b")]]:
            with self.subTest(observations=observations), self.assertRaisesRegex(ValueError, "IDs|observation"):
                verifier.verify(plan("exact"), observations)

    def test_reject_misaddressed_lossy_and_malformed_checker_results(self):
        result = ["answer/a", {"value": 4, "holds": [True]}]
        for batch in [[], [result, result], [["answer/b", result[1]]],
                      [["answer/a", {"value": 3, "holds": [True]}]],
                      [["answer/a", {"value": 4, "holds": []}]],
                      [["answer/a", {"value": 4, "holds": [1]}]]]:
            with self.subTest(batch=batch), patch.object(verifier.subprocess, "run") as process:
                process.return_value.returncode = 0
                process.return_value.stdout = model.canonical(batch)
                with self.assertRaises(ValueError):
                    verifier.evaluate("checker", [("answer/a", 4, ["1"])])

    def test_compiled_predicate_must_agree_with_exact_table(self):
        with patch.object(verifier, "evaluate_probes", return_value=[{"value": 5, "holds": [True]}]):
            with self.assertRaisesRegex(ValueError, "table and predicate disagree"):
                verifier.verify(plan("exact"), [{"id": "answer/a", "actual": 5}], checker="checker")

    def test_runtime_distinguishes_possible_and_exercised_transitions(self):
        projection = plan("finite")
        op = projection[0]
        op["partitions"] = {"positive": ["a"], "negative": []}
        op["transitions"] = {"same": ["a"], "greater": ["a"]}
        row = op["cases"][0]
        row["allowed"][0]["transitions"] = ["same"]
        row["allowed"].append({"value": 5, "holds": [True], "transitions": ["greater"]})
        row["probes"][0]["transitions"] = []
        analysis = verifier.inspect(projection, {"1"}, {"answer": 1})["answer"]
        self.assertEqual(analysis["uncoveredPartitions"], ["negative"])
        self.assertEqual(analysis["uncoveredTransitions"], [])
        for value, seen in [(5, "greater"), (4, "same"), (3, None)]:
            result = verifier.verify(projection, [{"id": "answer/a", "actual": value}])
            coverage = result["coverage"]["answer"]
            self.assertEqual(coverage["uncoveredTransitions"], sorted({"same", "greater"} - {seen}))
            self.assertEqual(coverage["partitions"]["positive"], ["a"] if seen else [])
            self.assertEqual(result["mismatches"], int(seen is None))
        op["transitions"]["same"] = []
        with self.assertRaisesRegex(ValueError, "Transition controls disagree"):
            verifier.inspect(projection, {"1"}, {"answer": 1})

    def test_reject_unknown_or_repeated_partition_members(self):
        for hits in [["missing"], ["a", "a"]]:
            projection = plan("exact")
            projection[0]["partitions"] = {"positive": hits}
            with self.subTest(hits=hits), self.assertRaisesRegex(ValueError, "Invalid coverage group"):
                verifier.inspect(projection, {"1"}, {"answer": 1})


@unittest.skipUnless(shutil.which("fstar.exe") and shutil.which("dune"), "requires the specification compiler")
class ExtractedPredicateTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        rules = self.root / "REQUIREMENTS.md"
        rules.write_text("<requirements>\n- 1. The operation shall return at least its input.\n</requirements>\n")
        self.config = {"modules": ["Suite"], "wording": model.ears(rules)[2]}
        self.suite = self.root / "Suite.fst"
        self.prelude = """module Suite
open Conformance
let lower (x v:int) = v >= x
let op : operation int int = {
  name="answer"; coverage="Two inputs"; domain=integer; codomain=integer;
  clauses=[(Ears.r_1, lower)];
  checks=[("independent bounds", lower 4 5 && not (lower 4 3))];
  cases=[exact "a" 4 4 [3;5]; exact "b" 8 8 [7]]
}
"""

    def test_unlisted_answers_and_replay_against_original_typed_input(self):
        self.suite.write_text(self.prelude + """
let scope : measures int int = {
  partitions=[("small", (fun x -> x < 5)); ("negative", (fun x -> x < 0))];
  transitions=[("same", (fun x v -> v = x)); ("greater", (fun x v -> v > x))]
}
let operations : list projection = [project_measured_with scope decode_integer op]
""")
        proof = self.root / "proof"
        projection, leaves = model.extract(self.root, self.config, proof)
        checker = proof / "_build/default/ocaml/driver.exe"
        analysis = verifier.inspect(projection, leaves, {"answer": 2}, checker=checker)["answer"]
        self.assertEqual(analysis["partitions"], {"small": ["a"], "negative": []})
        self.assertEqual(analysis["uncoveredTransitions"], ["greater"])
        observed = [{"id": "answer/b", "actual": 8}, {"id": "answer/a", "actual": 1024}]
        result = verifier.verify(projection, observed, checker=checker)
        self.assertEqual(result["mismatches"], 0)
        self.assertEqual(result["coverage"]["answer"]["transitions"], {"same": ["b"], "greater": ["a"]})
        subset = [dict(projection[0], cases=projection[0]["cases"][1:])]
        for value, decoded in [(5, True), (False, False)]:
            replay = [dict(observed[0], actual=value)]
            failure = verifier.verify(subset, replay, checker=checker)["counterexample"]
            self.assertEqual(failure["decoded"], decoded)
            if decoded:
                self.assertEqual(failure["failedLaws"], ["1"])
        with self.assertRaisesRegex(ValueError, "Unknown predicate"):
            verifier.evaluate(checker, [("answer/missing", 4, ["1"])])

    def test_open_predicate_cannot_supply_a_trivial_uniqueness_proof(self):
        self.suite.write_text(self.prelude + """
let tautology (x v w:int) : Lemma (v == v) = ()
let operations : list projection = [project_exact_with decode_integer op tautology]
""")
        with self.assertRaisesRegex(model.ProofError, "Suite:"):
            model.extract(self.root, self.config, self.root / "proof")

    def test_projected_law_must_exclude_unprobed_invalid_answers(self):
        # The only alternative is x-1. It falsifies lower independently yet
        # x+1 would still be accepted if the implication proof were absent.
        source = self.prelude + """
let spec : specification int int = {
  title="answer"; extent="one"; input=integer; output=integer;
  valid=(fun x v -> v >= x && v <= x); answer=(fun x -> x);
  unique=(fun x v w -> ()); controls=op.checks; fixtures=[("a",4)]
}
let laws : list (clause int int) = [{requirement=Ears.r_1;enabled=(fun _ -> true);
  holds=lower; violate=(fun x _ -> x-1)}]
let operations = [distinguish spec laws (fun x v -> ()) (fun x -> expand_tests laws x (spec.answer x))]
"""
        self.suite.write_text(source)
        with self.assertRaisesRegex(model.ProofError, "Suite:"):
            model.extract(self.root, self.config, self.root / "weak")
        self.suite.write_text(source.replace("holds=lower", "holds=spec.valid"))
        projection, leaves = model.extract(self.root, self.config, self.root / "strong")
        self.assertFalse(verifier.inspect(projection, leaves, {"answer": 1})["answer"]["undecidedLaws"])

    def test_distinguish_rejects_contradictory_off_fixture_guard(self):
        # Off-fixture input x=0 triggers both clauses with contradictory requirements.
        # Forward implication holds vacuously on x=0, so bidirectional consistent must reject it!
        rules = self.root / "REQUIREMENTS.md"
        rules.write_text("<requirements>\n- 1. The operation shall handle zero.\n- 2. The operation shall handle positive.\n</requirements>\n")
        cfg = {"modules": ["Suite"], "wording": model.ears(rules)[2]}
        self.suite.write_text("""module Suite
open Conformance
let spec : specification int int = {
  title="answer"; extent="positive fixture"; input=integer; output=integer;
  valid=(fun x v -> v = (if x = 0 then 0 else 1));
  answer=(fun x -> if x = 0 then 0 else 1);
  unique=(fun x v w -> ());
  controls=[("zero", true)]; fixtures=[("pos", 4)]
}
let laws : list (clause int int) = [
  {requirement=Ears.r_1; enabled=(fun x -> x = 0); holds=(fun _ v -> v = 0); violate=(fun _ _ -> 1)};
  {requirement=Ears.r_2; enabled=(fun x -> x > 0 || true); holds=(fun _ v -> v = 1); violate=(fun _ _ -> 0)}
]
let operations = [distinguish spec laws
  (fun x v -> expand_tests laws x v)
  (fun x -> expand_tests laws x (spec.answer x))]
""")
        with self.assertRaisesRegex(model.ProofError, "Suite:"):
            model.extract(self.root, cfg, self.root / "contradictory")


if __name__ == "__main__":
    unittest.main()
