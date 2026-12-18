#!/usr/bin/env bash
# Colocated esbuild build/serve for the Visaris Competency Log SPA (mk5a-competency/).
# Stopgap before the bundler is extracted into org-platform.
# React/react-dom resolve from the pinned store (same path the platform
# renders into tsconfig); esbuild itself is run ephemerally via `nix run`.
set -euo pipefail
cd "$(dirname "$0")"

# Derive the pinned node_modules dir from the rendered tsconfig and expose it
# as ./node_modules so esbuild's node resolution finds react/react-dom.
NM="$(node -e 'const t=require("./tsconfig.json");const p=t.compilerOptions.paths.react[0];process.stdout.write(p.split("/@types/")[0])')"
ln -sfn "$NM" node_modules
mkdir -p dist-web

MODE="${1:-build}"
COMMON=(src/main/main.tsx --bundle --outfile=dist-web/bundle.js
    --jsx=automatic --format=iife --loader:.pdf=file --log-level=info)

if [ "$MODE" = "serve" ]; then
    exec nix run nixpkgs#esbuild -- "${COMMON[@]}" --servedir=. --serve=8000
else
    exec nix run nixpkgs#esbuild -- "${COMMON[@]}"
fi
