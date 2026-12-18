#!/usr/bin/env bash
# PreToolUse read seal: agents working in this repo see ONLY the repo's
# working surface. Blocked: any path outside the repo root, and the
# environment/enforcement meta-files inside it (.envrc, flake.*,
# .githooks/, .claude/, .git/). Pure shell (no interpreter deps) and
# FAIL-CLOSED: an internal error blocks rather than waves through.
set -euo pipefail
trap 'echo "read seal: guard failure — failing closed" >&2; exit 2' ERR

payload=$(cat)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
if [ -z "$target" ]; then
    target=$(printf '%s' "$payload" | sed -nE 's/.*"path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
fi

# No path argument (e.g. Glob/Grep defaulting to cwd): allowed.
if [ -z "$target" ]; then
    exit 0
fi

repo_root=$CLAUDE_PROJECT_DIR

case "$target" in
    /nix/store/*)
        echo "read seal: $target is in the Nix store source surface; inspect the checked-out repository instead" >&2
        exit 2
        ;;
esac

# Traversal is refused outright (fail-closed beats clever resolution).
case "$target" in
    *..*)
        echo "read seal: path traversal is not part of the working surface" >&2
        exit 2
        ;;
esac

# Resolve symlinks for existing paths so a link cannot tunnel outside.
resolved="$target"
if [ -e "$target" ]; then
    dir=$(cd "$(dirname "$target")" && pwd -P)
    resolved="$dir/$(basename "$target")"
fi

case "$resolved" in
    "$repo_root" | "$repo_root"/*) ;;
    *)
        echo "read seal: $target is outside this repository — work only with the repo's own files (CLAUDE.md, PLAN.md, src/, reference/, tsconfig.json)" >&2
        exit 2
        ;;
esac

relative=${resolved#"$repo_root"}
relative=${relative#/}
case "$relative" in
    .envrc | flake.nix | flake.lock | .githooks | .githooks/* | .claude | .claude/* | .git | .git/*)
        echo "read seal: $relative is environment/enforcement plumbing and is not part of the working surface" >&2
        exit 2
        ;;
esac

exit 0
