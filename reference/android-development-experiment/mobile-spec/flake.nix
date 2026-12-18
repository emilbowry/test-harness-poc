{
  description = "Visaris Inspect independent software specification and verification";

  inputs = {
    # Keep the test runtime independent from the proof compiler.
    nixpkgs.url = "github:NixOS/nixpkgs/b6018f87da91d19d0ab4cf979885689b469cdd41";
    proofPackages.url = "github:NixOS/nixpkgs/082643466abda56ec087bdb1279e1e1777d9c5ca";
    # 26.05 is the last Nixpkgs branch that supports Intel Macs.
    intelDarwin.url = "github:NixOS/nixpkgs/ec62a4a1d82c8354aa61aaa377d4d513e51e466f";
    fstar = {
      url = "github:FStarLang/FStar/v2026.12.06";
      flake = false;
    };
    # GitHub source archives omit gitlinks. These are the release tag's two submodules.
    karamel = {
      url = "github:FStarLang/karamel/ba78ac75e32735a87aa9979e375b8da9a5357903";
      flake = false;
    };
    mimalloc = {
      url = "github:microsoft/mimalloc/56dc5eb80145f9a3ba7ca23d47c6a248b9d8586c";
      flake = false;
    };
    nativeCompiler.url = "github:NixOS/nixpkgs/64c08a7ca051951c8eae34e3e3cb1e202fe36786";
  };

  outputs = inputs@{ nixpkgs, nativeCompiler, proofPackages, ... }:
    let
      systems = [ "aarch64-darwin" "x86_64-darwin" "x86_64-linux" "aarch64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f system (import nixpkgs { inherit system; }));
    in
    {
      devShells = forAllSystems (system: pkgs:
        let
          toolchain = import ./proof-toolchain.nix {
            inherit inputs;
            pkgs = import (if system == "x86_64-darwin" then inputs.intelDarwin else proofPackages)
              { inherit system; };
          };
          inherit (toolchain) ocamlPackages;
          hashes = pkgs.fetchurl {
            url = "https://registry.npmjs.org/@noble/hashes/-/hashes-2.3.0.tgz";
            hash = "sha512-oN+QwyX7VSHotibwubG3kpzbwKrfnyR6OOO+3Nk/53ADL7FmgHHz4TgrbaYKvvOw09u6QTx0oiH1cNCIOuN0CQ==";
          };
          otelApi = pkgs.fetchurl {
            url = "https://registry.npmjs.org/@opentelemetry/api/-/api-1.10.0.tgz";
            hash = "sha512-lMkyes8iHrG+mk6WH7X70MdCLI2RS0FwNBY1PyQ8UemaijE2m5mv5A0Niy3HtbYTFrgkUEQjFMXmSAk2hQDuPQ==";
          };
          nodeModules = pkgs.runCommand "visaris-js-deps" {} ''
            mkdir -p "$out/@noble/hashes" "$out/@opentelemetry/api"
            tar -xf ${otelApi} -C "$out/@opentelemetry/api" --strip-components=1
            tar -xf ${hashes} -C "$out/@noble/hashes" --strip-components=1
          '';
          declarations = pkgs.runCommand "node22-declarations" {
            node = pkgs.fetchurl {
              url = "https://registry.npmjs.org/@types/node/-/node-22.20.1.tgz";
              hash = "sha512-EANqOCF9QFyra+4pfxUcX9STKJpCLjMbObVzljIJomAWSnuSIEAvyzEU53GaajbXJEgdh0iEcPL+DGvpUd4k1Q==";
            };
            undici = pkgs.fetchurl {
              url = "https://registry.npmjs.org/undici-types/-/undici-types-6.21.0.tgz";
              hash = "sha512-iwDZqg0QAGrg9Rav5H4n0M64c3mkR59cJ6wQp+7C4nI0gsmExaedaYLNO44eT4AtBBwjbTiGPMlt2Md0T9H9JQ==";
            };
          } ''
            mkdir -p "$out/node_modules/@types/node" "$out/node_modules/undici-types"
            tar -xzf "$node" -C "$out/node_modules/@types/node" --strip-components=1
            tar -xzf "$undici" -C "$out/node_modules/undici-types" --strip-components=1
          '';
          # Running checked-in tests does not require the specification compiler.
          shell = extraPackages: pkgs.mkShell {
            CONFORMANCE_OTEL = "${nodeModules}/@opentelemetry/api";
            CONFORMANCE_HASHES = "${nodeModules}/@noble/hashes";
            NODE_TYPES = "${declarations}/node_modules/@types/node";
            UNDICI_TYPES = "${declarations}/node_modules/undici-types";
            NODE_PATH = "${pkgs.typescript}/lib/node_modules:${nodeModules}";
            packages = [
              pkgs.coreutils
              pkgs.pkl
              pkgs.nodejs_22
              pkgs.quickjs-ng
              pkgs.esbuild
              pkgs.typescript
              nativeCompiler.legacyPackages.${system}.typescript-go
              pkgs.git
              pkgs.python3
              (pkgs.lua5_1.withPackages (lua: [ lua.lua-cjson ]))
            ] ++ extraPackages;

            shellHook = ''
              checkout="$(git rev-parse --show-toplevel)"
              state="''${MOBILE_SPEC_HOME:-$(dirname "$checkout")/.project-local-home/$(basename "$checkout")}"
              state="$(realpath -m "$state")"
              case "$state/" in "$checkout/"*) echo "Use an external MOBILE_SPEC_HOME" >&2; exit 1 ;; esac
              export PROJECT_LOCAL_HOME="$state"
              export XDG_CACHE_HOME="$state/cache"
              export DUNE_CACHE_ROOT="$state/dune-cache"
              mkdir -p -m 700 "$PROJECT_LOCAL_HOME" "$XDG_CACHE_HOME" "$DUNE_CACHE_ROOT"
              unset state
            '';
          };
        in
        {
          runtime = shell [];
          default = shell [];
          proof = shell [
            toolchain.fstar
            toolchain.z3
            pkgs.gnumake
            ocamlPackages.ocaml
            toolchain.dune
            ocamlPackages.findlib
            ocamlPackages.batteries
            ocamlPackages.zarith
            ocamlPackages.stdint
            ocamlPackages.ppx_deriving
            ocamlPackages.ppx_deriving_yojson
            ocamlPackages.yojson
          ];
        });
    };
}
