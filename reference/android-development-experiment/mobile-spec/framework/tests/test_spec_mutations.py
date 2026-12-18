"""Check mutation sites against F* source and the pinned compiler."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from engine.spec_mutations import discover


class SpecMutationTests(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(scratch.cleanup)
        self.path = Path(scratch.name) / "Sample.fst"

    def edits(self, definition, name="pick"):
        self.path.write_bytes(("module Sample\n" + definition).encode())
        original = self.path.read_bytes().decode()
        edits = discover(self.path, name)
        self.assertEqual(self.path.read_bytes().decode(), original)
        self.assertEqual(edits, discover(self.path, name))
        self.assertEqual(len(edits), len({e["source"] for e in edits}))
        for edit in edits:
            offset = sum(map(len, original.splitlines(True)[:edit["line"] - 1])) + edit["column"] - 1
            stop = offset + len(edit["before"])
            self.assertEqual(edit["before"], original[offset:stop])
            self.assertNotEqual(edit["source"], original)
            self.assertEqual(edit["source"], original[:offset] + edit["after"] + original[stop:])
        return edits

    def test_boundaries(self):
        rows = self.edits("""let other = 77
(* let pick = false *)
let pick
    (x:int{x > 5})
    : bool
  =
  let text = "true 18 = >= 93" in
  let y = (* bracket (* x = 1 *) ø 😀 *) 3 in
  // false && 51
  if x >= y then true else false
let picked = 81
let sibling = let pick = 82 in pick
""".replace("\n", "\r\n"))
        self.assertEqual([(e["before"], e["after"]) for e in rows],
                         [("3", "4"), (">=", ">"), ("true", "false"), ("false", "true")])

    def test_scope_and_ascription(self):
        rows = self.edits("""let pick (xs:list int) =
  match xs with
  | [] -> 0xAF
  | 7::rest -> (2 <: x:int{x < 40})
  | x::_ when x > 8 -> x + 7
  | _ -> -1
""")
        self.assertEqual([e["before"] for e in rows], ["2", ">", "8", "+", "7", "1"])

    def test_unknown_or_ambiguous(self):
        for body in ("let pickMore = true", "let pick = true\nlet pick = false", "let pick = ("):
            with self.subTest(body=body), self.assertRaises(ValueError):
                self.edits(body)
        self.assertEqual(self.edits('let pick = "true 5"'), [])

    def test_boolean_conjunct(self):
        rows = self.edits("let pick (x:bool) = x && not x")
        self.assertEqual([e["before"] for e in rows if e["operator"] == "weaken-conjunct"],
                         ["x", "not x"])
        self.assertEqual([e["before"] for e in rows if e["operator"] == "remove-negation"],
                         ["not"])

    def test_law_edits_compile(self):
        rows = self.edits(r"let pick (a b:int) : prop = a == b /\ ~(b =!= a)")
        self.assertEqual([e["operator"] for e in rows].count("weaken-conjunct"), 2)
        self.assertEqual([e["operator"] for e in rows].count("equality"), 2)
        self.assertEqual([e["operator"] for e in rows].count("connective"), 1)
        self.assertEqual([e["operator"] for e in rows].count("remove-negation"), 1)
        for program in [self.path.read_text(), *(row["source"] for row in rows)]:
            with self.subTest(program=program):
                self.path.write_text(program)
                proc = subprocess.run(["fstar.exe", self.path.name], cwd=self.path.parent, text=True,
                                      capture_output=True, timeout=30)
                self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)


if __name__ == "__main__":
    unittest.main()
