{
  description = "External Visaris migration acceptance suite";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/082643466abda56ec087bdb1279e1e1777d9c5ca";
  inputs.intelDarwin.url = "github:NixOS/nixpkgs/ec62a4a1d82c8354aa61aaa377d4d513e51e466f";
  outputs = { nixpkgs, intelDarwin, ... }:
    let each = nixpkgs.lib.genAttrs [ "aarch64-darwin" "x86_64-darwin" "x86_64-linux" "aarch64-linux" ];
    in {
      devShells = each (system:
        let
          pkgs = import (if system == "x86_64-darwin" then intelDarwin else nixpkgs) { inherit system; };
          tsc = if system == "x86_64-darwin" then
            pkgs.callPackage "${nixpkgs}/pkgs/by-name/ty/typescript_7" { }
            else pkgs.typescript;
          # The monitor and the pinned applications use one checksummed Go
          # dependency set. The runner can only load modules from this store.
          monitor = pkgs.buildGoModule {
            name = "migration-monitor";
            src = ./support/infra;
            proxyVendor = true;
            vendorHash = "sha256-FuI+I/FeknEEcm5huMNcAmbvCM461N84aC6b0JkeGvg=";
            postInstall = "mv $out/bin/monitor $out/bin/migration-monitor";
          };
          # Product dependencies, test runtime validators and matching declarations.
          # No product JS, lifecycle hooks or npm global installation.
          modules = builtins.fromJSON (builtins.readFile ./modules.json);
          unpack = name: spec: ''
            mkdir -p "$out/${name}"
            tar -xzf ${pkgs.fetchurl spec} -C "$out/${name}" --strip-components=1
          '';
          deps = pkgs.runCommand "visaris-acceptance-modules" {} (builtins.concatStringsSep "\n"
            (pkgs.lib.mapAttrsToList unpack modules) + ''
              ln -s ${pkgs.playwright-driver} "$out/node_modules/playwright-core"
            '');
        in {
          default = pkgs.mkShell {
            packages = with pkgs; [ coreutils git pkl nodejs_26 esbuild tsc go monitor valkey poppler-utils jq kotlin ];
            MIGRATION_KOTLIN_HOME = "${pkgs.kotlin}";
            PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
            PLAYWRIGHT_BROWSERS_PATH = if pkgs.stdenv.hostPlatform.isDarwin then "" else "${pkgs.playwright-driver.browsers-chromium}";
            MIGRATION_GO_PROXY = "file://${monitor.goModules}";
            NODE_PATH = "${deps}/node_modules";
            shellHook = ''
              checkout="$(git rev-parse --show-toplevel)"
              state="$(realpath -m "''${MIGRATION_SPEC_HOME:-$(dirname "$checkout")/.project-local-home/migration-spec}")"
              case "$state/" in "$checkout/"*) echo "Use an external MIGRATION_SPEC_HOME" >&2; exit 1 ;; esac
              export PROJECT_LOCAL_HOME="$state" XDG_CACHE_HOME="$state/cache" TMPDIR="$state/tmp"
              export GOCACHE="$state/go-build" GOPATH="$state/go" GOPROXY="$MIGRATION_GO_PROXY" GOSUMDB=off GOTOOLCHAIN=local
              export GRADLE_USER_HOME="$state/gradle"
              mkdir -p -m 700 "$state" "$TMPDIR" "$XDG_CACHE_HOME" "$GOCACHE" "$GOPATH" "$GRADLE_USER_HOME"
              dest="$checkout/node_modules"
              if test -L "$dest" && [[ "$(readlink "$dest")" == /nix/store/*-visaris-acceptance-modules/node_modules ]]; then
                ln -sfn "$NODE_PATH" "$dest"
              elif ! test -e "$dest" && ! test -L "$dest"; then
                ln -s "$NODE_PATH" "$dest"
              else
                echo "Refusing to replace unmanaged $dest" >&2
                exit 1
              fi
              export PATH="$(dirname "$(dirname "$(dirname "$checkout")")")/side-projects/.project-local-home/test-engine/result/bin:$PATH"
            '';
          };
        });
    };
}
