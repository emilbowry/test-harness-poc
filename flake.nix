{
  description = "Pocket cross-platform F* requirement harness";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  # Pin only the engine sources and toolchain recipe. The sibling checkout
  # may have unrelated working changes, so the full checkout is not an input.
  inputs.engineSrc = { url = "path:/Users/emilbowry/visaris-inspect/side-projects/test-engine/src"; flake = false; };
  inputs.engineRecipe = { url = "path:/Users/emilbowry/visaris-inspect/side-projects/test-engine/proof-toolchain.nix"; flake = false; };
  inputs.intelDarwin.url = "github:NixOS/nixpkgs/ec62a4a1d82c8354aa61aaa377d4d513e51e466f";
  inputs.proofPkgs.url = "github:NixOS/nixpkgs/082643466abda56ec087bdb1279e1e1777d9c5ca";
  inputs.fstar = { url = "github:FStarLang/FStar/v2026.12.06"; flake = false; };
  inputs.karamel = { url = "github:FStarLang/karamel/ba78ac75e32735a87aa9979e375b8da9a5357903"; flake = false; };
  inputs.mimalloc = { url = "github:microsoft/mimalloc/56dc5eb80145f9a3ba7ca23d47c6a248b9d8586c"; flake = false; };

  outputs = inputs@{ nixpkgs, engineSrc, engineRecipe, proofPkgs, ... }:
    let
      each = nixpkgs.lib.genAttrs [ "aarch64-darwin" "x86_64-darwin" "aarch64-linux" "x86_64-linux" ];
      forSystem = system:
      let
        intelMac = system == "x86_64-darwin";
        pkgs = (if intelMac then inputs.intelDarwin else nixpkgs).legacyPackages.${system};
        engine = import engineRecipe {
          pkgs = (if intelMac then inputs.intelDarwin else proofPkgs).legacyPackages.${system};
          inherit inputs;
        };
        inherit (engine) fstar z3 ocamlPackages;
        web = pkgs.runCommand "submission-react" {} (nixpkgs.lib.concatStringsSep "\n"
          (nixpkgs.lib.mapAttrsToList (name: src: ''
            mkdir -p "$out/node_modules/${name}"
            tar xzf ${pkgs.fetchurl src} --strip-components=1 -C "$out/node_modules/${name}"
          '') (builtins.fromJSON (builtins.readFile ./targets/react/npm.json))));
        tools = [ fstar z3 ocamlPackages.ocaml ocamlPackages.findlib pkgs.coreutils pkgs.socat pkgs.libxml2.bin pkgs.curl ];
        clients = with pkgs; lib.optionals (system == "aarch64-darwin") [ nodejs esbuild typescript gradle_8 jdk21 kotlin xcodegen ];
        vars = {
          COMPILER_INCLUDE = "${fstar}/lib/fstar/fstarc";
        } // pkgs.lib.optionalAttrs (system == "aarch64-darwin") {
          WEB_MODULES = "${web}/node_modules";
          PLAYWRIGHT_CORE = "${pkgs.playwright-driver}";
          JAVA_HOME = pkgs.jdk21.home;
          POCKET_SDK = "/nix/store/irkyjavwmvk6i75i0m9s3vhsznjjmfah-androidsdk/libexec/android-sdk";
          POCKET_MAVEN = "/nix/store/9csg5ic72fsify1jzmfdz1f4ybhcwyfa-visaris-android-maven-repository";
        };
        modules = [
          "Model" "Text" "TreeCheck" "Verdict" "Coverage" "Proofs" "OperatingSystem" "Runtime"
          "Generate" "Domain" "Tagged" "Judge" "Comparison" "Elaborate" "Readback" "Submission" "Variables"
          "Contrast" "Interpret" "Recover" "Plan" "LivePlan" "LiveJudge" "Host" "Vocabulary"
          "Ears" "TaggedReader" "XmlReader" "Evidence" "Regression" "Fixture" "Devices"
          "Interactions" "Capture" "Receipts" "Pocket"
        ];
        pocket = pkgs.runCommandCC "pocket" {
          nativeBuildInputs = tools ++ [ pkgs.makeWrapper ];
        } ''
          cp ${engineSrc}/core/*.fst ${engineSrc}/app/{Text,OperatingSystem,Runtime}.fst .
          cp ${./engine}/*/*.fst ${./checks}/Regression.fst .
          mkdir -p "$out/bin" "$out/checked"
          for module in ${builtins.concatStringsSep " " modules}; do
            fstar.exe --include "${vars.COMPILER_INCLUDE}" --cache_checked_modules \
              --cache_dir "$out/checked" --warn_error +241 "$module.fst"
          done
          fstar.exe --include "${vars.COMPILER_INCLUDE}" --cache_checked_modules \
            --cache_dir "$out/checked" --codegen OCaml --custard_main Pocket.main Pocket.fst -o Driver.ml
          ocamlfind ocamlopt -thread -package fstar.compiler -linkpkg Driver.ml -o "$out/bin/pocket"
          wrapProgram "$out/bin/pocket" \
            --prefix PATH : "${pkgs.lib.makeBinPath (tools ++ clients ++ [ pkgs.git ])}" \
            ${nixpkgs.lib.concatStringsSep " " (nixpkgs.lib.mapAttrsToList
              (name: value: "--set ${name} ${nixpkgs.lib.escapeShellArg value}") vars)}
        '';
        shell = pkgs.mkShellNoCC (vars // {
          packages = [ pocket ] ++ tools ++ clients;
          shellHook = ''export PROJECT_LOCAL_HOME="$PWD/.cache/home"'';
        });
      in { inherit pocket shell; };
    in {
      packages = each (system: { default = (forSystem system).pocket; });
      apps = each (system: { default = { type = "app"; program = "${(forSystem system).pocket}/bin/pocket"; }; });
      devShells = each (system: let env = (forSystem system).shell; in { default = env; clients = env; });
    };
}
