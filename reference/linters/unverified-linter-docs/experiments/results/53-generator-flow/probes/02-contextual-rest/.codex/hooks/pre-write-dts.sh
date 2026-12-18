#!/usr/bin/env bash
# PreToolUse write guard: *.d.ts declaration files are generated build
# artifacts, never hand-authored. Any Write/Edit/MultiEdit targeting one is
# refused. Pure shell (no interpreter deps) and FAIL-CLOSED: an internal
# error blocks rather than waves through.
set -euo pipefail
trap 'echo "dts guard: failure — failing closed" >&2; exit 2' ERR

payload=$(cat)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)

if [ -z "$target" ]; then
    echo "dts guard: no target path could be read — failing closed" >&2
    exit 2
fi

case "$(basename "$target")" in
    *.d.ts)
        echo "dts guard: $target — *.d.ts declaration files are generated artifacts and are not hand-edited (config/hooks.pkl)" >&2
        exit 2
        ;;
esac

exit 0
