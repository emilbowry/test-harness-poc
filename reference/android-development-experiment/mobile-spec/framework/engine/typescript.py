"""Project a closed operation vocabulary into a checked, oracle-free Node program."""
import json
from pathlib import Path
import re
import subprocess

from .javascript import validate_projection
from .packages import CompilationError


_RUNTIME = Path(__file__).with_name("ts") / "runtime.mts"
_PACKAGE = re.compile(r"(?:@[A-Za-z0-9_][\w.-]*/)?[A-Za-z0-9_][\w.-]*(?:/[A-Za-z0-9_][\w.-]*)*")
_EXPORT = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]*")
_GUARDS = {"bool": "flag", "int": "integer", "string": "text", "null": "nil", "undefined": "missing"}


def _require(value, diagnostic):
    if not value:
        raise ValueError(diagnostic)


def _guard(schema):
    """Emit a type guard whose inferred type flows directly into the native call."""
    if isinstance(schema, str) and schema in _GUARDS:
        return _GUARDS[schema]
    if isinstance(schema, dict):
        if schema.keys() == {"array"}:
            return f'list({_guard(schema["array"])})'
        if schema.keys() == {"dictionary"}:
            return f'dictionary({_guard(schema["dictionary"])})'
        if schema.keys() in ({"oneOf"}, {"tuple"}):
            key = next(iter(schema))
            items = schema[key]
            _require(isinstance(items, list) and (items or key == "tuple"), f"Invalid {key}")
            name = "union" if key == "oneOf" else "tuple"
            return f"{name}({', '.join(map(_guard, items))})"
        if schema.keys() == {"literal"}:
            value = schema["literal"]
            _require(type(value) in (bool, str) or (type(value) is int and abs(value) < 2**53),
                     f"Invalid literal {value!r}")
            return f"literal({json.dumps(value)})"
        if schema.keys() in ({"record"}, {"record", "optional"}):
            fields, optional = schema["record"], schema.get("optional", [])
            _require(isinstance(fields, dict) and all(isinstance(k, str) and k != "$" for k in fields),
                     "Invalid record fields or reserved '$'")
            _require(isinstance(optional, list) and all(isinstance(k, str) and k in fields for k in optional)
                     and len(set(optional)) == len(optional), "Unknown or duplicate optional field")
            groups = ([], [])
            for key, child in fields.items():
                groups[key in optional].append(f"[{json.dumps(key)}]: {_guard(child)}")
            return "shape(" + ", ".join("{" + ", ".join(group) + "}" for group in groups) + ")"
    raise ValueError(f"Unsupported TypeScript schema {schema!r}")


def _outcome(schema):
    """An outcome binds both alternatives. Neither a return nor a failure can be omitted."""
    variants = schema.get("oneOf") if isinstance(schema, dict) else None
    if isinstance(variants, list) and len(variants) == 2:
        records = [s["record"] for s in variants
                   if isinstance(s, dict) and "record" in s and not s.get("optional")]
        failure = {"kind": {"literal": "throw"}, "name": "string", "message": "string"}
        if failure in records and any(set(v) == {"kind", "value"}
                                      and v["kind"] == {"literal": "return"} for v in records):
            return
    raise ValueError("Expected a return/value or throw/name/message outcome codomain")


def _constant(value):
    # Computed keys preserve "__proto__" as ordinary data, even in literals.
    if isinstance(value, list):
        return "[" + ", ".join(map(_constant, value)) + "]"
    if isinstance(value, dict):
        return "{" + ", ".join(f"[{json.dumps(k)}]: {_constant(v)}" for k, v in value.items()) + "}"
    return json.dumps(value)


def _consumer(operations, bindings):
    _require(operations and operations.keys() == bindings.keys(), "Expected one binding per operation")
    declarations, calls = [], []
    for i, name in enumerate(sorted(operations)):
        operation, binding = operations[name], bindings[name]
        _require(isinstance(binding, dict) and {"module", "export"} <= binding.keys()
                 <= {"module", "export", "arguments", "outcome", "addFields"}
                 and isinstance(binding.get("outcome", False), bool),
                 f"Invalid TypeScript binding for {name}")
        module, export = binding["module"], binding["export"]
        _require(isinstance(module, str) and _PACKAGE.fullmatch(module)
                 and isinstance(export, str) and _EXPORT.fullmatch(export),
                 f"Expected a public module and export for {name}")
        domain, codomain = operation["domain"], operation["codomain"]
        validate_projection(domain, binding)
        declarations += [
            f"import {{ {export} as fn{i} }} from {json.dumps(module)};",
            f"const input{i} = {_guard(domain)};",
            f"const output{i} = {_guard(codomain)};",
        ]
        projection = "value"
        if "addFields" in binding:
            additions = [f"[{json.dumps(k)}]: {{...value[{json.dumps(k)}], ...{_constant(v)} as const}}"
                         for k, v in binding["addFields"].items()]
            projection = "{...value, " + ", ".join(additions) + "}"
        args = "native"
        if "arguments" in binding:
            args = ", ".join(f"native[{json.dumps(k)}]" for k in binding["arguments"])
        call = "call()"
        if binding.get("outcome"):
            _outcome(codomain)
            call = "attempt(call)"
        calls.append(f"""        case {json.dumps(name)}: {{
            if (!input{i}(value)) throw new Error("invalid input");
            const native = {projection};
            const call = () => fn{i}({args});
            const actual: Checked<Awaited<ReturnType<typeof call>>, typeof output{i}> = await {call};
            if (!output{i}(actual)) throw new Error("invalid native observation");
            return actual;
        }}""")
    return "\n".join([
        _RUNTIME.read_text(), *declarations, "",
        "async function invoke(operation: string, value: unknown): Promise<unknown> {",
        "    switch (operation) {", *calls,
        '        default: throw new Error("unknown operation " + operation);',
        "    }", "}", "", "await main();", ""
    ])


def _staged(work, module):
    # Both tsc and Node would otherwise search package trees in ancestor directories.
    parts = module.split("/")
    count = 2 if module.startswith("@") else 1
    root = "/".join(parts[:count])
    manifest = work / "node_modules" / root / "package.json"
    _require(manifest.is_file(), f"Module {root} is not staged")
    package = json.loads(manifest.read_text())
    _require(package.get("name") == root, f"Mismatched staged module {root}")
    if len(parts) > count:
        _require("exports" in package, f"Subpath requires explicit public exports in {root}")


def generate(operations: dict[str, dict], bindings: dict[str, dict], work: Path) -> Path:
    """Compile a consumer in a disposable directory beside node_modules."""
    work = work.resolve()
    source = work / "consumer.mts"
    code = _consumer(operations, bindings)
    for binding in bindings.values():
        _staged(work, binding["module"])
    source.write_text(code)
    config = {
        "compilerOptions": {
            "module": "NodeNext", "target": "ES2022", "lib": ["ES2022"], "types": [],
            "strict": True, "exactOptionalPropertyTypes": True, "noUncheckedIndexedAccess": True,
            "verbatimModuleSyntax": True, "noEmitOnError": True, "skipLibCheck": False,
        },
        "files": [source.name],
    }
    path = work / "tsconfig.consumer.json"
    path.write_text(json.dumps(config))
    result = subprocess.run(["tsc", "--project", path, "--pretty", "false"], cwd=work,
                            capture_output=True, text=True, timeout=60)
    if result.returncode:
        output = result.stdout + result.stderr
        diagnostic = result.returncode > 0 and re.search(r"error TS\d+:", output)
        error = CompilationError if diagnostic else RuntimeError
        raise error("Consumer compilation failed\n" + output[:4000])
    return source.with_suffix(".mjs")
