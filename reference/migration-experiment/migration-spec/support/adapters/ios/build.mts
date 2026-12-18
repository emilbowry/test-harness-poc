import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { z } from "zod"
import { Blocked, BuildError, Failure, decode, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"

type Native = ReturnType<Operations["nativeBindings"]>
export type Domain = "Session" | "Placement" | "Annotation" | "Templates" | "Navigation" | "Regression" | "Core" | "Rollback"
const support = resolve(import.meta.dirname, "../../native")
const application = "mobile/ios/VisarisInspect/Application"
const sharedWorker = "mobile/shared/VisarisInspectWorker"
const localData = "libraries/data-model/applied/local-data/Sources/VisarisLocalData"
const tca = "swift-composable-architecture"
const read = (path: string) => readFileSync(path, "utf8")
const pins = z.object({ pins: z.array(z.object({
  identity: z.string(), location: z.string(), state: z.object({ revision: z.string(), version: z.string().optional() }),
})) })

function host(apple: string) {
  if (process.platform !== "darwin") throw new Blocked("Apple SDK is required")
  const developer = [process.env.MIGRATION_XCODE, "/Applications/Xcode.app/Contents/Developer",
    join(homedir(), "Applications/Xcode-beta.app/Contents/Developer")].find(path => path && existsSync(path))
  if (!developer) throw new Blocked("Apple SDK is unavailable")
  const home = join(apple, "home")
  mkdirSync(home, { recursive: true })
  return {
    PATH: "/usr/bin:/bin:/usr/sbin:/sbin", HOME: home, CFFIXED_USER_HOME: home,
    DEVELOPER_DIR: developer, TMPDIR: required("TMPDIR"), CLANG_MODULE_CACHE_PATH: join(apple, "clang"),
    SWIFTPM_MODULECACHE_OVERRIDE: join(apple, "modules"), GIT_TERMINAL_PROMPT: "0", GIT_ALLOW_PROTOCOL: "file",
    PROJECT_LOCAL_HOME: required("PROJECT_LOCAL_HOME"),
  }
}

function command(program: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = process.env, log?: string) {
  const result = spawnSync(program, args, { cwd, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  const output = ((result.stdout ?? "") + (result.stderr ?? "")).replace(/\x1B\[[0-9;]*m/g, "")
  if (log) writeFileSync(log, output)
  if (result.error) throw new Blocked("Tool unavailable " + program, { cause: result.error })
  if (result.status !== 0) {
    const errors = output.split("\n").filter(line => /error:/.test(line))
    if (errors.some(line => /failed to (?:clone|download)|artifact is missing/i.test(line))) {
      throw new Blocked("Pinned Swift dependencies unavailable offline " + errors[0])
    }
    throw new BuildError([log, errors.slice(0, 12).join("\n") || output.slice(-2400)].filter(Boolean).join("\n"))
  }
  return result.stdout.trim()
}

// Reuse only the exact dependency checkouts already present in the project
// cache. Never resolve a replacement, fetch a package, or modify the checkout.
function dependencies(lockfile: string, cache: string, stage: string) {
  const resolved = decode(pins, JSON.parse(read(lockfile)), "Native package lock")
  const repositories = join(cache, "repositories")
  if (!existsSync(repositories)) throw new Blocked("Missing project SwiftPM cache")
  for (const pin of resolved.pins) {
    const url = pin.location.replace(/\.git$/, "")
    const name = url.split("/").at(-1)!
    const mirror = readdirSync(repositories).filter(key => key.startsWith(name + "-")).map(key => join(repositories, key))
      .find(folder => command("git", ["config", "--get", "remote.origin.url"], folder).replace(/\.git$/, "") === url &&
        spawnSync("git", ["cat-file", "-e", pin.state.revision + "^{commit}"], { cwd: folder }).status === 0)
    if (!mirror) throw new Blocked("Offline SwiftPM cache lacks " + pin.identity + " " + pin.state.revision)
    if (pin.identity === tca) {
      const checkout = join(stage, tca)
      const archive = join(stage, "dependency.tar")
      mkdirSync(checkout)
      command("git", ["--no-replace-objects", "archive", "--format=tar", "--output=" + archive, pin.state.revision,
        "--", "Package.swift", "Sources"], mirror)
      command("tar", ["-xf", archive], checkout)
      rmSync(archive)
      // TCA 1.25.5's isolated key paths need Swift 5 language mode with the
      // Swift 6.4 compiler. Only the dependency is compiled in that mode.
      if (pin.state.version === "1.25.5") appendFileSync(join(checkout, "Package.swift"),
        '\n#if compiler(>=6.4)\npackage.targets.first { $0.name == "ComposableArchitecture" }?.swiftSettings?.append(.swiftLanguageMode(.v5))\n#endif\n')
    }
  }
  copyFileSync(lockfile, join(stage, "probe/Package.resolved"))
}

function resources(tree: string, shared: boolean) {
  if (!shared) command("bash", ["libraries/ui/ui-swift/prepare-resources.sh"], tree)
  for (const [name, module] of [["local-data", "VisarisLocalData"], ["reporting", "VisarisReporting"]] as const) {
    if (shared && name === "reporting") continue
    const library = join(tree, "libraries/data-model/applied", name)
    const aliases = Array.from(read(join(library, "build-javascriptcore.sh"))
      .matchAll(/--alias:([^=]+)="\$repository_root\/([^"]+)"/g), match => "--alias:" + match[1] + "=" + join(tree, match[2]!))
    const outfile = join(library, "Sources", module, "Resources", name + "-javascriptcore.iife.js")
    command("esbuild", [join(library, "src/javascriptcore.ts"), ...aliases, "--bundle", "--platform=neutral",
      "--target=es2022", "--format=iife", "--global-name=" + module + "JavaScriptCore", "--outfile=" + outfile], tree)
  }
}

function prepare(native: Native, cache: string, shared: boolean) {
  const stage = join(native.run, shared ? "native-shared" : "native")
  if (existsSync(join(stage, "probe/Package.resolved"))) return stage
  const fresh = mkdtempSync(join(native.run, "native-"))
  try {
    const tree = join(fresh, "source")
    mkdirSync(join(fresh, "probe/Sources/MigrationProbe"), { recursive: true })
    const packages = ["libraries"]
    if (shared || existsSync(join(native.tree, sharedWorker))) packages.push("mobile/shared")
    if (!shared) packages.push(application)
    for (const item of packages) {
      cpSync(join(native.tree, item), join(tree, item), { recursive: true, verbatimSymlinks: true })
    }
    resources(tree, shared)
    dependencies(join(tree, shared ? sharedWorker : application, "Package.resolved"), cache, fresh)
    renameSync(fresh, stage)
    return stage
  } finally {
    rmSync(fresh, { recursive: true, force: true })
  }
}

function install(source: string, dest: string) {
  if (!existsSync(dest) || read(dest) !== read(source)) copyFileSync(source, dest)
}

export function compile(native: Native, domain: Domain) {
  for (const { source, symbol } of native.commands) {
    if (!source.endsWith(".swift") || !/^[A-Za-z_][A-Za-z_0-9]*$/.test(symbol)) throw new BuildError("Invalid Swift source binding " + symbol)
    if (!new RegExp("\\b" + symbol + "\\b").test(read(source))) throw new Failure("Missing Swift operation " + symbol)
  }
  const shared = native.scope === "Shared Swift" || domain === "Rollback"
  const prefix = shared ? "experimental/" : ""
  const observer = prefix + domain + ".swift"
  if (!existsSync(join(support, observer))) throw new BuildError("Missing observer " + observer)
  const apple = join(required("PROJECT_LOCAL_HOME"), "apple")
  const env = { ...host(apple), MIGRATION_ADAPTER: domain.toUpperCase(), MIGRATION_LEGACY: native.legacy ? "1" : "0",
    MIGRATION_ROLE_SET: native.accountFormat === "role-set" ? "1" : "0" }
  const cache = join(apple, "spm")
  const stage = prepare(native, cache, shared)
  const client = join(stage, "probe")
  const build = join(stage, "build")
  const sources = join(client, "Sources/MigrationProbe")
  const files: [string, string][] = [
    [prefix + "Package.swift", join(client, "Package.swift")],
    ["Host.swift", join(sources, "Host.swift")],
    ["filter/Tap.swift", join(sources, "Tap.swift")],
    [observer, join(sources, "Adapter.swift")],
    ["MemoryCredentials.swift", join(stage, "source", localData, "MemoryCredentials.swift")],
  ]
  if (shared) {
    for (const file of domain === "Core" || domain === "Rollback" ? [] : ["WorkerEnvironment.swift", "InspectionFixture.swift"]) {
      files.push([prefix + file, join(sources, file)])
    }
  } else {
    files.push(["MemoryCredentials.swift", join(stage, "source", application, "Sources/VisarisInspectApplication/MemoryCredentials.swift")])
  }
  const hash = createHash("sha256").update(read(import.meta.filename)).update(JSON.stringify(env))
    .update(native.revision).update(command("/usr/bin/xcrun", ["swift", "--version"], stage, env))
  for (const [file] of files) hash.update(read(join(support, file)))
  const id = hash.digest("hex")
  const executable = join(build, "debug", "observer-" + id)
  const log = join(stage, domain + "-" + id.slice(0, 10) + ".log")
  const failed = log + ".failed"
  if (existsSync(failed)) throw new BuildError(read(failed))
  if (!existsSync(executable)) {
    const active = new Set(files.map(([, dest]) => dest))
    for (const entry of readdirSync(sources)) {
      const source = join(sources, entry)
      if (entry.endsWith(".swift") && !active.has(source)) rmSync(source)
    }
    for (const [file, dest] of files) install(join(support, file), dest)
    try {
      command("/usr/bin/xcrun", ["swift", "build", "--package-path", client, "--scratch-path", build,
        // The observer and its children are already sandboxed on macOS.
        // SwiftPM and its macro compiler cannot nest a second seatbelt.
        "--disable-sandbox", "-Xswiftc", "-disable-sandbox",
        "--force-resolved-versions", "--jobs", "6", "--cache-path", cache, "--config-path", join(apple, "config"),
        "--security-path", join(apple, "security"), "--product", "MigrationProbe"], stage, env, log)
    } catch (error) {
      if (error instanceof BuildError) writeFileSync(failed, error.message)
      throw error
    }
    const binary = join(build, "debug/MigrationProbe")
    const imports = command("/usr/bin/xcrun", ["nm", "-u", binary], stage, env)
    if (/\b_SecItem(Add|CopyMatching|Update|Delete)\b/.test(imports)) {
      throw new Blocked("The native executable still imports a physical credential operation")
    }
    copyFileSync(binary, executable)
  }
  return { executable, env: { ...env, MIGRATION_MEMORY_CREDENTIALS: "1",
    MIGRATION_LOCAL_DATA_SCRIPT: join(stage, "source", localData, "Resources/local-data-javascriptcore.iife.js") } }
}
