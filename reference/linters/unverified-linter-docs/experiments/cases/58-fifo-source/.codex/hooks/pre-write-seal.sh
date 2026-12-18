#!/usr/bin/env bash
set -euo pipefail
trap 'echo "write seal: guard failure — failing closed" >&2; exit 2' ERR

payload=$(cat)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)

if [ -z "$target" ]; then
    echo "write seal: no target path could be read — failing closed" >&2
    exit 2
fi

repo_root=$CLAUDE_PROJECT_DIR

case "$target" in
    *..*)
        echo "write seal: path traversal is not part of the working surface" >&2
        exit 2
        ;;
esac

resolved="$target"
if [ -e "$target" ]; then
    dir=$(cd "$(dirname "$target")" && pwd -P)
    resolved="$dir/$(basename "$target")"
fi

case "$resolved" in
    "$repo_root"/*) ;;
    *)
        echo "write seal: $target is outside this repository" >&2
        exit 2
        ;;
esac

relative=${resolved#"$repo_root"/}
case "$relative" in
    .envrc | flake.nix | flake.lock | nix/* | .githooks/*)
        echo "write seal: $relative is read-only (environment surface)" >&2
        exit 2
        ;;
esac

exit 0
