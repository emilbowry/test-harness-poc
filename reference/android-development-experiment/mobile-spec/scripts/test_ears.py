"""Regression tests for the EARS parser, cross-file tree and rendered index."""
import json
from pathlib import Path
import tempfile
import unittest

if __package__:
    from .ears import check
else:
    from ears import check


class RequirementsTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name)
        self.output = self.root / "out"
        self.index = self.root / "INDEX.md"
        for number in [*range(1, 11), "1.1", "1.2", "1.3"]:
            self.write(str(number), f"- {number}. The client shall start.")

    def write(self, number, body):
        path = self.root / "requirements"
        parts = number.split(".")
        for n in range(1, len(parts) + 1):
            path /= "requirement-" + ".".join(parts[:n])
        path.mkdir(parents=True, exist_ok=True)
        path /= "REQUIREMENT.md"
        path.write_text(f"# Title\n\n<requirements>\n{body}\n</requirements>\n")
        return path

    def test_tree(self):
        prefixes = ["When", "While", "If", "Where"]
        rows = [f"    - 1.1.{n}. {prefix} enabled, the client shall start."
                for n, prefix in enumerate(prefixes, 1)]
        self.write("1.1", "\n".join(["- 1.1. The client shall start.", *rows]))
        result = check(self.root, self.output, update=True)
        self.assertEqual(result["1.1.1"], "When enabled, the client shall start.")
        tree = json.loads((self.output / "requirements.json").read_text())["requirements"]
        self.assertEqual([entry["id"] for entry in tree], [str(n) for n in range(1, 11)])
        leaves = tree[0]["children"][0]["children"]
        self.assertEqual([entry["prefix"] for entry in leaves], prefixes)
        self.assertEqual((leaves[0]["context"], leaves[0]["subject"], leaves[0]["action"]),
                         ("enabled", "client", "start"))
        source = "requirements/requirement-1/requirement-1.1/REQUIREMENT.md"
        self.assertIn(f"        - [1.1.1]({source}#L5) {result['1.1.1']}", self.index.read_text())
        self.assertEqual(check(self.root, self.output), result)

    def test_check_never_repairs_stale_index(self):
        with self.assertRaisesRegex(ValueError, "missing or stale"):
            check(self.root, self.output)
        self.assertFalse(self.index.exists())
        check(self.root, self.output, update=True)
        old = self.index.read_bytes()
        self.write("2", "- 2. The client shall restart.")
        with self.assertRaisesRegex(ValueError, "missing or stale"):
            check(self.root, self.output)
        self.assertEqual(self.index.read_bytes(), old)

    def test_invalid_documents(self):
        base = "- 2. The client shall start."
        child = "    - 2.1. The client shall start."
        second = child.replace("2.1.", "2.2.")
        bad_children = [
            "Unexpected text", child[2:], "\t" + child.lstrip(), "    " + child,
            child.replace("2.1.", "3.1."), child.replace("2.1.", "2.01."),
            second, child + "\n" + child, second + "\n" + child,
        ]
        bad_documents = [
            base.replace("2.", "3."), "", "</requirements>\n<requirements>",
            "- 2. When enabled, client shall start.", "- 2. The client starts.",
            "- 2. The client shall start. Another operation.",
            "- 2. The client shall start and shall stop.", "- 2. The client shall .",
            "- 2. The client shall start",
        ]
        for body in bad_documents + [base + "\n" + line for line in bad_children]:
            with self.subTest(body=body), self.assertRaises(ValueError):
                self.write("2", body)
                check(self.root, self.output, update=True)

    def test_cross_file_structure(self):
        self.write("1", "- 1. The client shall start.\n    - 1.1. The client shall start.")
        with self.assertRaisesRegex(ValueError, "Duplicate rule"):
            check(self.root, self.output, update=True)
        self.write("1", "- 1. The client shall start.")
        self.write("2.1.1", "- 2.1.1. The client shall start.")
        with self.assertRaisesRegex(ValueError, "Missing parent"):
            check(self.root, self.output, update=True)

    def test_extend_without_framework_edits(self):
        self.write("11", "- 11. The system shall start.")
        self.assertIn("11", check(self.root, self.output, update=True))

    def test_missing_sections(self):
        for key in ("1.2", "9"):
            with self.subTest(key=key):
                line = f"- {key}. The client shall start."
                self.write(key, line).unlink()
                with self.assertRaises(ValueError):
                    check(self.root, self.output, update=True)
                self.write(key, line)


if __name__ == "__main__":
    unittest.main()
