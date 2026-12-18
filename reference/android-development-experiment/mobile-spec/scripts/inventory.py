"""Cross-check the draft inventory against the pinned mobile reference, without Git access."""
import argparse
from collections import Counter
import csv
from hashlib import sha256
from io import StringIO
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parents[2] / "forge/docs/internal/visaris/mobile-application/coverage.md"
INVENTORY = ROOT / "inventory"
COVERAGE_HASH = "0a4f42962abbf42b7fe5d41e626189cc08ce423ae7b3ceda7d21928d3f17abc1"
GROUPS = {"1.1", "1.2", "1.3", *(str(i) for i in range(2, 11))}
SCOPES = {"access", "worker", "ios", "ios-export", "inactive", "service", "administration"}
BOUNDARIES = {"core", "native", "localdata", "service", "ios", "none"}
MEDIA = re.compile(r"\]\(\.\./\.\./\.\./reference/media/2026-12-15-c96c3a19/[^)]+\.(png|gif)\)")
COLUMNS = ("id", "line", "chapter", "action", "candidate_groups", "scope",
           "boundaries", "build2_media", "build12_code", "binding")


def check(condition, error):
    if not condition:
        raise ValueError(error)


def choices(value, allowed):
    terms = value.split(",")
    return set(terms) <= allowed and len(set(terms)) == len(terms)


def assignments():
    proposals = {}
    with (INVENTORY / "proposals.tsv").open(encoding="utf-8", newline="") as stream:
        reader = csv.reader(stream, delimiter="\t")
        check(next(reader, []) == ["source_lines", "candidate_groups", "scope", "boundaries"],
              "Invalid proposals header")
        for lines, groups, scope, owners in reader:
            check(choices(groups, GROUPS) and scope in SCOPES and choices(owners, BOUNDARIES),
                  f"Unknown or duplicate mapping at {lines}")
            check((scope == "inactive") == (owners == "none") and
                  ("none" not in owners or owners == "none"), f"Invalid inactive mapping at {lines}")
            check((scope in {"ios", "ios-export"}) == (owners == "ios") and
                  ("ios" not in owners or owners == "ios"), f"Invalid iOS mapping at {lines}")
            check(scope != "service" or owners == "service", f"Invalid service mapping at {lines}")
            check(re.fullmatch(r"[1-9]\d*(?:-[1-9]\d*)?", lines), f"Invalid range {lines}")
            first, _, last = lines.partition("-")
            check(int(first) <= int(last or first), f"Reversed range {lines}")
            for line in range(int(first), int(last or first) + 1):
                check(line not in proposals, f"Repeated source line {line}")
                proposals[line] = groups, scope, owners
    return proposals


def collect(source):
    raw = source.read_bytes()
    check(sha256(raw).hexdigest() == COVERAGE_HASH,
          "Reference changed. Review proposals against the pinned coverage.md before updating.")
    proposals = assignments()
    seen, codes = set(), Counter()
    captured = 0
    table = StringIO()
    writer = csv.writer(table, delimiter="\t", lineterminator="\n")
    writer.writerow(COLUMNS)
    for line, text in enumerate(raw.decode().splitlines(), 1):
        # A coverage table has seven columns. The short chapter index has three.
        if not text.startswith("| [") or text.count("|") != 8:
            continue
        name, result, _, _, *devices = [cell.strip() for cell in text[1:-1].split("|")]
        match = re.fullmatch(r"\[(.+)\]\(([a-z]+)\.md(#[^)]+)?\)", name)
        check(match, f"Unrecognised coverage action at line {line}")
        action, chapter, anchor = match.groups()
        key = chapter + "." + re.sub(r"[^a-z0-9]+", "-", action.lower()).strip("-")
        check(key not in seen, f"Duplicate action key {key}")
        seen.add(key)
        check(line in proposals, f"No proposal for {key} on line {line}")
        groups, scope, owners = proposals.pop(line)
        code = devices[0][0]
        check(code in {"U", "X", "S"} and devices == [f"{code} / {code}"] * 3,
              f"Device statuses need an explicit review for {key}")
        check((code == "X") == (scope == "inactive"), f"Disconnected route mismatch for {key}")
        check(code != "S" or scope == "service", f"Service scope mismatch for {key}")
        codes[code] += 1
        media = set(MEDIA.findall(result))
        check(bool(media) == ("**Build 2**" in result), f"Unrecognised evidence for {key}")
        captured += bool(media)
        writer.writerow([key, line, chapter + ".md" + (anchor or ""), action, groups, scope,
                         owners, "+".join(sorted(media)) or "none", code, "unbound"])
    check(not proposals, f"Proposals outside inventory at lines {sorted(proposals)}")
    check(len(seen) == 461 and codes == {"U": 430, "X": 27, "S": 4} and captured == 170,
          f"Expected 461 reference actions and 170 media rows. Got {dict(codes)}, {captured} media.")
    return table.getvalue().encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE, help="path to the pinned coverage.md")
    parser.add_argument("--write", action="store_true", help="regenerate the local, non-normative index")
    args = parser.parse_args()
    index = INVENTORY / "coverage.tsv"
    try:
        data = collect(args.source)
        if args.write:
            index.write_bytes(data)
        check(data == index.read_bytes(), "Inventory drift. Inspect proposals and regenerate with --write.")
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    print("461 unbound reference actions verified. 170 with build 2 media. "
          "Build 12 codes U=430, X=27, S=4.")


if __name__ == "__main__":
    main()
