"""Discovery tests use independent packages. Mutated sources never replace the input."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


DISCOVER = Path(__file__).resolve().parents[1] / "engine/mutations.cjs"


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.source = self.root / "example.ts"

    def invoke(self, *scope):
        return subprocess.run(["node", DISCOVER, self.source, *scope], text=True,
                              capture_output=True, timeout=30, cwd=self.root)

    def discover(self, code, *scope):
        self.source.write_bytes(code.encode())
        run = self.invoke(*scope)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(self.source.read_bytes(), code.encode())
        edits = json.loads(run.stdout)
        lines = code.splitlines(keepends=True)
        for item in edits:
            self.assertEqual(set(item), {"operator", "line", "column", "before", "after", "source"})
            line = item["line"] - 1
            start = sum(map(len, lines[:line])) + item["column"] - 1
            end = start + len(item["before"])
            self.assertEqual(code[start:end], item["before"])
            self.assertNotEqual(item["before"], item["after"])
            self.assertEqual(code[:start] + item["after"] + code[end:], item["source"])
        return edits

    def test_single_site_and_export_scope(self):
        code = ('\ufeff/* 🔢 */ const clip = (a: number) => a < 12 ? -4 : 0;\r\n'
                'export { clip as limit };\r\n'
                'export type Mode = 1 | 2;\r\n'
                'export const ignore = () => true;\r\n'
                'throw Error("discovery cannot execute this module");\r\n')
        edits = self.discover(code, "limit")
        self.assertEqual([e["before"] for e in edits], ["<", "12", "12", "-4", "-4", "0", "0"])
        self.assertEqual(edits, self.discover(code, "limit"))
        self.assertEqual(len(self.discover(code)), len(edits) + 1)
        for name in ["Mode", "notExported"]:
            run = self.invoke(name)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn("Missing local runtime export", run.stderr)

    def test_typed_structure_and_recheck(self):
        (self.root / "tsconfig.json").write_text(json.dumps({
            "compilerOptions": {
                "target": "ES2022", "strict": True, "noEmit": True, "skipLibCheck": True,
                "paths": {"@inputs": ["./inputs"]},
            },
        }))
        (self.root / "inputs.ts").write_text(
            "export type Cell = Readonly<{width: number, height: number, label: string, mark?: number}>;"
        )
        edits = self.discover("""
import type { Cell } from "@inputs";
export function layout(items: readonly Cell[]) {
    const counts = new Map<string,number>();
    for (const cell of items) {
        if (cell.mark === undefined) continue;
        counts.set(cell.label, cell.mark);
    }
    return Math.max(...items.map(cell => cell.width).sort()) + counts.size;
}
""")
        operators = {e["operator"] for e in edits}
        self.assertTrue({"omit-first", "omit-order", "omit-write", "peer-field", "accumulate-write",
                         "truthiness", "relation", "arithmetic", "extremum"} <= operators)
        self.assertEqual([(e["before"], e["after"]) for e in edits if e["operator"] == "peer-field"],
                         [("mark", "width"), ("mark", "width"), ("width", "height")])
        for i, edit in enumerate(edits):
            (self.root / f'mutant{i}.ts').write_text(edit["source"])
        # Both inverting the guard and checking a different field break
        # narrowing. The campaign must give rejected edits no detection credit.
        invalid = {f"mutant{i}.ts" for i, e in enumerate(edits)
                   if e["operator"] == "relation" or "if (cell.width ===" in e["source"]}
        result = subprocess.run(["tsc", "--pretty", "false"], cwd=self.root,
                                capture_output=True, text=True, timeout=30)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual({s.split("(")[0] for s in result.stdout.splitlines() if "error TS" in s},
                         invalid, result.stdout)

    def test_shadowed_methods_and_non_runtime_syntax(self):
        edits = self.discover("""
type Gate = {open: boolean, token: string, privateNumber: 7};
declare const store: {set: (k: string, v: number) => void};
export function allowed(g: Gate, Math: {min: (n:number) => number}) {
    // if (g.open === true) return 7
    store.set(g.token, Math.min(g.privateNumber));
    if (g.open) return "a > 7";
    return g.open && !g.open;
}
""")
        self.assertEqual([e["operator"] for e in edits], ["negate-guard", "connective", "omit-not"])

    def test_plain_js_builtins(self):
        self.source = self.root / "example.mjs"
        edits = self.discover("export function rank(score) { return Math.round(score / 7); }", "rank")
        self.assertEqual([(e["operator"], e["after"]) for e in edits],
                         [("omit-unary", "(score / 7)"), ("decrement", "6"), ("increment", "8")])

    def test_helpers_flag_follows_transitive_call_graph_only(self):
        code = (
            "function leaf(n: number) { return n + 1; }\n"
            "const mid = (n: number) => leaf(n) > 0;\n"
            "export function target(n: number) { return mid(n); }\n"
            "function deadHelper(n: number) { return n - 9; }\n"
            "export function sibling(n: number) { return deadHelper(n) < 0; }\n"
        )
        edits = self.discover(code, "target", "--helpers")
        self.assertEqual({e["line"] for e in edits}, {1, 2})

    def test_invalid_source_rejects_discovery(self):
        self.source.write_text("export const broken = ;")
        result = self.invoke()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
