"""Stage pinned public packages without running install scripts or touching a checkout."""
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile


class CompilationError(ValueError):
    """A TypeScript diagnostic, distinct from a setup or infrastructure failure."""


def _under(root, relative):
    """Resolve only paths beneath an owned directory, never through an alias."""
    if not isinstance(relative, str) or not relative or Path(relative).is_absolute():
        raise ValueError(f"Expected a relative path, got {relative!r}")
    path = root / relative
    if ".." in Path(relative).parts or path.resolve() != path:
        raise ValueError(f"Path escapes its root or follows a symlink: {relative}")
    return path


def snapshot(repo: Path, revision: str, paths: list[str], work: Path) -> None:
    """Export exact Git files or trees under work/source, preserving relative paths."""
    work = work.resolve()
    if work.is_relative_to(repo.resolve()):
        raise ValueError("Use a private staging directory outside the target checkout")
    source = work / "source"
    if not re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", revision):
        raise ValueError("Use a full Git commit ID for a source snapshot")

    def git(*args):
        return subprocess.check_output(
            ["git", "--no-replace-objects", "--literal-pathspecs", "-C", repo, *args],
            timeout=60,
        )

    if git("cat-file", "-t", revision).strip() != b"commit":
        raise ValueError("The target must be a Git commit")
    if not isinstance(paths, list) or not paths or len({_under(source, p) for p in paths}) != len(paths):
        raise ValueError("Expected a nonempty list of distinct source paths")
    # Export attributes and substitutions must not silently change the tested source.
    blobs = {}
    for entry in git("ls-tree", "-rz", revision, "--", *paths).split(b"\0"):
        if not entry:
            continue
        metadata, name = entry.split(b"\t", 1)
        mode, kind, oid = metadata.split()
        path = _under(source, name.decode())
        if kind != b"blob" or mode not in (b"100644", b"100755") or "node_modules" in path.relative_to(source).parts:
            raise ValueError(f"Unsupported entry in package tree: {name!r}")
        blobs[path] = oid.decode()
    for name in paths:
        if not any(blob.is_relative_to(source / name) for blob in blobs):
            raise ValueError(f"Missing source path {name!r} at {revision}")
    archive = git("archive", "--format=tar", revision, "--", *paths)
    source.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as tar:
        for entry in tar:
            if not entry.isdir() and not entry.isfile():
                raise ValueError(f"Non-regular archive entry: {entry.name}")
            _under(source, entry.name)
            tar.extract(entry, source, filter="data")
    for path, oid in blobs.items():
        data = path.read_bytes()
        digest = hashlib.new("sha1" if len(oid) == 40 else "sha256")
        digest.update(f"blob {len(data)}\0".encode())
        digest.update(data)
        if digest.hexdigest() != oid:
            raise ValueError(f"Export changed the source of {path}")


def _manifest(package):
    manifest = json.loads((package / "package.json").read_text())
    name = manifest.get("name")
    if not isinstance(name, str) or not re.fullmatch(r"(?:@[\w-][\w.-]*/)?[\w-][\w.-]*", name):
        raise ValueError(f"Invalid public package name {name!r}")
    return manifest


def _branch(value, conditions):
    # Node and tsc both respect object insertion order for conditional exports.
    while isinstance(value, dict):
        unknown = set(value) - {"types", "node", "import", "require", "default"}
        if "types" not in conditions:
            unknown = {condition for condition in unknown if not condition.startswith("types@")}
        if unknown:
            raise ValueError(f"Unsupported package conditions {list(value)}")
        value = next((entry for key, entry in value.items() if key in conditions), None)
    return value


def _entries(package, manifest, declarations):
    """Review explicit public JavaScript entries and optionally their declarations."""
    endings = {".js": ".d.ts", ".mjs": ".d.mts", ".cjs": ".d.cts"}
    if "exports" in manifest:
        exported = manifest["exports"]
        if not isinstance(exported, dict) or not any(k.startswith(".") for k in exported):
            exported = {".": exported}
        pairs = []
        for key, value in exported.items():
            if key == "./package.json" or value is None:
                continue
            if "*" in key or (key != "." and not key.startswith("./")):
                raise ValueError(f"Expected explicit package exports, got {key!r}")
            runtime = _branch(value, {"import", "node", "default"})
            if not declarations:
                if runtime is None and isinstance(value, dict) and all(
                    k == "types" or k.startswith("types@") for k in value
                ):
                    continue
                if isinstance(runtime, str) and runtime.endswith(tuple(endings.values())):
                    continue
            typings = _branch(value, {"import", "node", "default", "types"}) if declarations else None
            pairs.append((runtime, None if typings == runtime else typings))
    else:
        if declarations and "typesVersions" in manifest:
            raise ValueError("Version-dependent declaration paths are unsupported")
        pairs = [(manifest.get("main", "./index.js"), manifest.get("types", manifest.get("typings")))]
    if not pairs:
        raise ValueError(f"No public JavaScript exports for {package}")
    for js, types in pairs:
        runtime = _under(package, js)
        if runtime.suffix not in endings:
            raise ValueError(f"Expected a JavaScript export for {package}")
        declaration = None
        if declarations:
            declaration = (_under(package, types) if types is not None
                           else runtime.with_suffix(endings[runtime.suffix]))
            if not declaration.name.endswith(tuple(endings.values())):
                raise ValueError(f"Invalid public declarations for {package}")
        yield runtime, declaration


def _tsc(compiler, package, *flags):
    result = subprocess.run(
        [compiler, "-p", "tsconfig.json", "--pretty", "false", *flags],
        cwd=package, capture_output=True, text=True, timeout=120,
    )
    if result.returncode:
        output = result.stdout + result.stderr
        diagnostic = re.search(r"error TS\d+:", output)
        error = CompilationError if diagnostic and result.returncode > 0 else RuntimeError
        raise error(f"Building {package.name} failed\n{output[:3000]}")
    return result.stdout


def rebuild(work: Path, packages: list[str], *, compiler: str = "tsc",
            declarations: bool = True, build: bool = True) -> None:
    """Compile the requested sources or check the selected prebuilt public artefacts."""
    if type(declarations) is not bool or type(build) is not bool:
        raise ValueError("Expected Boolean declarations and build settings")
    if compiler not in ("tsc", "tsgo"):
        raise ValueError(f"Unsupported package compiler {compiler!r}")
    source = _under(work.resolve(), "source")
    for relative in packages:
        package = _under(source, relative)
        pairs = list(_entries(package, _manifest(package), declarations))
        entries = {path for pair in pairs for path in pair if path is not None}
        if build and (package / "tsconfig.json").is_file():
            config = json.loads(_tsc(compiler, package, "--showConfig"))
            options = config["compilerOptions"]
            if any(options.get(key) for key in ("outFile", "incremental", "composite", "tsBuildInfoFile",
                                                 "emitDeclarationOnly", "noEmit", "noCheck")):
                raise ValueError(f"Unsupported build mode in {relative}")
            out = _under(package, options.get("outDir"))
            types_out = _under(package, options.get("declarationDir", options["outDir"]))
            if package in (out, types_out) or any(
                not js.is_relative_to(out) or (types is not None and not types.is_relative_to(types_out))
                for js, types in pairs
            ):
                raise ValueError(f"Expected public exports in package-local output directories for {relative}")
            lines = _tsc(compiler, package, "--listEmittedFiles", "--noEmitOnError").splitlines()
            # tsc and tsgo use different amounts of whitespace after the marker.
            emitted = {package / line.removeprefix("TSFILE:").lstrip() for line in lines if line.startswith("TSFILE: ")}
            if not entries <= emitted:
                raise ValueError(f"Required exports were not freshly emitted for {relative}")
        for path in entries:
            if not path.is_file():
                raise ValueError(f"Missing public export {path}")


def prepare(repo: Path, revision: str, packages: list[str], work: Path,
            dependencies: dict[str, Path], *, compiler: str = "tsc",
            declarations: bool = True, build: bool = True,
            extra_sources: tuple[str, ...] = ()) -> None:
    """Create a fresh source archive and a local node_modules with declared inputs only."""
    work = work.resolve()
    source, modules = work / "source", work / "node_modules"
    snapshot(repo, revision, [*packages, *extra_sources], work)
    modules.mkdir()
    links = {}
    for relative in packages:
        package = _under(source, relative)
        name = _manifest(package)["name"]
        if name in links or name in dependencies:
            raise ValueError(f"Duplicate package {name}")
        links[name] = package
    for name, path in dependencies.items():
        if _manifest(path)["name"] != name:
            raise ValueError(f"External dependency name does not match {name!r}")
        links[name] = path.resolve()
    for name, package in links.items():
        link = modules / name
        link.parent.mkdir(parents=True, exist_ok=True)
        # Preserve isolation when a mutation trial copies this tree with symlinks=True.
        target = package if name in dependencies else os.path.relpath(package, link.parent)
        link.symlink_to(target, target_is_directory=True)
    rebuild(work, packages, compiler=compiler, declarations=declarations, build=build)
