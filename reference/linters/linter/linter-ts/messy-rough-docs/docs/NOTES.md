Talk about the feasibility of using nix for this case.
Suppose I several UI libraries. Or more accurately, a UI Library that has a defined spec, and several different implementations (react, react-native, swift+swiftUI). Instead of putting them all in their own respective pack and importing them.
I want to understand whether it is possible to inject them via nix.
Currently all my toolchains are hermatically or ephemerally injected via nix and pkl. Pkl defines a universal - like config file, and based off that the relevant tool chains are injected (this includes construction of the relevant manifests like package.json).
The UI library is for internal - organisational brand alignment, not external use. The idea is instead of importing the package. We inject the library in the flake, when appropriately interpreted from our CONFIG.pkl


