"""Exercise a self-contained observer without a language-specific compiler."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from engine.process import generate


ECHO = """#!/usr/bin/env python3
import json
import sys
rows = json.load(sys.stdin)
json.dump([{"id": row["id"], "actual": [row, sys.argv[1:]]} for row in rows], sys.stdout)
"""


class ProcessTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.source = self.work / "source"
        self.source.mkdir()
        self.observer = self.source / "echo.py"
        self.observer.write_text(ECHO)
        self.operations = {"test": {"domain": "int", "codomain": "int"}}
        self.bindings = {"test": {"export": "echo"}}

    def invoke(self, command, rows):
        argv = generate(self.operations, self.bindings, self.work, command)
        return subprocess.run(argv, cwd=self.work, input=json.dumps(rows),
                              text=True, capture_output=True, timeout=10)

    def test_direct_executable(self):
        self.observer.chmod(0o755)
        value = [{"$": "undefined"}, None, False, 0, "α", "α"]
        rows = [{"operation": "test", "id": "a", "input": value}]
        flag = "one argument; exit 17"
        result = self.invoke(["echo.py", flag], rows)
        self.assertEqual(result.returncode, 0, result.stderr)
        # The adapter does no type interpretation or conversion. It only
        # renames the operation. Independent validation belongs to the verifier.
        self.assertEqual(json.loads(result.stdout), [{
            "id": "a", "actual": [{"id": "a", "operation": "echo", "input": value}, [flag]]
        }])

    def test_python_fixture(self):
        fixture = Path(__file__).resolve().parents[1] / "examples/distance/python/observer.py"
        self.observer.write_bytes(fixture.read_bytes())
        self.bindings["test"]["export"] = "gap"
        result = self.invoke(["python3", "echo.py"], [
            {"operation": "test", "id": "a", "input": {"start": 4, "end": -2}},
            {"operation": "test", "id": "b", "input": {"start": 1, "end": 1}},
        ])
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout), [{"id": "a", "actual": 6}, {"id": "b", "actual": 0}])

    def test_refuse_invalid_commands_and_bindings(self):
        (self.source / "alias").symlink_to(self.observer)
        for command in ["echo.py", [], ["python3"], ["python3", "-c", "pass"], ["echo.py"],
                        ["python3", "../bad.py"], ["python3", "alias"], ["/bin/sh", "-c", "true"]]:
            with self.subTest(command=command), self.assertRaises(ValueError):
                generate(self.operations, self.bindings, self.work, command)
        for binding in [{}, {"test": {"export": ""}}, {"test": {"export": "echo", "output": 4}}]:
            with self.subTest(binding=binding), self.assertRaises(ValueError):
                generate(self.operations, binding, self.work, ["python3", "echo.py"])

    def test_refuse_malformed_requests(self):
        row = {"operation": "test", "id": "a", "input": 2}
        for rows in [[row, row], [{**row, "expected": 1}], [{**row, "operation": "unknown"}]]:
            with self.subTest(rows=rows):
                result = self.invoke(["python3", "echo.py"], rows)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")

    def test_relay_target_failure(self):
        self.observer.write_text('raise SystemExit(19)\n')
        result = self.invoke(["python3", "echo.py"], [{"operation": "test", "id": "a", "input": 2}])
        self.assertEqual(result.returncode, 19)
        self.assertEqual(result.stdout, "")
