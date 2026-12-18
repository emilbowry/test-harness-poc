#!/usr/bin/env python3
"""Generate a lint report markdown file from ESLint JSON output.

Usage: npx eslint lints/ -f json | python3 scripts/generate-lint-report.py <rule-name> <output-file>

Compares post-fix state against the baseline counts and outputs a report with:
- Post-fix error table
- Diff summary (resolved, new regressions)
"""
import json
import sys
from collections import defaultdict

BASELINE = {
    "@typescript-eslint/no-unnecessary-condition": 1,
    "@typescript-eslint/no-unused-vars": 4,
    "@typescript-eslint/typedef": 1,
    "complexity": 6,
    "id-length": 1,
    "indent": 3,
    "local/max-type-nesting": 2,
    "local/no-direct-type-alias": 1,
    "local/no-nested-function": 14,
    "local/require-rest-params-tuple": 2,
    "local/restrict-return-count": 65,
    "max-lines-per-function": 3,
}
BASELINE_TOTAL = 103

rule_name = sys.argv[1]
output_file = sys.argv[2]

data = json.load(sys.stdin)

errors = defaultdict(lambda: defaultdict(list))
all_rules = set()
for f in data:
    fname = f["filePath"].split("lints/", 1)[-1] if "lints/" in f["filePath"] else f["filePath"]
    for m in f["messages"]:
        if m.get("ruleId"):
            errors[fname][m["ruleId"]].append(m["line"])
            all_rules.add(m["ruleId"])

# Add baseline rules even if they have 0 errors now
for r in BASELINE:
    all_rules.add(r)

rules = sorted(all_rules)
files = sorted(errors.keys())

short = {r: r.replace("@typescript-eslint/", "@ts/").replace("local/", "") for r in rules}

# Build table
lines_out = []
lines_out.append(f"# Lint Report: Fix `{rule_name}`\n")
lines_out.append(f"**Target rule**: `{rule_name}`\n")

# Count post-fix totals
post_totals = {}
for r in rules:
    post_totals[r] = sum(len(errors[f].get(r, [])) for f in files)

total_post = sum(post_totals.values())
lines_out.append(f"**Errors before**: {BASELINE_TOTAL}")
lines_out.append(f"**Errors after**: {total_post}")
lines_out.append(f"**Net change**: {total_post - BASELINE_TOTAL:+d}\n")

# Diff summary
lines_out.append("## Changes by Rule\n")
lines_out.append("| Rule | Before | After | Delta |")
lines_out.append("|------|--------|-------|-------|")
for r in rules:
    before = BASELINE.get(r, 0)
    after = post_totals.get(r, 0)
    delta = after - before
    marker = ""
    if delta > 0:
        marker = " REGRESSION"
    elif delta < 0:
        marker = " RESOLVED"
    lines_out.append(f"| `{short[r]}` | {before} | {after} | {delta:+d}{marker} |")
lines_out.append("")

# Regressions
regressions = {r: post_totals.get(r, 0) - BASELINE.get(r, 0) for r in rules if post_totals.get(r, 0) > BASELINE.get(r, 0)}
resolved = {r: BASELINE.get(r, 0) - post_totals.get(r, 0) for r in rules if post_totals.get(r, 0) < BASELINE.get(r, 0)}

if regressions:
    lines_out.append("## Regressions (new errors introduced)\n")
    for r, count in sorted(regressions.items(), key=lambda x: -x[1]):
        lines_out.append(f"- `{r}`: +{count} new errors")
    lines_out.append("")

if resolved:
    lines_out.append("## Resolved\n")
    for r, count in sorted(resolved.items(), key=lambda x: -x[1]):
        lines_out.append(f"- `{r}`: -{count} errors fixed")
    lines_out.append("")

# Full table
lines_out.append("## Full Error Matrix (post-fix)\n")
header = "| File | " + " | ".join(short[r] for r in rules) + " |"
sep = "|------|" + "|".join(["------" for _ in rules]) + "|"
lines_out.append(header)
lines_out.append(sep)
for fname in files:
    cells = []
    for r in rules:
        ll = errors[fname].get(r, [])
        cells.append(", ".join(str(l) for l in ll) if ll else "")
    lines_out.append(f"| `{fname}` | " + " | ".join(cells) + " |")

totals_cells = [str(post_totals.get(r, 0)) for r in rules]
lines_out.append("| **TOTAL** | " + " | ".join(totals_cells) + " |")

with open(output_file, "w") as f:
    f.write("\n".join(lines_out) + "\n")

print(f"Report written to {output_file}")
print(f"Regressions: {len(regressions)}, Resolved: {len(resolved)}")
