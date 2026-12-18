{
    description = "Isolated executable linter thesis experiments";
    inputs.org-platform.url = "path:./platform-source";
    outputs = { self, org-platform }:
        let
            source = builtins.path {
                path = org-platform.outPath;
                name = "linter-thesis-platform-source";
            };
            systems = [
                "aarch64-darwin"
                "x86_64-darwin"
                "aarch64-linux"
                "x86_64-linux"
            ];
            eachSystem = function:
                org-platform.inputs.nixpkgs.lib.genAttrs systems
                    (system: function
                        org-platform.inputs.nixpkgs.legacyPackages.${system});
            platform = {
                outPath = source;
                packages = eachSystem (pkgs: {
                    default = import (source + "/nix/linter-ts.nix") {
                        inherit pkgs;
                        self = platform;
                    };
                });
            };
        in {
            devShells = eachSystem (pkgs: {
                default = import (source + "/nix/dev-shell.nix") {
                    inherit pkgs;
                    self = platform;
                };
            });
        };
}
