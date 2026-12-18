"""Check extensional equality for a first-order unary F* definition."""
import re
import subprocess

from .model import require


def compare(proof, directory, scope):
    # Import the actual baseline and mutated definition in separate namespaces.
    # A renamed module can share transparent type aliases with the original.
    module, fn, domain = scope["module"], scope["definition"], scope["equivalenceDomain"]
    require(re.fullmatch(r"\w+(?:\.\w+)*", domain) and re.fullmatch(r"[a-z]\w*", fn),
            "Invalid equivalence binding")
    original = (proof / (module + ".fst")).read_text()
    other = re.sub(r"(?m)^module\s+" + re.escape(module) + r"\s*$",
                   "module Variant", original, count=1)
    # proof here is the *mutated* proof directory. Supply the pristine original
    # from the suite to the renamed module, never a hand-written replacement.
    require(other != original, "Cannot identify source module")
    clean = (directory / (module + ".fst")).read_text()
    renamed = re.sub(r"(?m)^module\s+" + re.escape(module) + r"\s*$", "module Variant", clean, count=1)
    require(renamed != other, "The equivalence comparison needs two different inputs")
    statement = f"let equal (x:{domain}) : Lemma ({module}.{fn} x == Variant.{fn} x) = ()"
    for name, body in [("Variant", renamed), ("Comparison", "module Comparison\n" + statement + "\n")]:
        path = proof / f"{name}.fst"
        require(not path.exists(), "Reserved equivalence module name")
        path.write_text(body)
        run = subprocess.run(["fstar.exe", "--cache_checked_modules", "--cache_dir", ".checked", path.name],
                             cwd=proof, timeout=90, text=True, capture_output=True)
        if run.returncode:
            return {"equivalenceUnresolved": (run.stdout + run.stderr)[:450]}
    return {"status": "proven-equivalent", "proof": statement}
