"""Translate a reviewed EARS tree and extract the independently authored F* suite."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
COMPILER = ROOT / "compiler"


def require(value, message):
    if not value:
        raise ValueError(message)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)


def digest(value):
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def decode(data):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            require(key not in obj, f"Duplicate JSON key {key!r}")
            obj[key] = value
        return obj
    return json.loads(data, object_pairs_hook=unique,
                      parse_constant=lambda n: require(False, f"Invalid JSON constant {n}"))


def project_rules(nodes, leaves):
    modules = ["module Ears", "open Conformance"]
    wording = {}
    for path, node in nodes.items():
        wording[path] = f"- {path}. {node['sentence']}"
        subject, response, pattern = node["subject"], node["action"], node["prefix"]
        guard = f"{pattern} {json.dumps(node['context'], ensure_ascii=False)}" if pattern else "Always"
        key = "r_" + path.replace(".", "_")
        modules.append(f"let {key} : rule = {{path={json.dumps(path)}; "
                       f"subject={json.dumps(subject, ensure_ascii=False)}; guard={guard}; "
                       f"response={json.dumps(response, ensure_ascii=False)}}}")
    require(wording, "Empty requirements selection")
    return "\n".join(modules) + "\n", leaves, digest(wording)


def ears(source):
    """Standalone examples exercise the same grammar without registering platform rules."""
    from . import requirements
    _, nodes = requirements.assemble(dict(requirements.parse_file(source, source, example=True)))
    return project_rules(nodes, {k for k, n in nodes.items() if not n["children"]})


def selection(suite, config):
    from . import requirements
    if "requirements" not in config:
        require(not suite.resolve().is_relative_to(ROOT.parent / "requirements"),
                "A platform suite must reference the canonical requirements")
        return ears(suite / "REQUIREMENTS.md")
    tree = next((p for p in suite.resolve().parents if p.name == "requirements"), None)
    require(tree is not None, "Suite is outside its requirement tree")
    _, nodes = requirements.read(tree.parent)
    requested = config["requirements"]
    require(isinstance(requested, list) and requested and len(set(requested)) == len(requested),
            "Specify distinct requirement IDs")
    leaves = set()
    for path in requested:
        require(path in nodes, f"Unknown requirement {path}")
        leaves.update(p for p, node in nodes.items()
                      if (p == path or p.startswith(path + ".")) and not node["children"])
    supported = config.get("supports", {})
    for path, proof in supported.items():
        require(path in nodes and not nodes[path]["children"] and path not in leaves
                and proof in (config.get("proofs", []) + config["modules"][:-1]), f"Invalid supporting proof for {path}")
    # Scope is part of the specification, including the text of every ancestor.
    # Only the selected leaves need direct operation clauses.
    scope = leaves | supported.keys()
    ancestors = {".".join(p.split(".")[:i]) for p in scope for i in range(1, p.count(".") + 2)}
    return project_rules({p: n for p, n in nodes.items() if p in ancestors}, leaves)


def module_path(suite, config, name):
    require(re.fullmatch(r"[A-Z]\w*(?:\.[A-Z]\w*)*", name), "Invalid module name")
    imports = config.get("imports", {})
    require(imports.keys() <= (set(config["modules"]) | set(config.get("proofs", []))) - {"Suite"},
            "Invalid module import")
    path = (suite / imports.get(name, name + ".fst")).resolve()
    if name in imports:
        root = next((p for p in suite.resolve().parents if p.name == "requirements"), None)
        require(root and path.is_relative_to(root) and path.name in (name + ".fst", name.split(".")[-1].upper() + ".fst"),
                f"Import outside the specification or mismatched module {name}")
    return path


class ProofError(ValueError):
    pass


_STDLIB_REFINEMENT = re.compile(
    r"expected type Prims\.(?:nat|pos)|FStar\.List\.Tot\.Base\.(?:index|nth)|"
    r"FStar\.Seq\.Base\.index|division by zero|Syntax error|Expected expression of type|"
    r"Identifier not found|Constructor .* not found|Incompatible version",
    re.I,
)


def is_ill_typed_proof_error(message):
    """Distinguish syntax/type/stdlib-safety errors from broken specification theorems."""
    if not isinstance(message, str):
        return False
    if "Error 19" not in message and "Error 276" not in message and "Error " in message:
        return True
    return bool(_STDLIB_REFINEMENT.search(message))


def _diagnostic_conformance(source):
    """Build a mutation-only diagnostic Conformance.fst that preserves valid/holds without rejecting."""
    marker = "(* Diagnostic overlay marker *)"
    require(marker not in source, "Unexpected diagnostic marker")
    patched = source.replace(
        "  if single op then project_measured_active scope select op else rejected",
        "  project_measured_active scope select op",
    ).replace(
        "  if single op then project_measured scope op else rejected",
        "  project_measured scope op",
    ).replace(
        '  if single op then checked_projection_active "exact" scope (Some select) decode op else rejected',
        '  checked_projection_active "exact" scope (Some select) decode op',
    ).replace(
        '  if single op then checked_projection "exact" scope decode op else rejected',
        '  checked_projection "exact" scope decode op',
    )
    old_dist = """  let cases = L.map (fun (key,x) ->
    let v : b = s.answer x in
    exact #a #b key x v (L.map (fun (c:clause a b) -> c.violate x v) (active x))) s.fixtures in
  let op : operation a b = {
    name=s.title; coverage=s.extent; domain=s.input; codomain=s.output;
    clauses=clause_tests laws; checks=s.controls; cases
  } in
  let sound (x:a) (v:b) : Lemma (requires (accepts op x v)) (ensures (s.valid x v)) =
    complete x v in
  let equivalent_rev (x:a) (v:b) : Lemma (requires (s.valid x v)) (ensures (accepts op x v)) =
    s.unique x v (s.answer x);
    consistent x in
  let select x = L.map (fun c -> c.requirement) (active x) in
  let distinct_paths = L.noRepeats (L.map (fun (c:clause a b) -> c.requirement.path) laws) in
  let non_empty_active = L.for_all (fun (c:obligation a b) -> Cons? (active c.stimulus)) cases in
  let isolated (law:clause a b) (c:obligation a b) =
    let x = c.stimulus in
    law.enabled x &&
    (let v = law.violate x c.first in
     not (s.valid x v) && L.for_all (fun other ->
       enabled_test other x v = (other.requirement.path <> law.requirement.path)) laws) in
  let probes_fail (c:obligation a b) =
    let x = c.stimulus in
    L.for_all (fun law ->
      let v = law.violate x c.first in
      not (s.valid x v) && not (enabled_test law x v)) (active x) in
  let necessary = L.for_all (fun law -> L.existsb (isolated law) cases) laws in
  if distinct_paths && non_empty_active && single op && L.for_all probes_fail cases && necessary
  then Projected (describe_active op unmeasured "finite" (Some select)) []
  else rejected"""
    new_dist = """  let cases = L.map (fun (key,x) ->
    let v : b = s.answer x in
    exact #a #b key x v (L.map (fun (c:clause a b) -> c.violate x v) laws)) s.fixtures in
  let op : operation a b = {
    name=s.title; coverage=s.extent; domain=s.input; codomain=s.output;
    clauses=clause_tests laws; checks=s.controls; cases
  } in
  let select x = L.map (fun c -> c.requirement) (active x) in
  let eval_probe (x:a) (v:b) : json =
    JObj [("value",op.codomain.encode v);
          ("holds",arr (fun (_,law) -> JBool (law x v)) op.clauses);
          ("valid",JBool (s.valid x v))] in
  let emit (c:obligation a b) =
    JObj [("active",arr (fun (r:rule) -> JStr r.path) (select c.stimulus));
          ("id",JStr c.label);("input",op.domain.encode c.stimulus);
          ("allowed",arr (eval_probe c.stimulus) (c.first::c.also));
          ("probes",arr (eval_probe c.stimulus) c.alternatives)] in
  Projected (JObj [
    ("name",JStr op.name);("coverage",JStr op.coverage);("oracle",JStr "finite");
    ("domain",op.domain.shape);("codomain",op.codomain.shape);
    ("laws",arr (fun (r,_) -> JStr r.path) op.clauses);
    ("properties",JObj (L.map (fun (key,value) -> (key,JBool value)) op.checks));
    ("cases",arr emit op.cases)]) []"""
    require(old_dist in patched, "Conformance.fst distinguish layout drifted")
    return patched.replace(old_dist, new_dist, 1)


def extract(suite, config, work, edit=None, *, probe=False, prefix=None, diagnostic=False):
    require(not diagnostic or edit is not None, "Diagnostic extraction applies only to spec mutations")
    grammar, leaves, wording = selection(suite, config)
    require(config["wording"] == wording, f"EARS wording changed. Review against laws. Digest {wording}")
    names = config["modules"]
    require(names and names[-1] == "Suite" and len(names) == len(set(names)) and
            all(re.fullmatch(r"[A-Z]\w*(?:\.[A-Z]\w*)*", m)
                and m not in ("Ears", "Conformance") for m in names), "Invalid module order")
    if probe:
        module = config["probeModule"]
        require(module in names[:-1], "Probes must precede certification")
        names = names[:names.index(module) + 1] + ["Suite"]
        require(not edit or edit[0] in names[:-1], "Edit outside the probe dependency chain")
    work.mkdir()
    (work / ".checked").mkdir()
    out = work / "ocaml"
    out.mkdir()
    for path in ("driver.ml", "dune", "dune-project", "Conformance.fst"):
        shutil.copy(COMPILER / path, out if path in ("dune", "driver.ml") else work)
    if diagnostic:
        (work / "Conformance.fst").write_text(_diagnostic_conformance((work / "Conformance.fst").read_text()))
    (work / "Ears.fst").write_text(grammar)
    for name in names:
        if probe and name == "Suite":
            text = f"module Suite\nlet operations = {module}.operations\n"
        else:
            text = edit[1] if edit and edit[0] == name else module_path(suite, config, name).read_text()
        require(not re.search(r"\b(admit|assume|admit_smt_queries|assume_strictly_positive)\b|"
                              r"#(push|set|reset)-options|--lax|--unsafe", text),
                f"Unsupported proof escape or solver override in {name}")
        require(re.search(r"^module\s+" + re.escape(name) + r"\s*$", text, re.M),
                f"Incorrect module name {name}")
        (work / (name + ".fst")).write_text(text)
    modules = ["Conformance", "Ears", *names]
    # Only a mutation inside this run may share the already verified, byte
    # identical prefix. Recheck the edited module and every successor. Fresh
    # generation and independent reproduction always start from empty caches.
    if edit and prefix is not None and not diagnostic:
        while modules and modules[0] != edit[0]:
            name = modules[0]
            file = name + ".fst"
            ml = name.replace(".", "_") + ".ml"
            checked = prefix / ".checked" / (file + ".checked")
            emitted = prefix / "ocaml" / ml
            if not checked.is_file() or not emitted.is_file():
                break
            require((prefix / file).read_bytes() == (work / file).read_bytes(),
                    f"Baseline changed before mutation in {name}")
            shutil.copy(checked, work / ".checked")
            shutil.copy(emitted, out)
            modules.pop(0)
    # A joint extraction need not emit .checked files for all its inputs.
    # Use separate invocations whenever downstream proof modules need them.
    groups = [modules] if (edit and (probe or diagnostic or not config.get("proofs"))) else [[m] for m in modules]
    for group in groups:
        cmd = ["fstar.exe", "--cache_checked_modules", "--cache_dir", ".checked",
               "--codegen", "OCaml", "--odir", "ocaml", "--extract", " ".join(group)]
        if diagnostic:
            cmd.append("--lax")
        cmd.extend(m + ".fst" for m in group)
        result = subprocess.run(cmd, cwd=work, text=True, capture_output=True, timeout=90 * len(group))
        if result.returncode:
            raise ProofError(f"{group[0]}: {(result.stdout + result.stderr)[-2000:]}")
    build = subprocess.run(["dune", "build", "ocaml/driver.exe"], cwd=work, text=True, capture_output=True, timeout=90)
    if build.returncode:
        raise ProofError(f"dune: {(build.stdout + build.stderr)[-2000:]}")
    run_res = subprocess.run(["_build/default/ocaml/driver.exe"], cwd=work, capture_output=True, timeout=30)
    if run_res.returncode:
        raise ProofError(f"driver: {(run_res.stdout + run_res.stderr).decode(errors='replace')[-2000:]}")
    return decode(run_res.stdout), leaves


def prove(suite, config, proof):
    """These lemmas are independently rechecked against each verified candidate."""
    for name in config.get("proofs", []):
        require(re.fullmatch(r"[A-Z]\w*(?:\.[A-Z]\w*)*", name)
                and not (proof / (name + ".fst")).exists(), f"Bad proof module {name}")
        path = module_path(suite, config, name)
        require(not re.search(r"\b(admit|assume|admit_smt_queries)\b|#\w+-options", path.read_text()),
                f"Unsupported proof escape in {name}")
        shutil.copy(path, proof)
        result = subprocess.run(["fstar.exe", "--cache_checked_modules", "--cache_dir", ".checked",
                                 name + ".fst"], cwd=proof, text=True, capture_output=True, timeout=90)
        if result.returncode:
            raise ProofError((result.stdout + result.stderr)[-1800:])


def configuration(suite):
    """Keep the implementation registry separate from the law and case declarations."""
    config = decode((suite / "suite.json").read_bytes())
    binding = suite / "CONFIG.pkl"
    if binding.is_file():
        targets = decode(subprocess.check_output(["pkl", "eval", "-f", "json", binding], timeout=30))
        require("targets" in targets and targets.keys() <= {"targets", "regime", "requires", "inScope", "testClass"}
                and not config.keys() & targets.keys(), "Invalid or duplicate suite settings")
        require(type(targets.get("inScope", True)) is bool
                and targets.get("regime", "pre-commit") in ("pre-commit", "pre-push", "nightly")
                and targets.get("requires", "offline") in ("offline", "infra")
                and targets.get("testClass", "contract") in ("contract", "integration", "device"),
                "Invalid checkpoint policy")
        config.update(targets)
    require(config.get("targets"), "No target bindings")
    for name in config["targets"]:
        require(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", name), f"Invalid target name {name}")
    return config
