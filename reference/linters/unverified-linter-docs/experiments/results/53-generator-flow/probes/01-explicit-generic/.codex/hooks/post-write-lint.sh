#!/usr/bin/env bash
set -euo pipefail

payload=$(cat)
file=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)

repo_root=$CLAUDE_PROJECT_DIR
[ -f "$file" ] || exit 0
cd "$repo_root"
if output=$(direnv exec . linter-ts "$file" 2>&1); then
    exit 0
fi
printf '%s\n' "$output" >&2
exit 2
# potentially needs additionalContext somewhere
