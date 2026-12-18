"""Diagnostic V8 range coverage from a single staged JavaScript execution.

Line and branch semantics follow Node's test coverage over executed JavaScript.
We deliberately do not apply target-authored ignore directives. No static branch
count or original TypeScript denominator is implied.
"""
from bisect import bisect_right
from collections import Counter
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit

from .model import decode, require


def _local(url):
    # vm.Script may record an absolute filename instead of a file: URL.
    if url.startswith("/"):
        return Path(url).resolve()
    if url.startswith("file:"):
        parts = urlsplit(url)
        if parts.netloc in ("", "localhost") and parts.path.startswith("/"):
            return Path(unquote(parts.path)).resolve()
    return None


def _staged(path, root):
    return (path is not None and path.is_relative_to(root)
            and "node_modules" not in path.relative_to(root).parts and path.is_file())


def _positions(path):
    # JS string offsets are UTF-16 code units. Reading bytes avoids newline conversion.
    text = path.read_bytes().decode()
    units = memoryview(text.encode("utf-16")).cast("H")[1:]  # discard the byte order mark
    starts, ends, last = [0], [], 0
    for match in re.finditer(r"\r?\n", text):
        ends.append(starts[-1] + len(text[last:match.start()].encode("utf-16-le")) // 2)
        starts.append(ends[-1] + len(match.group()))
        last = match.end()
    # A terminal newline terminates the previous line, without adding an empty one.
    if starts[-1] < len(units):
        ends.append(len(units))

    def locate(offset, end=None):
        # A missed block can start at the newline after the previous statement.
        # Map its first non-whitespace location, never the previous statement.
        if end is not None:
            while offset < end and chr(units[offset]).isspace():
                offset += 1
        line = bisect_right(starts, offset)
        return line, offset - starts[line - 1] + 1

    return len(units), locate, starts[:len(ends)], ends


def _summarise(profiles, path):
    # Each process has its own nested ranges. Apply overwrites inside each
    # profile first, then sum line hits. Count distinct reported ranges once,
    # without assuming that an absent child has its parent’s hit count.
    length, locate, starts, ends = _positions(path)
    hits = [0] * len(starts)
    result = {"profiles": len(profiles), "functions": {"covered": 0, "total": 0},
              "blocks": {"covered": 0, "total": 0}, "branchLocations": [],
              "blockRanges": [], "uncovered": [], "sources": []}
    spans = {}
    for script in profiles:
        require(script["functions"], f"Empty V8 function list in {path.name}")
        local = [int(start == end) for start, end in zip(starts, ends)]
        seen = Counter()
        for index, function in enumerate(script["functions"]):
            ranges = function["ranges"]
            require(ranges, f"Empty V8 range list in {path.name}")
            # Node's strip-only TypeScript loader preserves source offsets
            # and appends a sourceURL comment. Only the enclosing module
            # spans that trailer. Reject every other out-of-source range.
            if index == 0 and path.suffix in (".ts", ".mts", ".cts"):
                trailer = "\n\n//# sourceURL=" + script["url"]
                full = length + len(trailer.encode("utf-16-le")) // 2
                if ranges[0]["startOffset"] == 0 and ranges[0]["endOffset"] == full:
                    ranges = [dict(ranges[0], endOffset=length), *ranges[1:]]
            owner = ranges[0]["startOffset"], ranges[0]["endOffset"]
            for i, span in enumerate(ranges):
                start, end, count = (span[k] for k in ("startOffset", "endOffset", "count"))
                require(all(type(n) is int for n in (start, end, count)) and count >= 0
                        and 0 <= start <= end <= length, f"Invalid V8 range in {path.name}")
                for pos in range(max(0, bisect_right(starts, start) - 1), len(starts)):
                    if starts[pos] >= end:
                        break
                    if start <= starts[pos] and ends[pos] <= end:
                        local[pos] = count
                kind = "block" if i else "function" if index else "module"
                key = owner, kind, start, end
                # V8 can report more than one synthetic function at one span.
                k = key, seen[key]
                seen[key] += 1
                if k not in spans:
                    spans[k] = [function["functionName"], 0, False]
                spans[k][1] += count
                spans[k][2] |= function["isBlockCoverage"]
        hits = [a+b for a, b in zip(hits, local, strict=True)]
    for ((_, kind, start, end), _), (name, count, branch) in spans.items():
        line, column = locate(start, end)
        end_line, end_column = locate(end)
        location = {"kind": kind, "function": name, "line": line, "column": column,
                    "endLine": end_line, "endColumn": end_column}
        span = {"startOffset": start, "endOffset": end, "count": count}
        if branch:
            result["branchLocations"].append({**location, **span, "reportedLine": locate(start)[0]})
        if kind == "block":
            result["blockRanges"].append(span)
        elif kind == "module":
            continue
        group = kind + "s"
        result[group]["total"] += 1
        result[group]["covered"] += int(count > 0)
        if count == 0:
            result["uncovered"].append(location)

    result["lineLocations"] = [
        {"line": pos + 1, "column": locate(start, ends[pos])[1], "count": hits[pos]}
        for pos, start in enumerate(starts)
    ]
    for metric, locations in (("lines", "lineLocations"), ("branches", "branchLocations")):
        rows = result[locations]
        result[metric] = {"covered": sum(row["count"] > 0 for row in rows), "total": len(rows)}
    return result


# Resolve all generated positions in one invocation of Node's built-in map reader.
# Maps are only navigation hints. They never change the measured JS denominator.
_MAPS = """
const {SourceMap} = require("node:module");
const jobs = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const result = jobs.map(({data, points}) => {
    try {
        const map = new SourceMap(data);
        return points.map(([line, column]) => {
            const entry = map.findEntry(line - 1, column - 1);
            if (entry?.generatedLine !== line - 1 || !entry.originalSource) return null;
            return [entry.originalSource, entry.originalLine + 1, entry.originalColumn + 1];
        });
    } catch { return null; }
});
process.stdout.write(JSON.stringify(result));
"""


def _annotate(files, maps, root):
    jobs, references = [], []
    for name, data in maps.items():
        # Never use outside files or stale inline sources as a production location.
        if not isinstance(data.get("sources"), list) or not isinstance(data.get("sourcesContent"), list):
            continue
        sources = {}
        for url, content in zip(data["sources"], data["sourcesContent"]):
            source = _local(url) if isinstance(url, str) else None
            if (_staged(source, root) and isinstance(content, str)
                    and source.read_bytes() == content.encode()):
                sources[url] = source.relative_to(root).as_posix()
        if not sources or not isinstance(data.get("mappings"), str):
            continue
        points = (files[name]["uncovered"] + files[name]["lineLocations"]
                  + files[name]["branchLocations"])
        jobs.append({"data": {"version": data.get("version"), "mappings": data["mappings"],
                              "names": data.get("names", []), "sources": data["sources"]},
                     "points": [[p["line"], p["column"]] for p in points]})
        references.append((name, sources, points))
    if not jobs:
        return
    env = {k: v for k, v in os.environ.items() if k != "NODE_V8_COVERAGE"}
    output = subprocess.check_output(["node", "-e", _MAPS], input=json.dumps(jobs), text=True,
                                     env=env, timeout=30)
    for (name, sources, points), origins in zip(references, decode(output), strict=True):
        if origins is None:
            continue
        files[name]["sources"] = sorted(set(sources.values()))
        for point, origin in zip(points, origins, strict=True):
            if origin and origin[0] in sources:
                point["origin"] = {"source": sources[origin[0]], "line": origin[1], "column": origin[2]}


def collect(work: Path, adapters=()) -> dict:
    """Read fresh NODE_V8_COVERAGE output without executing production code again."""
    root = (work / "source").resolve()
    profiles, maps = {}, {}
    processes = set()
    excluded = Counter()
    for path in sorted((work / "coverage").glob("*.json")):
        identity = re.fullmatch(r"coverage-([0-9]+)-[0-9]+-([0-9]+)\.json", path.name)
        require(identity and identity.groups() not in processes, "Ambiguous or multiple V8 profiles")
        processes.add(identity.groups())
        loaded = set()
        profile = decode(path.read_bytes())
        for script in profile["result"]:
            url = script["url"]
            source = _local(url)
            if not _staged(source, root):
                excluded["runtimeOrVirtual" if source is None else "outsideSourceOrDependency"] += 1
                continue
            name = source.relative_to(root).as_posix()
            if name in adapters:
                excluded["adapter"] += 1
                continue
            # A query string gives a new module instance on a fresh import.
            # Distinct instances still refer to the same built file.
            require(url not in loaded, f"Cannot combine multiple V8 profiles of {name} in one isolate")
            loaded.add(url)
            profiles.setdefault(name, []).append(script)
            cached = (profile.get("source-map-cache") or {}).get(url)
            if isinstance(cached, dict) and isinstance(cached.get("data"), dict):
                maps[name] = cached["data"]
    files = {name: _summarise(records, root / name) for name, records in profiles.items()}
    require(files, "No V8 coverage for staged target scripts")
    _annotate(files, maps, root)
    inventory = {path.relative_to(root).as_posix() for path in root.rglob("*")
                 if path.suffix in (".js", ".cjs", ".mjs") and _staged(path.resolve(), root)}
    totals = {group: {key: sum(f[group][key] for f in files.values()) for key in ("covered", "total")}
              for group in ("lines", "branches", "functions", "blocks")}
    return {
        "kind": "node-v8", **totals, "files": files,
        "unloadedFiles": sorted(inventory - files.keys() - set(adapters)), "excludedScripts": dict(excluded),
        "limitations": [
            "Child-process line hits are combined after per-process nesting. Matching reported ranges "
            "count once. An omitted block earns no inferred hit from a parent in another process.",
            "Declared adapters are excluded. Service bundles may include controlled ports.",
            "Only loaded staged scripts count. Unloaded .js, .mjs and .cjs files are listed separately.",
            "The harness, runtime, virtual scripts, node_modules and external dependencies are excluded.",
            "Lines include comments and blanks in built JS. Each fully enclosing V8 range sets the line count "
            "in profile order. A partial-line miss can leave a covered line. Ignore directives are disregarded.",
            "Node branches count each range with block coverage, including module and function entries. "
            "V8 can omit ranges with the same count as their parent. This is a dynamic denominator.",
            "Functions exclude module evaluation. Blocks count only nested ranges. Raw offsets are UTF-16 units.",
            "Locations start at the first non-whitespace character, with one-based UTF-16 columns and "
            "exclusive ends in built JS. Original positions are same-line source map hints only when inline "
            "source content matches the staged file.",
        ],
    }
