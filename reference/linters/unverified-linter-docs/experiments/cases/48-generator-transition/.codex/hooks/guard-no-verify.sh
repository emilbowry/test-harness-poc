#!/usr/bin/env bash

set -euo pipefail
trap 'echo "bash guard: failure — failing closed" >&2; exit 2' ERR

payload=$(cat)


input=${payload#*'"tool_input"'}
if [ "$input" = "$payload" ]; then
    exit 0
fi
payload=$input

if printf '%s' "$payload" | grep -qE 'git[^|;&]*commit'; then
    if printf '%s' "$payload" | grep -qE -- '--no-verify|[[:space:]]-n([[:space:]\\"]|$)'; then
        echo "git commit --no-verify/-n is disabled in this repo — the pre-commit lint gate is not optional" >&2
        exit 2
    fi
fi
if printf '%s' "$payload" | grep -q 'core\.hooksPath'; then
    echo "overriding core.hooksPath is disabled in this repo — hooks are part of the environment" >&2
    exit 2
fi

if printf '%s' "$payload" | grep -qE 'git[[:space:]]+[a-z-]+'; then
    while IFS= read -r sub; do
        case "$sub" in
            status | ls-files | add | commit | diff | log | rev-parse | blame) ;;
            *)
                echo "git $sub is not part of the working loop — use status / ls-files / add / commit / diff / log only" >&2
                exit 2
                ;;
        esac
    done < <(printf '%s' "$payload" | grep -oE 'git[[:space:]]+[a-z-]+' | sed -E 's/git[[:space:]]+//')
    if printf '%s' "$payload" | grep -qE 'git[[:space:]]+log[^|;&]*[[:space:]](-p|--patch|--stat)'; then
        echo "git log with patch/stat output is not part of the working loop — plain git log only" >&2
        exit 2
    fi
fi
if printf '%s' "$payload" | grep -qE '\.envrc|flake\.(nix|lock)|\.githooks|\.claude/|\.git/|\.\./|direnv[[:space:]]+(status|export|show|edit)'; then
    echo "read seal: environment/enforcement plumbing (.envrc, flake.*, .githooks, .claude, .git) and paths outside the repo are not part of the working surface" >&2
    exit 2
fi
exit 0
