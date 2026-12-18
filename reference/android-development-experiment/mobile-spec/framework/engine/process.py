"""Run an already executable observer against the common JSON protocol."""
import json
import os
from pathlib import Path
import sys
import tempfile


def generate(operations: dict, bindings: dict, work: Path, command: list[str]) -> list[str]:
    """Validate staged command paths and pass only the public dispatch names."""
    from .packages import _under

    if not operations or operations.keys() != bindings.keys():
        raise ValueError("Process bindings must cover every operation")
    aliases = {}
    for name, binding in bindings.items():
        if (not isinstance(binding, dict) or set(binding) != {"export"}
                or not isinstance(binding["export"], str) or not binding["export"]):
            raise ValueError(f"Invalid process binding for {name}")
        aliases[name] = binding["export"]

    if (not isinstance(command, list) or not command
            or not all(isinstance(arg, str) and "\0" not in arg for arg in command)):
        raise ValueError("Expected an argument vector for the observer")
    source = work.resolve() / "source"
    if command[0] == "python3":
        if len(command) < 2:
            raise ValueError("Missing Python observer")
        script = _under(source, command[1])
        if not script.is_file():
            raise ValueError(f"Missing Python observer {command[1]}")
        argv = [sys.executable, "-I", str(script), *command[2:]]
    else:
        program = _under(source, command[0])
        if not program.is_file() or not os.access(program, os.X_OK):
            raise ValueError(f"Missing or non-executable observer {command[0]}")
        argv = [str(program), *command[1:]]
    return [sys.executable, "-I", str(Path(__file__).resolve()), json.dumps(aliases), str(source), *argv]


def _launch(aliases, source, command):
    batch = json.load(sys.stdin)
    if not isinstance(batch, list):
        raise ValueError("Expected an array of requests")
    seen = set()
    for row in batch:
        if (not isinstance(row, dict) or set(row) != {"id", "operation", "input"}
                or not isinstance(row["id"], str) or not row["id"] or row["id"] in seen
                or not isinstance(row["operation"], str) or row["operation"] not in aliases):
            raise ValueError("Invalid or duplicate process request")
        seen.add(row["id"])
        row["operation"] = aliases[row["operation"]]

    # A file descriptor avoids shell quoting and pipe buffer limits. Replacing
    # this process also preserves the verifier's exit status and timeout handling.
    with tempfile.TemporaryFile(dir=source.parent) as stdin:
        stdin.write(json.dumps(batch, allow_nan=False).encode())
        stdin.seek(0)
        os.dup2(stdin.fileno(), 0)
        os.chdir(source)
        os.execv(command[0], command)


if __name__ == "__main__":
    try:
        _launch(json.loads(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:])
    except (ValueError, OSError) as error:
        sys.exit(f"Process binding failed. {error}")
