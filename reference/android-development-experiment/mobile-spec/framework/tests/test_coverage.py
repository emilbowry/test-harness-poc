"""Exercise real Node coverage, including the production package and bundle paths."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from engine import coverage, javascript


class CoverageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.source = self.work / "source"
        self.source.mkdir()

    def observe(self, binding, value):
        runner = javascript.generate({"op": {"domain": "bool"}}, {"op": binding}, self.work)
        env = {**os.environ, "NODE_V8_COVERAGE": str(self.work / "coverage")}
        request = [{"id": "case", "operation": "op", "input": value}]
        response = subprocess.check_output(["node", runner], input=json.dumps(request), text=True,
                                           cwd=self.work, env=env, timeout=15)
        return json.loads(response)[0]["actual"]

    def test_public_module_maps_missed_code_and_excludes_generated_scripts(self):
        package = self.source / "pkg with spaces"
        package.mkdir()
        (package / "package.json").write_text(json.dumps(
            {"name": "example", "type": "module", "exports": "./dist/calc.js"}))
        (package / "calc.ts").write_text(
            "export function pick(input: boolean) {\n"
            "  if (input) return 1;\n"
            "  return 2;\n"
            "}\n"
            "export function unused() { return false; }\n")
        subprocess.run(["tsc", "--target", "es2022", "--module", "esnext", "--sourceMap",
                        "--inlineSources", "--outDir", "dist", "calc.ts"], cwd=package,
                       check=True, timeout=60)
        modules = self.work / "node_modules"
        modules.mkdir()
        (modules / "example").symlink_to(package)
        (self.source / "other.cjs").write_text("module.exports = 3")
        self.assertEqual(self.observe({"module": "example", "export": "pick"}, True), 1)
        report = coverage.collect(self.work)
        self.assertEqual(report["functions"], {"covered": 1, "total": 2})
        self.assertEqual(report["blocks"], {"covered": 0, "total": 1})
        self.assertEqual(report["unloadedFiles"], ["other.cjs"])
        self.assertGreater(report["excludedScripts"]["outsideSourceOrDependency"], 0)
        self.assertEqual(list(report["files"]), ["pkg with spaces/dist/calc.js"])
        file = report["files"]["pkg with spaces/dist/calc.js"]
        self.assertEqual(file["sources"], ["pkg with spaces/calc.ts"])
        self.assertEqual(file["lines"], report["lines"])
        self.assertEqual(file["branches"], report["branches"])
        self.assertEqual([line["origin"]["line"] for line in file["lineLocations"]
                          if not line["count"] and "origin" in line], [3])
        self.assertEqual([branch["origin"]["line"] for branch in file["branchLocations"]
                          if not branch["count"]], [3])
        self.assertEqual([(p["kind"], p["function"], p["origin"]["line"])
                          for p in file["uncovered"]], [("block", "pick", 3), ("function", "unused", 5)])
        self.assertNotIn(str(self.work), json.dumps(report))
        (package / "calc.ts").write_text("// stale map")
        changed = coverage.collect(self.work)["files"]["pkg with spaces/dist/calc.js"]
        self.assertEqual(changed["sources"], [])
        self.assertTrue(all("origin" not in p for p in changed["uncovered"]))

    def test_bundle_and_utf16_positions(self):
        code = 'var text = "🌿"; var API = { pick(x) { return x; } };\r\nfunction unused() { return 2; }\r\n'
        (self.source / "bundle.js").write_bytes(code.encode())
        self.assertTrue(self.observe({"file": "bundle.js", "export": "pick", "global": "API"}, True))
        result = coverage.collect(self.work)
        self.assertEqual(result["functions"], {"covered": 1, "total": 2})
        self.assertEqual(result["blocks"]["total"], 0)
        self.assertEqual(result["lines"], {"covered": 1, "total": 2})
        self.assertEqual(result["branches"], {"covered": 2, "total": 2})
        miss, = result["files"]["bundle.js"]["uncovered"]
        self.assertEqual((miss["line"], miss["column"]), (2, 1))
        self.assertNotIn("origin", miss)

    def test_dynamic_import_and_exclusion_of_external_dependency(self):
        (self.source / "entry.mjs").write_text(
            'export async function pick(x) { return (await import("./other.mjs")).f(x) }')
        (self.source / "other.mjs").write_text(
            'import {helper} from "../node_modules/pkg/mod.mjs"; export const f = x => helper(x)')
        external = self.work / "node_modules/pkg"
        external.mkdir(parents=True)
        (external / "mod.mjs").write_text("export const helper = x => x")
        self.assertTrue(self.observe({"file": "entry.mjs", "export": "pick"}, True))
        report = coverage.collect(self.work)
        self.assertEqual(set(report["files"]), {"entry.mjs", "other.mjs"})
        self.assertEqual(report["functions"], {"covered": 2, "total": 2})

    def test_line_hits_and_branch_counts_match_native_node_lcov(self):
        (self.source / "logic.mjs").write_text(
            "/* comment */\nexport function pick(x) {\n  if (x) return 7;\n  return 10;\n}\n\n"
            "export function unused() { return 3; }\n")
        (self.work / "smoke.test.mjs").write_text('import {pick} from "./source/logic.mjs"; pick(true);')
        output = subprocess.check_output(
            ["node", "--test", "--experimental-test-coverage", "--test-reporter=lcov",
             "--test-coverage-include=source/**", "smoke.test.mjs"],
            cwd=self.work, text=True, env={**os.environ, "NODE_V8_COVERAGE": str(self.work / "coverage")},
            timeout=15)
        native = output.splitlines()
        report = coverage.collect(self.work)
        file = report["files"]["logic.mjs"]
        for metric, key in (("lines", "L"), ("branches", "BR"), ("functions", "FN")):
            self.assertIn(f"{key}F:{report[metric]['total']}", native)
            self.assertIn(f"{key}H:{report[metric]['covered']}", native)
        self.assertEqual([f"DA:{p['line']},{p['count']}" for p in file["lineLocations"]],
                         [s for s in native if s.startswith("DA:")])
        self.assertEqual([(p["reportedLine"], p["count"]) for p in file["branchLocations"]],
                         [(int(s[5:].split(",")[0]), int(s.split(",")[-1]))
                          for s in native if s.startswith("BRDA:")])
        self.assertEqual(file["blockRanges"], [
            {key: span[key] for key in ("startOffset", "endOffset", "count")}
            for span in file["branchLocations"] if span["kind"] == "block"])
        # A partial-line miss (the unused function after 'export') cannot
        # zero a full generated line, but it must remain an uncovered function.
        self.assertEqual(report["lines"], {"covered": 6, "total": 7})
        self.assertEqual(report["branches"], {"covered": 2, "total": 3})
        self.assertEqual(report["functions"], {"covered": 1, "total": 2})

    def test_generated_node_tests_count_only_the_observer_target(self):
        (self.source / "logic.mjs").write_text("export const toggle = x => !x;")
        plan = [{"name": "toggle", "domain": "bool", "codomain": "bool", "laws": ["1.1"],
                 "cases": [{"id": "on", "input": True, "allowed": [{"value": False}]}]}]
        javascript.generate({"toggle": plan[0]}, {"toggle": {"file": "logic.mjs", "export": "toggle"}}, self.work)
        javascript.tests(plan, self.work, "switch")
        with patch.dict(os.environ, NODE_V8_COVERAGE=str(self.work / "coverage")):
            rows, status = javascript.execute_tests(self.work)
        self.assertEqual((rows, status), ([{"id": "toggle/on", "actual": False}], 0))
        report = coverage.collect(self.work)
        self.assertEqual(list(report["files"]), ["logic.mjs"])
        self.assertEqual(report["functions"], {"covered": 1, "total": 1})

    def test_restart_unions_line_hits_without_duplicating_functions_or_counting_the_adapter(self):
        (self.source / "adapter.mjs").write_text('export {pick} from "./choose.mjs"')
        (self.source / "choose.mjs").write_text(
            "export function pick(x) {\n  if (x) return 7;\n  return 10;\n}\n")
        binding = {"file": "adapter.mjs", "export": "pick"}
        self.assertEqual(self.observe(binding, True), 7)
        runner = self.work / "consumer.mjs"
        request = [{"id": "next", "operation": "op", "input": False}]
        env = {**os.environ, "NODE_V8_COVERAGE": str(self.work / "coverage")}
        other = subprocess.check_output(["node", runner], input=json.dumps(request), text=True,
                                        cwd=self.work, env=env, timeout=15)
        self.assertEqual(json.loads(other)[0]["actual"], 10)
        report = coverage.collect(self.work, {"adapter.mjs"})
        self.assertEqual(list(report["files"]), ["choose.mjs"])
        self.assertEqual(report["files"]["choose.mjs"]["profiles"], 2)
        self.assertEqual(report["functions"], {"covered": 1, "total": 1})
        self.assertEqual(report["lines"], {"covered": 4, "total": 4})
        self.assertEqual(report["unloadedFiles"], [])

    def test_distinct_module_instances_and_typescript_loader_trailer(self):
        (self.source / "fn.ts").write_text("export function pick(x: boolean) { return x; }\n")
        (self.source / "adapter.mjs").write_text(
            'import {pick as first} from "./fn.ts?instance=one";\n'
            'import {pick as second} from "./fn.ts?instance=two";\n'
            'export function both(x) { return first(x) && second(x) }')
        self.assertTrue(self.observe({"file": "adapter.mjs", "export": "both"}, True))
        report = coverage.collect(self.work, {"adapter.mjs"})
        self.assertEqual(report["files"]["fn.ts"]["profiles"], 2)
        self.assertEqual(report["functions"], {"covered": 1, "total": 1})
        self.assertEqual(report["lines"], {"covered": 1, "total": 1})

    def test_missing_or_ambiguous_profiles_never_succeed(self):
        with self.assertRaisesRegex(ValueError, "No V8 coverage"):
            coverage.collect(self.work)
        (self.source / "fn.cjs").write_text("module.exports = x => x;")
        self.observe({"file": "fn.cjs", "export": "default"}, False)
        profile = next((self.work / "coverage").glob("*.json"))
        (profile.parent / "another.json").write_bytes(profile.read_bytes())
        with self.assertRaisesRegex(ValueError, "multiple V8 profiles"):
            coverage.collect(self.work)


if __name__ == "__main__":
    unittest.main()
