#!/usr/bin/env bash
# Creation only: editing existing files is never gated. Term files may be
# *.ts or *.tsx; the *.types/*.interfaces siblings are always *.ts.
set -euo pipefail
trap 'echo "sequence guard: failure — failing closed" >&2; exit 2' ERR

payload=$(cat)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)

if [ -z "$target" ]; then
    echo "sequence guard: no target path could be read — failing closed" >&2
    exit 2
fi

if [ -f "$target" ]; then
    exit 0
fi

repo_root=$CLAUDE_PROJECT_DIR

base=$(basename "$target")
case "$base" in
    *.types.ts | *.interfaces.ts) ;;
    *)
        prefix=${base%%.*}
        types_sibling="$(dirname "$target")/${prefix}.types.ts"
        if [ ! -f "$types_sibling" ]; then
            {
                echo "order guard: $base is a term file but ${prefix}.types.ts does not exist yet."
                echo "Write the unit's *.types.ts FIRST (then *.interfaces.ts if the unit quotes a foreign API, then the term file) — a term file written first cannot resolve its types and every write fails the lint (CLAUDE.md)."
            } >&2
            exit 2
        fi
        ;;
esac

exit 0
