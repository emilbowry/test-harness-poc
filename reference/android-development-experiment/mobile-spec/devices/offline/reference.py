"""Build an isolated CLI around the frozen application runtime, never the installed app."""
from pathlib import Path
import os
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "framework"))
from engine import legacy, swift

def build(repo, dest):
    dest = dest.resolve()
    assert dest.is_relative_to(Path(os.environ["PROJECT_LOCAL_HOME"]).resolve())
    stage = dest / "source"
    if not stage.exists():
        legacy._archive(repo, legacy.BASELINE, stage, "libraries")
    lib = stage / "libraries/data-model/applied/local-data/Sources/VisarisLocalData"
    bundle = lib / "Resources/local-data-javascriptcore.iife.js"
    if not bundle.exists():
        legacy._resources(stage)
    shutil.copyfile(bundle, dest / bundle.name)
    cache = Path(os.environ["PROJECT_LOCAL_HOME"]) / "spm"
    legacy.seed_cache(repo, cache)
    framework = dest / "SQLCipher.xcframework/macos-arm64_x86_64"
    if not framework.exists():
        archive, = (cache / "artifacts").glob("*SQLCipher_swift_releases_download_4_18_0_SQLCipher_xcframework_zip")
        subprocess.run(["/usr/bin/unzip", "-q", archive, "SQLCipher.xcframework/macos-*", "-d", dest], check=True)
    sources = []
    for path in sorted(lib.glob("*.swift")):
        if path.stem == "LocalDataEncryptionKeyStore":
            continue
        extension = HERE / (path.stem + ".swift.inc")
        if extension.exists():
            source = dest / path.name
            source.write_text(path.read_text() + "\n" + extension.read_text())
            path = source
        sources.append(path)
    subprocess.run(["/usr/bin/xcrun", "swiftc", "-swift-version", "6", "-module-cache-path", dest / "cache",
                    "-parse-as-library", "-whole-module-optimization", "-F", framework, "-framework", "SQLCipher",
                    "-Xlinker", "-rpath", "-Xlinker", framework, *sources, HERE / "Trial.swift",
                    HERE / "Reference.swift", "-o", dest / "probe"], cwd=dest, env=swift._environment(dest), check=True)

if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
