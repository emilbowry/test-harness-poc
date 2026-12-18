#!/usr/bin/env bash
# Regenerates PDF renders of the project documents (run inside the flake
# devShell: `nix develop -c ./generate-pdfs.sh`, or directly with direnv).
#
# markdown -> html is done by pandoc (from the flake); html -> pdf uses a
# locally installed Chromium-based browser, because the documents embed a
# flex/grid-heavy HTML mockup that only a browser engine lays out correctly.
set -euo pipefail
cd "$(dirname "$0")"

DOCS=(
#   "SWR-SRS.initial.md"
#   "SYSTEM-OUTLINE.md"
  "SWR-Class-701-Logging-Tool-Methodology.md"
  "SWR-Class-701-Logging-Tool-Software-Requirements-Specification.md"
)

find_chrome() {
  if [ -n "${CHROME:-}" ]; then echo "$CHROME"; return; fi
  local candidates=(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
    "$(command -v chromium || true)"
    "$(command -v google-chrome || true)"
  )
  for c in "${candidates[@]}"; do
    if [ -n "$c" ] && [ -x "$c" ]; then echo "$c"; return; fi
  done
  echo "error: no Chromium-based browser found; set CHROME=/path/to/browser" >&2
  exit 1
}
CHROME_BIN=$(find_chrome)

build_dir=$(mktemp -d)
trap 'rm -rf "$build_dir"' EXIT

# Bare template: pandoc's default one injects its own body styling
# (max-width, padding) that fights the document style below. <base> makes
# relative resources (the UI photo) resolve from the repo root.
cat > "$build_dir/template.html" <<'EOF'
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<base href="$baseurl$" />
<title>$pagetitle$</title>
$for(header-includes)$
$header-includes$
$endfor$
</head>
<body>
$body$
</body>
</html>
EOF

# The nix-pinned Questrial font (path exported by the devShell) so the PDF
# does not depend on fonts installed on the machine.
cat > "$build_dir/style.html" <<EOF
<style>
@font-face {
    font-family: 'Questrial';
    src: url('file://${QUESTRIAL_TTF:?run inside the flake devShell}') format('truetype');
}
</style>
EOF
cat >> "$build_dir/style.html" <<'EOF'
<style>
* {
    font-family: 'Questrial', 'Century Gothic', CenturyGothic, AppleGothic, sans-serif;

}
body {margin: 4.27%}
h1 {
    color: #ad220b;

}
h2 {
    color: #ad220b;
}
h3 {
    color: #1cade4;
}
h4 {
    color: #000000;
}
</style>
<style>
/* PDF-build presentation only, not part of the document style. */
@page { size: A4; margin: 10mm; }
img { max-width: 100%; height: auto; }
/* The CL701 UI mockup is a fixed 1100px-wide element; give it its own page
   and scale it to the printable width. */
div[style*="width: 1100px"] {
    transform: scale(0.59);
    transform-origin: top left;
    break-before: page;
}
</style>
EOF

for doc in "${DOCS[@]}"; do
  base="${doc%.md}"
  # Requirement indices ("- 4. The tool shall ...") are literal text, but
  # pandoc parses the number as a nested ordered list. Escape the final dot
  # so the index survives verbatim.
  sed -E 's/^([[:space:]]*- )([0-9]+(\.[0-9]+)*)\. /\1\2\\. /' "$doc" \
    > "$build_dir/$base.pre.md"
  # -markdown_in_html_blocks: keep raw HTML blocks verbatim instead of
  # re-parsing their indented contents as markdown code blocks.
  pandoc "$build_dir/$base.pre.md" \
    --standalone \
    --from markdown-markdown_in_html_blocks \
    --to html5 \
    --template "$build_dir/template.html" \
    --include-in-header "$build_dir/style.html" \
    --variable "baseurl=file://$PWD/" \
    --metadata "pagetitle=$base" \
    --output "$build_dir/$base.html"
  "$CHROME_BIN" \
    --headless \
    --disable-gpu \
    --no-first-run \
    --user-data-dir="$build_dir/chrome-profile" \
    --allow-file-access-from-files \
    --no-pdf-header-footer \
    --print-to-pdf="$PWD/$base.pdf" \
    "file://$build_dir/$base.html" 2>/dev/null
  echo "wrote $base.pdf"
done
