"""Build the reference application from Git objects outside either checkout."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from threading import Lock


BASELINE = "c96c3a1919aede3645a0877c4ada42be2d0d758e"
APPLICATION = Path("mobile/ios/VisarisInspect/Application")
TCA = "swift-composable-architecture"


def _git(repo, *args):
    return subprocess.check_output(["git", "--no-replace-objects", "-C", repo, *args])


def _archive(repo, revision, destination, *paths):
    destination.mkdir(parents=True, exist_ok=True)
    data = _git(repo, "archive", "--format=tar", revision, "--", *paths)
    subprocess.run(["tar", "-xf", "-", "-C", destination], input=data, check=True)


def _caches(repo):
    if root := os.environ.get("MOBILE_SPEC_SWIFTPM_CACHE"):
        yield Path(root)
    yield Path.home() / "Library/Caches/org.swift.swiftpm"
    yield from sorted(repo.glob(".local/releases/*/apple/SourcePackages"), reverse=True)


def _mirror(repo, pin):
    name = pin["location"].split("/")[-1].removesuffix(".git")
    revision = pin["state"]["revision"]
    for root in _caches(repo):
        for mirror in root.glob(f"repositories/{name}-????????"):
            # Apple and swiftlang mirrors of SwiftSyntax can share a commit,
            # but SwiftPM looks up its cache by the precise repository URL.
            origin = subprocess.run(["git", "-C", mirror, "config", "--get", "remote.origin.url"],
                                    capture_output=True, text=True).stdout.strip()
            if origin.removesuffix(".git") != pin["location"].removesuffix(".git"):
                continue
            if subprocess.run(["git", "--no-replace-objects", "-C", mirror,
                               "cat-file", "-e", revision], stderr=subprocess.DEVNULL).returncode == 0:
                return mirror
    return None


_cache_lock = Lock()


def seed_cache(repo: Path, cache: Path) -> None:
    """Reuse available locked dependencies without mutating Xcode's caches."""
    with _cache_lock:
        _seed_cache(repo, cache)


def _seed_cache(repo: Path, cache: Path) -> None:
    lock = json.loads(_git(repo, "show", f"{BASELINE}:{APPLICATION}/Package.resolved"))
    pins = {pin["identity"]: pin for pin in lock["pins"]}
    for pin in pins.values():
        mirror = _mirror(repo, pin)
        if mirror and not (dest := cache / "repositories" / mirror.name).exists():
            shutil.copytree(mirror, dest, symlinks=True)

    sql = pins["sqlcipher.swift"]["state"]["version"].replace(".", "_")
    syntax = pins["swift-syntax"]["state"]["version"]
    for root in _caches(repo):
        for pattern in (f"artifacts/*_SQLCipher_swift_releases_download_{sql}_SQLCipher_xcframework_zip",
                        f"prebuilts/swift-syntax/{syntax}/swiftlang-*"):
            for source in root.glob(pattern):
                dest = cache / source.relative_to(root)
                if source.is_file() and not dest.exists():
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, dest)


def _resources(stage):
    subprocess.run(["bash", "libraries/ui/ui-swift/prepare-resources.sh"], cwd=stage, check=True)
    # Reuse the archived entry points and aliases with the specification's Nix
    # esbuild and NODE_PATH. The archived scripts otherwise invoke direnv.
    for name, module in (("local-data", "VisarisLocalData"), ("reporting", "VisarisReporting")):
        lib = stage / "libraries/data-model/applied" / name
        script = (lib / "build-javascriptcore.sh").read_text()
        aliases = re.findall(r'--alias:([^=]+)="\$repository_root/([^"]+)"', script)
        out = lib / "Sources" / module / "Resources" / f"{name}-javascriptcore.iife.js"
        subprocess.run([
            "esbuild", lib / "src/javascriptcore.ts",
            *(f"--alias:{key}={stage / path}" for key, path in aliases),
            "--bundle", "--format=iife", f"--global-name={module}JavaScriptCore",
            "--platform=neutral", "--target=es2022", f"--outfile={out}",
        ], cwd=stage, check=True)


def prepare(repo: Path, stage: Path) -> Path:
    """Return a fresh SwiftPM dependency and stage its locked TCA alongside it."""
    stage = stage.resolve()
    if stage.exists() and any(stage.iterdir()):
        raise ValueError(f"Expected an empty reference build directory at {stage}")
    _archive(repo, BASELINE, stage, APPLICATION, "libraries")
    app = stage / APPLICATION
    pins = json.loads((app / "Package.resolved").read_text())["pins"]
    tca = next(pin for pin in pins if pin["identity"] == TCA)
    mirror = _mirror(repo, tca)
    if not mirror:
        raise FileNotFoundError(f"Set MOBILE_SPEC_SWIFTPM_CACHE to a SwiftPM cache containing "
                                f"{TCA} at {tca['state']['revision']}")
    _archive(mirror, tca["state"]["revision"], stage / TCA, "Package.swift", "Sources")
    # Swift 6.4 diagnoses TCA 1.25.5's isolated key path in NavigationStack.
    # Limit compatibility mode to that library. Both the application and the
    # external test target retain Swift 6, and all Swift sources stay intact.
    with (stage / TCA / "Package.swift").open("a") as manifest:
        manifest.write('\n#if compiler(>=6.4)\n'
                       'package.targets.first { $0.name == "ComposableArchitecture" }?'
                       '.swiftSettings?.append(.swiftLanguageMode(.v5))\n#endif\n')
    _resources(stage)
    return app


def controlled_clock(stage, port):
    """Redirect only the selected clock reads in a disposable pinned archive."""
    library = stage / "libraries/data-model/applied/local-data/Sources/VisarisLocalData"
    application = stage / APPLICATION / "Sources/VisarisInspectApplication"

    def redirect(path, old, new):
        source = path.read_text()
        if source.count(old) != 1 or path.is_symlink():
            raise ValueError(f"Frozen clock boundary changed at {path}")
        path.write_text(source.replace(old, new))

    shutil.copyfile(port, library / "ObservationClock.swift")
    worker = application / "Worker/WorkerFeature.swift"
    redirect(worker, "Task.sleep(for: .seconds(reconnectSeconds))",
             r"ObservationClock.wait(\.reconnect, for: .seconds(reconnectSeconds))")
    redirect(worker, "Task.sleep(for: WorkerObservationInterest.renewalInterval)",
             r"ObservationClock.wait(\.renewal, for: WorkerObservationInterest.renewalInterval)")
    scheduler = application / "Platform/Outbound/OutboundRetryScheduler.swift"
    redirect(scheduler, "import Foundation", "import Foundation\nimport VisarisLocalData")
    redirect(scheduler, "Task.sleep(for: interval)", r"ObservationClock.wait(\.outbound, for: interval)")
    # Observe an untimed park after registration. Do not manufacture a
    # timeout or release the continuation on behalf of the scheduler.
    redirect(scheduler, "continuation in parked = continuation }",
             "continuation in parked = continuation; if duration == nil { ObservationClock.idle() } }")
    redirect(library / "LocalDataRuntime.swift", "try nativePorts.install(in: context)",
             """try nativePorts.install(in: context)
        if let clock = ObservationClock.current {
            let now: @convention(block) () -> Double = { clock.milliseconds() }
            context.setObject(now, forKeyedSubscript: "fixtureTime" as NSString)
            context.evaluateScript("Date.now = fixtureTime")
        }""")
