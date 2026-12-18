"""An independent Swift package exercises the public native boundary."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from engine import swift, verifier
from engine.swift import generate


def signature(domain, codomain):
    return {"domain": domain, "codomain": codomain}


def binding(symbol, **options):
    return {"module": "Numbers", "export": symbol, "package": "Numbers", **options}


def write_cases(plan, bindings, dest):
    swift.materialize({op["name"]: signature(op["domain"], op["codomain"]) for op in plan}, bindings, dest)
    return swift.tests(plan, dest, "example")


def choose():
    domain = {"record": {"label": "string", "condition": "bool"}}
    text = 'line\n"β" \\(notCode)\x00'
    return [{**signature(domain, "string"), "name": "choose", "laws": ["3.2", "3.3"], "oracle": "exact",
             "cases": [{"id": name, "input": {"label": text, "condition": condition},
                        "allowed": [{"value": text if condition else ""}]}
                       for name, condition in [("on/yes", True), ("on-yes", False)]]}]


CHOICE = {"choose": binding("choose", arguments=["condition", "label"])}


def fixture(work):
    package = work / "packages/Numbers"
    source = package / "Sources/Numbers"
    source.mkdir(parents=True)
    (package / "Package.swift").write_text("""// swift-tools-version: 6.2
import PackageDescription
let package = Package(
    name: "Numbers",
    products: [.library(name: "Numbers", targets: ["Numbers"])],
    targets: [.target(name: "Numbers")]
)
""")
    (source / "Numbers.swift").write_text("""
public func reversedRows(_ rows: [[Int]]) -> [[Int]] { Array(rows.reversed()) }
public func choose(include: Bool, text: String) -> String { include ? text : "" }
public func aboveZero(_ value: Int) -> Bool { value > 0 }
public func next(_ value: Int) -> Int { value + 1 }
enum ExampleError: Error { case rejected }
public func increment(_ value: Int) throws -> Int {
    guard value >= 0 else { throw ExampleError.rejected }
    return value + 1
}
""")


class SwiftBindingTests(unittest.TestCase):
    def test_ordered_action_sequence(self):
        self.assertEqual(swift._construct(["offline", "online", "online"], ".case", {}),
                         "[.offline, .online, .online]")

    def test_materializes_discoverable_tests_before_implementation(self):
        with tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as path:
            root = Path(path)
            plan = choose()
            dest = root / "first"
            catalog = write_cases(plan, CHOICE, dest)
            file = "Tests/OperationTests/Cases.swift"
            self.assertEqual(catalog, [
                {"id": "example/choose/" + key, "case": "choose/" + key, "suite": "example",
                 "requirements": ["3.2", "3.3"], "law": "choose", "file": file}
                for key in ("on/yes", "on-yes")])
            source = (dest / file).read_text()
            self.assertIn('@Test("example/choose/on/yes EARS 3.2, 3.3")', source)
            self.assertEqual(source.count("@Test("), 2)
            self.assertIn("`Numbers`.`choose`", source)
            self.assertNotIn("notCode", (dest / "Sources/Observer/main.swift").read_text())
            self.assertIn('../packages/Numbers', (dest / "Package.swift").read_text())
            self.assertFalse((root / "packages").exists())
            write_cases(plan, CHOICE, root / "again")
            for file in dest.rglob("*"):
                if file.is_file():
                    self.assertEqual(file.read_bytes(), (root / "again" / file.relative_to(dest)).read_bytes())
            with self.assertRaisesRegex(ValueError, "predicate"):
                swift.tests([{**plan[0], "oracle": "predicate"}], dest, "example")
            (root / "again/bindings.json").write_text(json.dumps({
                "choose": binding("renamed", arguments=["condition", "label"])}))
            with self.assertRaisesRegex(ValueError, "same bindings"):
                swift.tests(plan, root / "again", "example")
            plan[0]["cases"][1]["id"] = "on/yes"
            with self.assertRaisesRegex(ValueError, "duplicate"):
                swift.tests(plan, dest, "example")

    def test_unsupported(self):
        # All of these fail before invoking the compiler, even off macOS.
        with tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as path:
            work = Path(path)
            fixture(work)
            for domain, target in [
                ("null", binding("next")),
                ({"record": {"x": "int"}, "optional": ["x"]}, binding("next", arguments=["x"])),
                ({"record": {"x": "int"}}, binding("next", arguments=["x", "x"])),
                ("int", binding("next", package="../Numbers")),
                ("int", binding("next()")),
                ("int", binding("next", expected=42)),
            ]:
                with self.subTest(domain=domain, binding=target), self.assertRaises(ValueError):
                    generate({"a": signature(domain, "int")}, {"a": target}, work)


@unittest.skipUnless(Path("/usr/bin/xcrun").exists(), "macOS Xcode backend")
class SwiftNativeTests(unittest.TestCase):
    def test_literal_destination_is_mutable_without_touching_fixture_strings(self):
        with tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as path:
            work = Path(path)
            source = work / "Destination.swift"
            source.write_text('let caption = "https://example.invalid/info"\n'
                              'let url = URL(string: "https://example.invalid/help")\n')
            edits = swift.mutations(source, work)
            self.assertEqual([(e["operator"], e["line"], e["after"]) for e in edits],
                             [("destination-path", 2, "https://example.invalid/helpchanged")])

    def test_persistent_package_returns_observations_on_success_and_failure(self):
        with tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as path:
            work = Path(path)
            rows = {"array": {"array": "int"}}
            plan = choose() + [
                {**signature(rows, rows), "name": "rows", "laws": ["9.1"],
                 "cases": [{"id": "reverse", "input": [[1], []], "allowed": [{"value": [[], [1]]}]}]},
                {**signature("int", "int"), "name": "increment", "laws": ["9.2"],
                 "cases": [{"id": "one", "input": 0, "allowed": [{"value": 2}, {"value": 1}]}]},
            ]
            bindings = {**CHOICE, "rows": binding("reversedRows"), "increment": binding("increment")}
            write_cases(plan, bindings, work / "snapshot")
            client = work / "swift-client"
            shutil.copytree(work / "snapshot", client)
            fixture(work)
            observed, status = swift.execute_tests(work)
            self.assertEqual(status, 0)
            self.assertEqual(verifier.verify(plan, observed)["mismatches"], 0)
            plan[-1]["cases"][0]["allowed"].pop()
            swift.tests(plan, client, "example")
            observed, status = swift.execute_tests(work)
            self.assertEqual(status, 1)
            self.assertEqual(verifier.verify(plan, observed)["mismatches"], 1)
            plan[-1]["cases"][0]["input"] = -1
            swift.tests(plan, client, "example")
            with self.assertRaisesRegex(ValueError, "incomplete"):
                swift.execute_tests(work)


@unittest.skipUnless(Path("/usr/bin/xcrun").exists(), "macOS Xcode backend")
class SwiftExecutionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        cls.addClassCleanup(temp.cleanup)
        work = Path(temp.name)
        fixture(work)
        rows = {"array": {"array": "int"}}
        cls.runner = generate({
            "rows": signature(rows, rows),
            "select": signature({"record": {"value": "string", "include": "bool"}}, "string"),
            "positive": signature("int", "bool"),
            "next": signature("int", "int"),
            "throws": signature("int", "int"),
        }, {
            "rows": binding("reversedRows"),
            "select": binding("choose", arguments=["include", "value"]),
            "positive": binding("aboveZero"),
            "next": binding("next"),
            "throws": binding("increment"),
        }, work)

    def invoke(self, requests):
        return subprocess.run([self.runner], input=json.dumps(requests), text=True,
                              capture_output=True, timeout=10)

    def test_static_calls_and_round_trip(self):
        actual = self.invoke([
            {"id": "first", "operation": "rows", "input": [[0, 0], [], [-1, 0]]},
            {"id": "second", "operation": "select", "input": {"value": "a\nβ", "include": True}},
            {"id": "third", "operation": "positive", "input": 0},
        ])
        self.assertEqual(actual.returncode, 0, actual.stderr)
        self.assertEqual(json.loads(actual.stdout), [
            {"id": "first", "actual": [[-1, 0], [], [0, 0]]},
            {"id": "second", "actual": "a\nβ"},
            {"id": "third", "actual": False},
        ])

    def test_malformed_wire_values_fail_closed(self):
        for op, value in [
            ("rows", [[2**53]]), ("rows", [[True]]), ("next", 2**53 - 1),
            ("select", {"value": "x", "include": 0}),
            ("select", {"value": "x", "include": True, "unknown": 1}),
            ("missing", 1), ("throws", -1),
        ]:
            with self.subTest(operation=op, value=value):
                result = self.invoke([{"id": "case-10", "operation": op, "input": value}])
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")
                self.assertIn("case-10", result.stderr)

    def test_duplicate_input_ids_and_extra_fields(self):
        row = {"id": "first", "operation": "next", "input": 0}
        for rows in [[row, row], [{**row, "expected": 1}]]:
            with self.subTest(rows=rows):
                result = self.invoke(rows)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")

    def test_static_return_type_mismatch(self):
        with tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"]) as path:
            work = Path(path)
            fixture(work)
            with self.assertRaisesRegex(ValueError, "error:"):
                generate({"a": signature("int", "string")}, {"a": binding("next")}, work)


if __name__ == "__main__":
    unittest.main()
