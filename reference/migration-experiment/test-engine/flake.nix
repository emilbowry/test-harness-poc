{
  description = "F* test engine functional conformance runner";
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/082643466abda56ec087bdb1279e1e1777d9c5ca";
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
  };
  outputs = inputs@{ nixpkgs, ... }:
    let
      each = f: nixpkgs.lib.genAttrs [ "aarch64-darwin" "x86_64-darwin" "x86_64-linux" "aarch64-linux" ]
        (system: let source = if system == "x86_64-darwin" then inputs.intelDarwin else nixpkgs;
                 in f (import source { inherit system; }));
      toolchain = pkgs: import ./proof-toolchain.nix { inherit pkgs inputs; };
      verifier = pkgs: let t = toolchain pkgs; in [ t.fstar t.z3 ];
      engine = pkgs: let t = toolchain pkgs; in pkgs.runCommandCC "test-engine" {
        nativeBuildInputs = verifier pkgs ++ [
          t.ocamlPackages.ocaml t.ocamlPackages.findlib pkgs.makeWrapper
        ];
      } ''
        mkdir -p "$out/checked" "$out/bin"
        cp ${./src}/core/*.fst ${./src}/app/*.fst .
        verify() {
          fstar.exe --include "${t.fstar}/lib/fstar/fstarc" --cache_checked_modules \
            --cache_dir "$out/checked" --warn_error +241 "$@"
        }
        for module in Model Text TreeCheck Verdict Coverage Proofs OperatingSystem Runtime Configuration Conformance Engine; do
          verify "$module.fst"
        done
        verify --codegen OCaml --custard_main Engine.main Engine.fst -o Driver.ml
        ocamlfind ocamlopt -thread -package fstar.compiler -linkpkg Driver.ml -o "$out/bin/test-engine"
        wrapProgram "$out/bin/test-engine" \
          --prefix PATH : "${pkgs.lib.makeBinPath [ pkgs.coreutils pkgs.git pkgs.pkl ]}"
      '';
    in {
      devShells = each (pkgs: {
        default = pkgs.mkShell {
          packages = verifier pkgs ++ (let t = toolchain pkgs; in [
            t.ocamlPackages.ocaml t.ocamlPackages.findlib t.dune pkgs.git pkgs.coreutils
          ]);
          shellHook = ''
            checkout="$(git rev-parse --show-toplevel)"
            state="''${TEST_ENGINE_HOME:-$(dirname "$checkout")/.project-local-home/test-engine}"
            state="$(realpath -m "$state")"
            case "$state/" in "$checkout/"*) echo "Use an external TEST_ENGINE_HOME" >&2; exit 1 ;; esac
            export PROJECT_LOCAL_HOME="$state" XDG_CACHE_HOME="$state/cache" TMPDIR="$state/tmp"
            mkdir -p -m 700 "$state" "$XDG_CACHE_HOME" "$TMPDIR"
          '';
        };
      });
      checks = each (pkgs: { default = engine pkgs; });
      packages = each (pkgs: { default = engine pkgs; });
    };
}
