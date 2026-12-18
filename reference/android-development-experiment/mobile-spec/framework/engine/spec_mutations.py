"""Single-site source mutations for one named top-level F* let binding.

The OCaml helper reads the pinned F* parser's concrete term ranges. Discovery
covers ordinary expression bodies, local lets, explicit calls, branch guards
and results, records, collections and quantified formulas. It skips binder
types, patterns, signatures, quotes, tactics and unsupported syntax. Only
unsuffixed decimal integer literals are eligible. Mutants are candidates until
the verifier checks them in their original context. No source file is edited.
"""
import atexit
from functools import cache
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


BINARY = {}
for family, pairs in {
    "boundary": [("<", "<="), (">", ">=")],
    "equality": [("=", "<>"), ("==", "=!=")],
    "connective": [("&&", "||"), ("/\\", "\\/")],
    "arithmetic": [("+", "-")],
}.items():
    for left, right in pairs:
        BINARY[left] = family, right
        BINARY[right] = family, left


@cache
def _parser() -> Path:
    # Keep the linked parser only for this process. Compile from a copy so
    # ocamlopt writes no .cmi, .cmx or .o alongside the verifier's sources.
    scratch = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
    atexit.register(scratch.cleanup)
    work = Path(scratch.name)
    helper = Path(__file__).with_suffix(".ml")
    shutil.copyfile(helper, work / helper.name)
    process = subprocess.run(["ocamlfind", "ocamlopt", "-package", "fstar.compiler,yojson",
                              "-linkpkg", helper.name, "-o", "discover"], cwd=work,
                             capture_output=True, text=True, timeout=60)
    if process.returncode:
        raise ValueError(f"Cannot compile the F* discovery helper: {process.stderr}")
    return work / "discover"


def _replacement(kind, token, text):
    if kind == "binary":
        return BINARY[token]
    if kind == "boolean":
        return "boolean", "false" if token == "true" else "true"
    if kind == "integer":
        return "increment", str(int(token) + 1)
    if kind == "negation":
        return "remove-negation", " "
    if kind == "conjunct":
        # Ignore the truth value of one conjunct without erasing any nested
        # ascriptions, comments or variable references from the source.
        tautology = "|| true" if token == "&&" else "\\/ True"
        return "weaken-conjunct", f"(({text}) {tautology})"
    raise ValueError(f"Unknown F* site kind {kind}")


def discover(path: Path, name: str) -> list[dict]:
    """Return edits in source order. Coordinates count Unicode code points from 1."""
    path = path.resolve()
    source = path.read_bytes().decode("utf-8")
    process = subprocess.run([_parser(), path, name], capture_output=True, text=True, timeout=30)
    if process.returncode:
        raise ValueError(f"Cannot discover F* sites for {path.name}:{name}: {process.stderr.strip()}")
    if path.read_bytes() != source.encode("utf-8"):
        raise ValueError(f"F* source changed during discovery: {path}")

    starts = [0] + [i + 1 for i, c in enumerate(source) if c == "\n"]
    edits = []
    seen = set()
    for row in process.stdout.splitlines():
        kind, token, line, col, end_line, end_col = json.loads(row)
        if (kind == "binary" and token not in BINARY) or (kind == "integer" and not token.isdecimal()):
            continue
        start, end = starts[line - 1] + col, starts[end_line - 1] + end_col
        # F* can tokenise the leading > separately, returning only the
        # suffix range of this operator. Require the precise original text.
        if kind == "binary" and token in (">", ">="):
            start = end - len(token)
        before = source[start:end]
        if not before or (kind != "conjunct" and before != token):
            raise ValueError(f"F* source range mismatch at {path.name}:{line}:{col + 1}")
        operator, after = _replacement(kind, token, before)
        amended = source[:start] + after + source[end:]
        if amended == source or amended in seen:
            continue
        seen.add(amended)
        edits.append(dict(operator=operator, line=line, column=start - starts[line - 1] + 1,
                          before=before, after=after, source=amended))
    return sorted(edits, key=lambda e: (e["line"], e["column"], e["operator"]))
