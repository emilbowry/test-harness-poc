{
  description = "Checked mathematical companion to the TypeScript linter thesis";

  # Use the same nixpkgs pin as org-platform/flake.lock.
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [
        "aarch64-darwin"
        "x86_64-darwin"
        "aarch64-linux"
        "x86_64-linux"
      ];
    in {
      devShells = nixpkgs.lib.genAttrs systems (system:
        let pkgs = nixpkgs.legacyPackages.${system};
        in {
          default = pkgs.mkShell {
            packages = [ pkgs.lean4 ];
            shellHook = ''
              export PROJECT_LOCAL_HOME="$PWD/.local"
              export ELAN_HOME="$PROJECT_LOCAL_HOME/elan"
            '';
          };
        });
    };
}
