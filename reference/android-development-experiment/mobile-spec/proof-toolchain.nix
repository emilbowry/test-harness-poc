# Build the upstream F* recipe with the same OCaml package set as its consumers.
{ pkgs, inputs }:
let
  inherit (pkgs) lib;
  ocamlPackages = pkgs.ocaml-ng.ocamlPackages_latest;
  # The Intel package collection predates Z3 5.3.0. Use the solver set from
  # the pinned F* release there and Nixpkgs' matching native builds elsewhere.
  z3 = if pkgs.stdenv.hostPlatform.system == "x86_64-darwin"
       then pkgs.callPackage "${inputs.fstar}/.nix/z3.nix" { }
       else pkgs.fstar.z3;
  dune = pkgs.dune.overrideAttrs (final: _: {
    version = "3.25.0";
    src = pkgs.fetchurl {
      url = "https://github.com/ocaml/dune/releases/download/${final.version}/dune-${final.version}.tbz";
      hash = "sha256-HXBnefqEBXaaGuZn5LqvQiDth+ydi+nU/qDPdb15ATs=";
    };
  });
  karamel = pkgs.callPackage "${inputs.karamel}/.nix/karamel.nix" {
    inherit ocamlPackages z3;
    version = inputs.karamel.rev;
    fstar = null; # Only the declared OCaml dependency list is needed.
  };
  upstream = ocamlPackages.callPackage "${inputs.fstar}/.nix/fstar.nix" {
    inherit z3;
    buildDunePackage = ocamlPackages.buildDunePackage.override { dune_3 = dune; };
    version = lib.removeSuffix "\n" (builtins.readFile "${inputs.fstar}/version.txt");
    karamel-src = inputs.karamel;
    mimalloc-src = inputs.mimalloc;
    karamelOcamlDeps = karamel.propagatedBuildInputs;
    ocamlLibraryPath = lib.makeSearchPath "lib/ocaml/${ocamlPackages.ocaml.version}/site-lib/stublibs"
      (with ocamlPackages; [ num zarith stdint ]);
  };
  fstar = upstream.overrideAttrs (old: {
    outputs = [ "out" ];
    propagatedBuildInputs = old.propagatedBuildInputs ++ old.buildInputs;
    env = (old.env or {}) // {
      FSTAR_VERSION = old.version;
      FSTAR_COMMIT = inputs.fstar.rev;
      GIT_REV = inputs.karamel.rev;
    };
    # Make the signed all-ones proof use the existing unsigned lemma
    # explicitly. The solver can miss that instantiation on Apple Silicon.
    # Its statement and every verification check stay unchanged.
    postPatch = (old.postPatch or "") + ''
      substituteInPlace ulib/FStar.Int.fst \
        --replace-fail 'let ones_to_vec_lemma #n i = ()' \
          'let ones_to_vec_lemma #n i = FStar.UInt.ones_to_vec_lemma #n i'
    '';
    installPhase = old.installPhase + ''
      mkdir -p "$OCAMLFIND_DESTDIR"
      ln -s "$out/lib/fstar" "$OCAMLFIND_DESTDIR/fstar"
    '';
  });
in
{ inherit ocamlPackages dune z3 fstar; }
