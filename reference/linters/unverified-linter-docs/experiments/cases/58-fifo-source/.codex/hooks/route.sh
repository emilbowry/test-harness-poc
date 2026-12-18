#!/usr/bin/env bash
set -euo pipefail
trap 'echo "hook router: failure — failing closed" >&2; exit 2' ERR

event=${1:?usage: route.sh <event>}
payload=$(cat)

if [ -f "$CLAUDE_PROJECT_DIR/.platform-root" ]; then
    exit 0
fi

tool=$(printf '%s' "$payload" | sed -nE 's/.*"tool_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
if [ -z "$target" ]; then
    target=$(printf '%s' "$payload" | sed -nE 's/.*"path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
fi

hooks_dir="${HOOKS_DIR:-$CLAUDE_PROJECT_DIR/.claude/hooks}"
routes="$hooks_dir/routes.tsv"
if [ ! -f "$routes" ]; then
    echo "hook router: $routes is missing — failing closed" >&2
    exit 2
fi

while IFS=$'\t' read -r r_event r_tools r_glob r_script; do
    [ -n "$r_event" ] || continue
    [ "$r_event" = "$event" ] || continue
    [[ "$tool" =~ ^($r_tools)$ ]] || continue
    # shellcheck disable=SC2254
    case "$target" in
        $r_glob) ;;
        *) continue ;;
    esac
    if [ ! -f "$hooks_dir/$r_script.sh" ]; then
        echo "hook router: $r_script.sh is routed but not installed — failing closed" >&2
        exit 2
    fi
    if ! printf '%s' "$payload" | bash "$hooks_dir/$r_script.sh"; then
        exit 2
    fi
done < "$routes"

exit 0
