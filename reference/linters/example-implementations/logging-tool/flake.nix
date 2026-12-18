{
  description = "SWR 701 Logging Tool - documentation and desktop proof-of-concept environment";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "aarch64-darwin" "x86_64-darwin" "aarch64-linux" "x86_64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAllSystems (pkgs:
        let
          questrial = pkgs.runCommand "questrial-font"
            {
              src = pkgs.fetchurl {
                url = "https://github.com/google/fonts/raw/main/ofl/questrial/Questrial-Regular.ttf";
                hash = "sha256-Dufy3rq7E3c/04Rosxgg4R/KICqPmMTYC2/8t5aJm28=";
              };
            } ''
            install -Dm644 "$src" "$out/share/fonts/truetype/Questrial-Regular.ttf"
          '';
        in
        {
          default = pkgs.mkShell {
            packages = [
              pkgs.nodejs_24
              pkgs.pandoc
              pkgs.python3
            ];
            # PDF rendering uses a locally installed Chromium-based browser
            # (see generate-pdfs.sh); the font is injected via @font-face
            # from this pinned path so output does not depend on the fonts
            # installed on the machine.
            QUESTRIAL_TTF = "${questrial}/share/fonts/truetype/Questrial-Regular.ttf";
            shellHook = ''
              SWR_PROJECT_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
              export PROJECT_LOCAL_HOME="$SWR_PROJECT_ROOT/.project-local-home"
              export npm_config_cache="$PROJECT_LOCAL_HOME/npm-cache"
              export ELECTRON_CACHE="$PROJECT_LOCAL_HOME/electron-cache"
              export XDG_CACHE_HOME="$PROJECT_LOCAL_HOME/xdg-cache"
              mkdir -p "$npm_config_cache" "$ELECTRON_CACHE" "$XDG_CACHE_HOME"
            '';
          };
        });
    };
}
