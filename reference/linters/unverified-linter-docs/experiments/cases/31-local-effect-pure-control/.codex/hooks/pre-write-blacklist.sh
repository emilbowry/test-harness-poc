#!/usr/bin/env bash
set -euo pipefail
trap 'echo "blacklist: guard failure — failing closed" >&2; exit 2' ERR

payload=$(cat)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)

table="${HOOKS_DIR:-$CLAUDE_PROJECT_DIR/.claude/hooks}/blacklist.tsv"
if [ ! -f "$table" ]; then
    echo "blacklist: $table is missing — failing closed" >&2
    exit 2
fi

ext=${target##*.}
while IFS=$'\t' read -r b_ext b_instead; do
    [ -n "$b_ext" ] || continue
    if [ "$ext" = "$b_ext" ]; then
        echo "blacklist: $target — .$b_ext is blacklisted, use .$b_instead (config/hooks.pkl)" >&2
        exit 2
    fi
done < "$table"

echo "blacklist: ${target:-<unknown>} was routed here but .$ext has no blacklist entry — failing closed" >&2
exit 2
