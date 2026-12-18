"""The generated JavaScript consumer must work with only Node and built artefacts."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from engine import verifier
from engine.javascript import execute_tests, generate, materialize, stage, tests, validate


class JavaScriptTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.source = self.work / "source"
        self.source.mkdir()
        self.node = shutil.which("node")

    def runner(self, bindings, domains=None):
        # Argument names are checked against the independent input domain.
        # The adapter cannot run a compiler or serialise an oracle or a type.
        operations = {op: {"domain": (domains or {}).get(op), "codomain": object()}
                      for op in bindings}
        with patch.dict(os.environ, {"PATH": "", "NODE_PATH": ""}):
            return generate(operations, bindings, self.work)

    def observe(self, runner, rows, *, failure=None):
        data = rows if isinstance(rows, str) else json.dumps([
            {"operation": op, "id": str(i), "input": value} for i, (op, value) in enumerate(rows)
        ])
        result = subprocess.run([self.node, runner], env={"PATH": "", "NODE_PATH": ""},
                                input=data, text=True, capture_output=True, timeout=8)
        if failure:
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(failure, result.stderr)
            self.assertFalse(result.stdout)
            return
        self.assertEqual(result.returncode, 0, result.stderr)
        observations = json.loads(result.stdout)
        self.assertEqual([r["id"] for r in observations], [str(i) for i in range(len(rows))])
        return [r["actual"] for r in observations]

    def test_bare_esm_file_default_cjs_and_nested_method(self):
        mod = self.work / "node_modules/@example/transform"
        mod.mkdir(parents=True)
        (mod / "package.json").write_text(json.dumps({
            "name": "@example/transform", "type": "module", "exports": "./index.js"
        }))
        (mod / "index.js").write_text("""
          import {add} from './offset.mjs';
          export const nested = { offset: 10, async execute(x, y) {
            return { item: { answer: add(x - y, this.offset) } };
          }};
        """)
        (mod / "offset.mjs").write_text("export const add = (x, y) => x + y;")
        (self.source / "source.mjs").write_text("export default async x => (await import('./sub.mjs')).flip(x);")
        (self.source / "sub.mjs").write_text("export const flip = x => !x;")
        (self.source / "source.cjs").write_text("module.exports = { bias: 3, method(x) { return this.bias + x } };")
        runner = self.runner({
            "a": {"module": "@example/transform", "export": ["nested", "execute"],
                  "arguments": ["left", "right"], "observe": ["item", "answer"]},
            "b": {"file": "source.mjs", "export": "default"},
            "c": {"file": "source.cjs", "export": "method"},
        }, {"a": {"record": {"left": "int", "right": "int"}}})
        self.assertEqual(self.observe(runner, [("a", {"right": 2, "left": 5}), ("b", True), ("c", 9)]),
                         [13, False, 12])

    def test_generate_visible_calls_without_target_then_run_with_node_alone(self):
        key = 'a"); throw 0; //'
        operations = {
            "arithmetic.minus": {"domain": {"record": {key: "int", "b": "int"}}, "codomain": object()},
            "copy": {"domain": "int", "codomain": object()},
        }
        bindings = {
            "arithmetic.minus": {"file": "api.mjs", "export": "subtract", "arguments": ["b", key]},
            "copy": {"module": "public-api", "export": "echo"},
        }
        generated = self.work / "generated"
        consumer = materialize(operations, bindings, generated)
        self.assertIn(f'call_subtract(field(input, "b"), field(input, {json.dumps(key)}))',
                      consumer.read_text())
        self.assertIn("call_echo(input)", consumer.read_text())
        self.assertEqual(json.loads((generated / "bindings.json").read_text()), bindings)
        repeated = self.work / "repeated"
        materialize(operations, dict(reversed(bindings.items())), repeated)
        for file in generated.iterdir():
            self.assertEqual(file.read_bytes(), (repeated / file.name).read_bytes())

        shutil.copytree(generated, self.work, dirs_exist_ok=True)
        with self.assertRaisesRegex(ValueError, "staged JavaScript file"):
            validate(operations, bindings, self.work)
        (self.source / "api.mjs").write_text("export const subtract = (x, y) => x - y;")
        with self.assertRaisesRegex(ValueError, "not staged"):
            validate(operations, bindings, self.work)
        module = self.work / "node_modules/public-api"
        module.mkdir(parents=True)
        (module / "package.json").write_text('{"name":"public-api","exports":"./api.mjs"}')
        (module / "api.mjs").write_text("export const echo = x => x;")
        validate(operations, bindings, self.work)
        self.assertEqual(self.observe(self.work / "consumer.mjs",
                                      [("arithmetic.minus", {key: 2, "b": 11}), ("copy", 4)]), [9, 4])

    def test_native_cases_are_discoverable_and_selectable_without_generator(self):
        (self.source / "plain.mjs").write_text("""
          import { appendFileSync } from "node:fs";
          export function echo(value) {
            if (process.env.NATIVE_OBSERVATIONS) throw new Error("capture leaked");
            appendFileSync("calls.txt", process.pid + ":" + typeof value + "\\n");
            return value;
          }
        """)
        self.runner({"copy": {"file": "plain.mjs", "export": "echo"}})
        data = {"__proto__": [1, "don't", "\\", "`${notCode}"], "n": None}
        missing = {"$": "undefined"}
        rows = [{"id": "no/value", "input": missing, "allowed": [{"value": 4}, {"value": missing}]},
                {"id": "object", "input": data, "allowed": [{"value": data}]}]
        plan = [{"name": "copy", "cases": rows, "laws": ["4.1", "4.2"]}]
        catalog = tests(plan, self.work, "example")
        self.assertEqual(catalog, [{"id": "example/copy/" + row["id"], "law": "copy",
                                    "suite": "example", "case": "copy/" + row["id"],
                                    "requirements": ["4.1", "4.2"]} for row in rows])
        source = (self.work / "cases.test.mjs").read_text()
        self.assertIn('test("example/copy/no/value EARS 4.1, 4.2"', source)
        with patch.dict(os.environ, {"NODE_V8_COVERAGE": str(self.work / "coverage")}):
            observed, status = execute_tests(self.work)
        self.assertEqual(status, 0)
        self.assertEqual(observed, [{"id": "copy/" + r["id"], "actual": r["input"]} for r in rows])
        self.assertTrue(any("plain.mjs" in path.read_text()
                            for path in (self.work / "coverage").glob("*.json")))
        calls = self.work / "calls.txt"
        entries = [line.split(":") for line in calls.read_text().splitlines()]
        self.assertEqual([kind for pid, kind in entries], ["undefined", "object"])
        self.assertEqual(len({pid for pid, kind in entries}), 1)
        calls.unlink()
        selected = subprocess.run([self.node, "--test", "--test-name-pattern=copy/object", "cases.test.mjs"],
                                  cwd=self.work, env={"PATH": ""}, capture_output=True, text=True, timeout=10)
        self.assertEqual(selected.returncode, 0, selected.stdout + selected.stderr)
        self.assertIn("example/copy/object EARS 4.1, 4.2", selected.stdout)
        self.assertNotIn("copy/no/value", selected.stdout)
        self.assertEqual([line.split(":")[1] for line in calls.read_text().splitlines()], ["object"])

    def test_native_failure_is_a_verdict_only_for_a_complete_observation_batch(self):
        module = self.source / "api.mjs"
        module.write_text("export const observed = x => x;")
        self.runner({"read": {"file": "api.mjs", "export": "observed"}})
        plan = [{"name": "read", "laws": ["1.2.3"], "codomain": "int",
                 "cases": [{"id": str(i), "input": i, "allowed": [{"value": 0}]} for i in (1, 0)]}]
        tests(plan, self.work, "suite")
        observed, status = execute_tests(self.work)
        self.assertEqual(status, 1)
        self.assertEqual(verifier.verify(plan, observed)["mismatches"], 1)
        # An additional test runner error must not hide behind the same exit code.
        native = self.work / "cases.test.mjs"
        original = native.read_text()
        native.write_text(original + 'test("unexpected", () => { throw Error("unrelated"); });')
        with self.assertRaisesRegex(ValueError, "assertions"):
            execute_tests(self.work)
        native.write_text(original)
        module.write_text("export const observed = x => { throw new Error('unavailable'); };")
        with self.assertRaisesRegex(ValueError, "unavailable"):
            execute_tests(self.work)
        native.write_text("process.exit(0);")
        with self.assertRaises(ValueError):
            execute_tests(self.work)
        with self.assertRaisesRegex(ValueError, "predicate"):
            tests([{**plan[0], "oracle": "predicate"}], self.work, "suite")

    def test_host_runtime_requires_named_synchronous_public_exports(self):
        signature = {"op": {"domain": "int"}}
        for binding in [{"file": "plain.mjs", "export": "read"},
                        {"module": "sample", "export": ["nested", "method"]},
                        {"module": "sample", "export": "read", "outcome": True},
                        {"module": "sample", "export": "f);evil()"}]:
            with self.subTest(binding=binding), self.assertRaises(ValueError):
                materialize(signature, {"op": binding}, self.work, runtime="quickjs-ng")
        with self.assertRaisesRegex(ValueError, "runtime"):
            materialize(signature, {"op": {"module": "sample", "export": "read"}}, self.work, runtime="other")

    def test_host_engines_invoke_only_the_staged_public_package(self):
        engines = ["quickjs-ng"]
        if Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc").is_file():
            engines.append("javascriptcore")
        for runtime in engines:
            with self.subTest(runtime=runtime):
                generated, work = self.work / "generated" / runtime, self.work / runtime
                package = work / "node_modules" / "sample"
                package.mkdir(parents=True)
                (package / "package.json").write_text('{"name":"sample","exports":"./public.mjs"}')
                module = package / "public.mjs"
                module.write_text("""
                    export function capture(key, data) {
                        if (typeof process !== "undefined") throw Error("unexpected host");
                        const engine = typeof std !== "undefined" ? "quickjs-ng" : "javascriptcore";
                        return {engine, key, data, missing: data[0] === undefined};
                    }
                """)
                data = [{"$": "undefined"}, True, None, 2**53 - 1, {"__proto__": "☃🐝" * 900}]
                items = {"tuple": ["undefined", "bool", "null", "int", {"dictionary": "string"}]}
                fields = {"key": "string", "data": items}
                value = {"key": "✅", "data": data}
                output = {"engine": runtime, "missing": True, **value}
                op = {"name": "inspect", "domain": {"record": fields}, "laws": ["7.1"],
                      "codomain": {"record": {"engine": "string", "missing": "bool", **fields}},
                      "cases": [{"id": "wire", "input": value, "allowed": [{"value": output}]}]}
                operations = {"inspect": op}
                bindings = {"inspect": {"module": "sample", "export": "capture", "arguments": ["key", "data"]}}
                materialize(operations, bindings, generated, runtime=runtime)
                tests([op], generated, "host", runtime=runtime)
                stage(operations, bindings, generated, work, runtime=runtime)
                observed, status = execute_tests(work)
                self.assertEqual(status, 0)
                self.assertEqual(observed[0]["actual"], output)
                for invalid in ["Promise.resolve(0)", "[, 1]", "({get x() { return 1; }})"]:
                    module.write_text("export const capture = () => " + invalid + ";")
                    stage(operations, bindings, generated, work, runtime=runtime)
                    with self.assertRaisesRegex(ValueError, "incomplete"):
                        execute_tests(work)

    def test_positional_arguments_preserve_the_declared_record(self):
        (self.source / "raw.mjs").write_text("export const capture = (...xs) => xs;")
        fields = {"left": "int", "right": "int"}
        base = {"file": "raw.mjs", "export": "capture"}
        for domain, names in [
            ({"record": fields}, []), ({"record": fields}, ["left"]),
            ({"record": fields}, ["left", "left"]),
            ({"record": fields}, ["left", "third"]),
            ({"record": fields, "optional": ["right"]}, ["left", "right"]),
            ({"record": {}, "extra": True}, []), ("int", []), ({"array": "int"}, []),
        ]:
            with self.subTest(domain=domain, names=names), self.assertRaises(ValueError):
                self.runner({"op": {**base, "arguments": names}}, {"op": domain})

        runner = self.runner({
            "two": {**base, "arguments": ["right", "left"]},
            "zero": {**base, "arguments": []}, "whole": base,
        }, {"two": {"record": fields}, "zero": {"record": {}}, "whole": {"record": {}}})
        self.assertEqual(self.observe(runner, [("two", {"left": 3, "right": 7}),
                                               ("zero", {}), ("whole", {})]), [[7, 3], [], [{}]])
        for value in [{"extra": 0}, [], None]:
            self.observe(runner, [("zero", value)], failure="case 0")

    def test_verifier_exposes_a_well_shaped_but_reversed_binding(self):
        (self.source / "order.mjs").write_text("export const before = (x, y) => x < y;")
        domain = {"record": {"left": "int", "right": "int"}}
        plan = [{"name": "before", "domain": domain, "codomain": "bool",
                 "cases": [{"id": "ascending", "input": {"left": 1, "right": 2},
                            "allowed": [{"value": True}]}]}]

        def check(order):
            binding = {"file": "order.mjs", "export": "before", "arguments": order}
            program = self.runner({"before": binding}, {"before": domain})
            return verifier.execute(plan, program, "javascript", self.work)

        self.assertEqual(check(["left", "right"])["mismatches"], 0)
        bad = check(["right", "left"])
        self.assertEqual(bad["mismatches"], 1)
        self.assertEqual(bad["counterexample"]["id"], "before/ascending")
        self.assertIs(bad["counterexample"]["actual"], False)

    def test_native_constants_are_disjoint_and_fresh_for_each_call(self):
        (self.source / "transport.mjs").write_text("""
          export function inspect(fixture, index) {
            fixture.views.push(index);
            return fixture;
          }
        """)
        value = {"record": {"key": "string", "note": "string"}, "optional": ["note"]}
        domain = {"record": {"fixture": value, "index": "int"}}
        binding = {"file": "transport.mjs", "export": "inspect", "arguments": ["fixture", "index"]}
        fixed = {"views": [], "kind": "A", "weights": {"first": 1}}
        runner = self.runner({"op": {**binding, "addFields": {"fixture": fixed}}}, {"op": domain})
        rows = [("op", {"fixture": {"key": "data"}, "index": i}) for i in (1, 2)]
        self.assertEqual(self.observe(runner, rows), [{**fixed, "key": "data", "views": [i]}
                                                       for i in (1, 2)])
        self.observe(runner, [("op", {"fixture": {"key": "data", "views": []}, "index": 1})],
                     failure="case 0")
        for additions in [{"index": fixed}, {"unknown": fixed}, None, {}, {"fixture": []},
                          *({"fixture": arg} for arg in [{"key": "fake"}, {"note": "maybe"},
                             {"bad": 2**53}, {"bad": {"$": "undefined"}}, {"bad": 0.25}])]:
            with self.subTest(additions=additions), self.assertRaises(ValueError):
                self.runner({"op": {**binding, "addFields": additions}}, {"op": domain})

    def test_missing_esm_export_cannot_bind_to_an_unrelated_default_method(self):
        (self.source / "raw.mjs").write_text("export default { f: () => 1 };")
        runner = self.runner({"op": {"file": "raw.mjs", "export": "f"}})
        self.observe(runner, [("op", 0)], failure="missing")
        runner = self.runner({"op": {"file": "raw.mjs", "export": ["default", "f"]}})
        self.assertEqual(self.observe(runner, [("op", 0)]), [1])

    def test_vm_global_receiver_and_outcome(self):
        (self.source / "bundle.js").write_text("""
          var API = (() => ({
            counter: 0,
            async run(x) {
              if (x < 0) throw new RangeError("negative");
              return { item: [x, undefined, { index: ++this.counter }] };
            }
          }))();
        """)
        binding = {"file": "bundle.js", "global": "API", "export": "run", "observe": ["item"]}
        runner = self.runner({"a": binding, "b": {**binding, "outcome": True}})
        self.assertEqual(self.observe(runner, [("a", 0), ("b", -1), ("b", 2)]), [
            [0, {"$": "undefined"}, {"index": 1}],
            {"kind": "throw", "name": "RangeError", "message": "negative"},
            {"kind": "return", "value": [2, {"$": "undefined"}, {"index": 2}]}
        ])

    def test_actual_untyped_values_including_bad_shapes_are_observed(self):
        (self.source / "raw.mjs").write_text("""
          export const f = x => [x, null, undefined, 0, -0, -1.5, NaN, Infinity, -Infinity, 2 ** 53];
          export const show = x => Object.hasOwn(x, "amount") ? String(x.amount) : "absent";
        """)
        runner = self.runner({k: {"file": "raw.mjs", "export": k} for k in ["f", "show"]})
        obj = {"constructor": 1, "__proto__": {"$": "undefined"}, "extra": [True, "x", True]}
        rows = [("show", x) for x in [{}, {"amount": None}, {"amount": {"$": "undefined"}}, {"amount": 0}]]
        rows.append(("f", obj))
        numbers = [{"$": "number", "value": s} for s in ["-1.5", "NaN", "Infinity", "-Infinity", "9007199254740992"]]
        self.assertEqual(self.observe(runner, rows), ["absent", "null", "undefined", "0",
                         [obj, None, {"$": "undefined"}, 0, 0, *numbers]])

    def test_no_lossy_output_or_false_caught_exceptions(self):
        (self.source / "bad.mjs").write_text("""
          export function bad(i) {
            const cyclic = {}; cyclic.self = cyclic;
            if (i === 9) throw "unexpected";
            return [new Date(), 3n, () => 4, Symbol(), { $: "undefined" }, [,,,], cyclic,
                    { get x() { return 3 } }, { [Symbol()]: true }][i];
          }
        """)
        runner = self.runner({"op": {"file": "bad.mjs", "export": "bad", "outcome": True}})
        for n in range(10):
            with self.subTest(n=n):
                self.observe(runner, [("op", n)], failure="case 0")

    def test_reject_bad_protocol_and_unavailable_bindings(self):
        (self.source / "raw.cjs").write_text("module.exports = x => x;")
        binding = {"file": "raw.cjs", "export": "default"}
        runner = self.runner({"op": binding})
        for value in [{"$": "unknown"}, {"$": "undefined", "other": True}, 2**53]:
            with self.subTest(value=value):
                self.observe(runner, [("op", value)], failure="case 0")
        self.observe(runner, [("wrong", 1)], failure="unknown operation")
        self.observe(runner, "[", failure="SyntaxError")
        self.observe(runner, '[{"id":"x","operation":"op","input":0},{"id":"x","operation":"op","input":0}]',
                     failure="duplicate")
        for extra in [{"arguments": ["value"]}, {"observe": ["out"]}, {"export": ["missing"]}]:
            runner = self.runner({"op": {**binding, **extra}}, {"op": {"record": {"value": "int"}}})
            self.observe(runner, [("op", {})], failure="missing")

    def test_no_code_or_path_injection_in_bindings(self):
        (self.source / "ok.mjs").write_text("export const f = x => x;")
        (self.source / "alias.mjs").symlink_to(self.source / "ok.mjs")
        base = {"file": "ok.mjs", "export": "f"}
        for bad in [{"file": "../escape.js"}, {"file": "/tmp/x.js"}, {"file": "alias.mjs"},
                    {"module": "foo"}, {"arguments": ["x", "x"]}, {"observe": "evil()"},
                    {"export": []}, {"expected": "ok"}, {"body": "evil()"}]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.runner({"f": {**base, **bad}})
        for module in ["../bad", "node:fs", "unstaged", "data:text/javascript,x"]:
            with self.subTest(module=module), self.assertRaises(ValueError):
                self.runner({"f": {"module": module, "export": "f"}})
