"""Exercise a throwaway package through its public ESM entry and declarations."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from engine.packages import CompilationError
from engine.typescript import generate


def package(work, declarations, js):
    target = work / "node_modules/@test/sample"
    target.mkdir(parents=True, exist_ok=True)
    (target / "package.json").write_text(json.dumps({
        "name": "@test/sample", "type": "module",
        "exports": {".": {"types": "./public.d.ts", "default": "./public.js"}}
    }))
    (target / "public.d.ts").write_text(declarations)
    (target / "public.js").write_text(js)


def binding(export, **extras):
    return {"module": "@test/sample", "export": export, **extras}


def signature(domain, codomain):
    return {"domain": domain, "codomain": codomain}


class PublicConsumerTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)

    def run_cases(self, runner, rows, *, error=None):
        result = subprocess.run(["node", runner], input=json.dumps(rows), capture_output=True,
                                text=True, timeout=10)
        if error:
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(error, result.stderr)
            self.assertFalse(result.stdout)
        else:
            self.assertEqual(result.returncode, 0, result.stderr)
            return json.loads(result.stdout)

    def test_observe_native_types_and_distinctions(self):
        package(self.work, """
          export function describe(x: Readonly<{amount?: number | null | undefined}>): string;
          export function swap(x: string, y: boolean): Promise<readonly [boolean, string]>;
          export function copy(xs: readonly Item[]): readonly Item[];
          type Item = Readonly<{amount?: number | null | undefined}>;
          export function mark(x: "☃" | 3 | true): "☃" | 3 | true;
        """, """
          export const describe = x => Object.hasOwn(x,'amount') ? String(x.amount) : 'absent';
          export const swap = async (x,y) => [y,x];
          export const copy = xs => xs;
          export const mark = x => x;
        """)
        item = {"record": {"amount": {"oneOf": ["int", "null", "undefined"]}}, "optional": ["amount"]}
        choices = {"oneOf": [{"literal": v} for v in ["☃", 3, True]]}
        ops = {
            "describe": signature(item, "string"),
            "swap": signature({"record": {"first": "string", "second": "bool"}},
                              {"tuple": ["bool", "string"]}),
            "copy": signature({"array": item}, {"array": item}),
            "mark": signature(choices, choices)
        }
        bindings = {name: binding(name) for name in ops}
        bindings["swap"]["arguments"] = ["first", "second"]
        runner = generate(ops, bindings, self.work)
        inputs = [{}, {"amount": {"$": "undefined"}}, {"amount": None}, {"amount": 0}]
        rows = [{"id": str(i), "operation": "describe", "input": v} for i, v in enumerate(inputs)]
        rows += [{"id": "s", "operation": "swap", "input": {"first": "✓", "second": False}},
                 {"id": "c", "operation": "copy", "input": inputs * 2},
                 {"id": "l", "operation": "mark", "input": "☃"}]
        actual = self.run_cases(runner, rows)
        self.assertEqual(actual, [
            {"id": row["id"], "actual": value}
            for row, value in zip(rows, ["absent", "undefined", "null", "0", [False, "✓"], inputs * 2, "☃"], strict=True)
        ])
        for bad in [1, {"unexpected": "x"}, {"amount": False}, {"amount": 1.5}, {"amount": 2**53},
                    {"amount": {"$": "undefined", "extra": 0}}, {"amount": {"$": "other"}}]:
            with self.subTest(bad=bad):
                self.run_cases(runner, [{"id": "bad", "operation": "describe", "input": bad}], error="bad")
        self.run_cases(runner, [rows[0], rows[0]], error="duplicate")
        self.run_cases(runner, [{"id": "a", "operation": "unknown", "input": 0}], error="unknown")

    def test_optional_diagnostic_observes_the_same_native_fixture(self):
        package(self.work, """
          export function resume(specimen: {name: string, setup: readonly [], label: "a"}): string;
        """, """
          export const resume = x => x.name + x.label + x.setup.length;
        """)
        fields = {"name": "string"}
        domain = {"record": {"specimen": {"record": fields}}}
        ops = {"f": signature(domain, "string")}
        mapping = {"specimen": {"setup": [], "label": "a"}}
        adapter = binding("resume", arguments=["specimen"], addFields=mapping)
        runner = generate(ops, {"f": adapter}, self.work)
        rows = [{"id": "1", "operation": "f", "input": {"specimen": {"name": "x"}}}]
        self.assertEqual(self.run_cases(runner, rows), [{"id": "1", "actual": "xa0"}])
        mapping["specimen"]["name"] = "overwrite"
        with self.assertRaises(ValueError):
            generate(ops, {"f": adapter}, self.work)

    def test_dictionary_preserves_data_keys_and_checks_values(self):
        package(self.work, """
          type Dictionary = Readonly<Record<string, number | undefined>>;
          export function copy(x: Dictionary): Dictionary;
          export function emit(x: number): Dictionary;
        """, """
          export function copy(x) {
            if (!Object.hasOwn(x, "__proto__") || !Object.hasOwn(x, "constructor")) {
              throw new Error("key disappeared");
            }
            return x;
          }
          export const emit = n => n === 0 ? {"$": 2} : {"a": false};
        """)
        table = {"dictionary": {"oneOf": ["int", "undefined"]}}
        ops = {"copy": signature(table, table), "emit": signature("int", table)}
        bindings = {key: binding(key) for key in ops}
        runner = generate(ops, bindings, self.work)
        data = {"": 10, "__proto__": 20, "constructor": {"$": "undefined"}, "a.b": -1, "∞": 2}
        self.assertEqual(self.run_cases(runner, [{"id": "yes", "operation": "copy", "input": data}]),
                         [{"id": "yes", "actual": data}])
        for operation, value in [("copy", {**data, "$": 0}), ("copy", {**data, "extra": "bad"}),
                                 ("emit", 0), ("emit", 1)]:
            with self.subTest(value=value):
                self.run_cases(runner, [{"id": "bad-row", "operation": operation, "input": value}],
                               error="bad-row")
        for operation in [signature(table, {"dictionary": "string"}),
                          signature({"dictionary": "string"}, table)]:
            with self.assertRaisesRegex(CompilationError, "TS[0-9]+"):
                generate({"copy": operation}, {"copy": binding("copy")}, self.work)

    def test_signed_zero_and_bad_json(self):
        package(self.work, 'export function flip(x: number): number; export function exact(x: 0): 0;',
                'export const flip = x => Object.is(x, -0) ? 123 : -x; export const exact = flip;')
        ops = {"flip": signature("int", "int"), "exact": signature({"literal": 0}, {"literal": 0})}
        runner = generate(ops, {key: binding(key) for key in ops}, self.work)
        rows = [{"id": key, "operation": key, "input": -0.0} for key in ops]
        self.assertEqual(self.run_cases(runner, rows), [{"id": key, "actual": 0} for key in ops])
        broken = subprocess.run(["node", runner], input="[", text=True, capture_output=True, timeout=10)
        self.assertNotEqual(broken.returncode, 0)
        self.assertIn("SyntaxError", broken.stderr)
        self.assertFalse(broken.stdout)

    def test_reject_malformed_native_values_before_json_can_hide_them(self):
        package(self.work, """
          export function answer(x: number): {xs: readonly number[]};
        """, """
          export function answer(x) {
            if (x === 0) return {xs: [NaN]};
            if (x === 1) return {xs: [] , extra: undefined};
            if (x === 2) return {xs: Array(1)};
            if (x === 3) return {xs: [], [Symbol()]: false};
            if (x === 4) return {xs: [undefined]};
            if (x === 5) throw new Error("unexpected call");
            return {xs: [0]};
          }
        """)
        runner = generate({"f": signature("int", {"record": {"xs": {"array": "int"}}})},
                          {"f": binding("answer")}, self.work)
        for n in range(6):
            with self.subTest(n=n):
                self.run_cases(runner, [{"id": "bad-row", "operation": "f", "input": n}], error="bad-row")

    def test_opt_in_outcome_catches_only_native_errors(self):
        package(self.work, """
          export function query(x: number): Promise<number>;
          export function direct(x: number): number;
        """, """
          export async function query(x) {
            if (x === 1) throw new RangeError("outside range");
            if (x === 2) throw "rejection";
            if (x === 3) return NaN;
            return x;
          }
          export const direct = x => { throw new TypeError("no"); };
        """)
        returned = {"record": {"kind": {"literal": "return"}, "value": "int"}, "optional": []}
        thrown = {"record": {"kind": {"literal": "throw"}, "name": "string", "message": "string"}}
        codomain = {"oneOf": [returned, thrown]}
        ops = {k: signature("int", codomain) for k in ["query", "direct"]}
        bindings = {k: binding(k, outcome=True) for k in ops}
        runner = generate(ops, bindings, self.work)
        rows = [{"id": "yes", "operation": "query", "input": 42},
                {"id": "no", "operation": "query", "input": 1},
                {"id": "sync", "operation": "direct", "input": 1}]
        self.assertEqual(self.run_cases(runner, rows), [
            {"id": "yes", "actual": {"kind": "return", "value": 42}},
            {"id": "no", "actual": {"kind": "throw", "name": "RangeError", "message": "outside range"}},
            {"id": "sync", "actual": {"kind": "throw", "name": "TypeError", "message": "no"}},
        ])
        for value in [2, 3, {"$": "bad"}, "wrong"]:
            with self.subTest(value=value):
                self.run_cases(runner, [{"id": "broken", "operation": "query", "input": value}],
                               error="broken")
        with self.assertRaises(ValueError):
            generate({"f": signature("int", "int")}, {"f": binding("query", outcome=True)}, self.work)
        returned["record"]["value"] = "string"
        with self.assertRaisesRegex(ValueError, "TS[0-9]+"):
            generate(ops, bindings, self.work)

    def test_reject_declaration_mismatches(self):
        package(self.work, """
          export function wrongArgument(x: string): number;
          export function wrongResult(x: number): string;
          export function unchecked(x: number): any;
        """, "export const wrongArgument = x => x;")
        for name in ["wrongArgument", "wrongResult", "unchecked", "missing"]:
            with self.subTest(name=name), self.assertRaisesRegex(CompilationError, "TS[0-9]+"):
                generate({"f": signature("int", "int")}, {"f": binding(name)}, self.work)

    def test_cannot_fall_back_to_an_ambient_package(self):
        package(self.work, "export function read(x: string): string;", "export const read = x => x;")
        nested = self.work / "empty"
        nested.mkdir()
        with self.assertRaisesRegex(ValueError, "staged"):
            generate({"f": signature("string", "string")}, {"f": binding("read")}, nested)

    def test_no_expression_injection_or_argument_suppression(self):
        ops = {"f": signature({"record": {"x": "int", "y": "bool"}}, "int")}
        for bad in [binding("f", expected=0), binding("f", arguments=["x", "x"]),
                    binding("f", arguments=["x"]), binding("f);evil("),
                    {"module": "../internal", "export": "f"}]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                generate(ops, {"f": bad}, self.work)
