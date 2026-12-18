#!/usr/bin/env bash
set -euo pipefail
trap 'echo "codex hook router: failure — failing closed" >&2; exit 2' ERR

event=${1:?usage: codex-route.sh <event>}
payload=$(cat)

if [ -n "${CODEX_PROJECT_DIR:-}" ]; then
    repo_root=$CODEX_PROJECT_DIR
else
    repo_root=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
fi

export CLAUDE_PROJECT_DIR=$repo_root
export HOOKS_DIR="$repo_root/.codex/hooks"

tool=$(printf '%s' "$payload" | sed -nE 's/.*"tool_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
target=$(printf '%s' "$payload" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
if [ -z "$target" ]; then
    target=$(printf '%s' "$payload" | sed -nE 's/.*"path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -1)
fi

case "$tool" in
    apply_patch)
        route_tool=Write
        ;;
    exec_command)
        route_tool=Bash
        ;;
    *)
        route_tool=$tool
        ;;
esac

patch_targets() {
    printf '%s' "$payload" |
        sed 's/\\n/\
/g' |
        sed -nE \
            -e 's/^\*\*\* (Add|Update|Delete) File: (.*)$/\2/p' \
            -e 's/^\*\*\* Move to: (.*)$/\1/p'
}

absolute_target() {
    case "$1" in
        /*) printf '%s\n' "$1" ;;
        *) printf '%s/%s\n' "$repo_root" "$1" ;;
    esac
}

if [ -z "$target" ] && [ "$tool" = "apply_patch" ]; then
    targets=$(patch_targets | sort -u)
else
    targets=$target
fi

if [ "$tool" = "apply_patch" ] && [ -z "$targets" ]; then
    echo "codex hook router: apply_patch target could not be read — failing closed" >&2
    exit 2
fi

routes="$HOOKS_DIR/routes.tsv"
if [ ! -f "$routes" ]; then
    echo "codex hook router: $routes is missing — failing closed" >&2
    exit 2
fi

cd "$repo_root"
while IFS= read -r routed_target; do
    if [ -n "$routed_target" ]; then
        routed_target=$(absolute_target "$routed_target")
    fi
    routed_payload=$payload
    if [ -n "$routed_target" ]; then
        routed_payload='{"tool_name":"'"$route_tool"'","tool_input":{"file_path":"'"$routed_target"'"}}'
    fi
    while IFS=$'\t' read -r r_event r_tools r_glob r_script; do
        [ -n "$r_event" ] || continue
        [ "$r_event" = "$event" ] || continue
        [[ "$route_tool" =~ ^($r_tools)$ ]] || continue
        case "$routed_target" in
            $r_glob) ;;
            *) continue ;;
        esac
        if [ ! -f "$HOOKS_DIR/$r_script.sh" ]; then
            echo "codex hook router: $r_script.sh is routed but not installed — failing closed" >&2
            exit 2
        fi
        if ! printf '%s' "$routed_payload" | bash "$HOOKS_DIR/$r_script.sh"; then
            exit 2
        fi
    done < "$routes"
done <<< "$targets"

exit 0
