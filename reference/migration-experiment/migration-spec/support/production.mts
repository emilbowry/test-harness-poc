import { createRequire } from "node:module"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, realpathSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { createHash } from "node:crypto"
import { z } from "zod"
import { BuildError, Blocked, Failure, callable, decode, field, record, required } from "./interfaces.mts"

const require = createRequire(import.meta.url)
const configured = z.object({
  hierarchyFilters: z.boolean().nullish(),
  accountFormat: z.enum(["single-role", "role-set"]).nullish(),
  operations: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/), z.object({
    source: z.string().min(1), export: z.string().min(1), kind: z.enum(["function", "value", "entry", "command", "resource"]),
  })),
})

function execute(tool: string, args: string[], cwd: string, input?: string): string {
  const result = spawnSync(tool, args, { cwd, input, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 })
  if (result.error?.message.includes("ENOENT")) throw new Blocked("Missing " + tool)
  if (result.error || result.status !== 0) {
    throw new BuildError([tool, result.error?.message, result.stderr, result.stdout].filter(Boolean).join("\n"))
  }
  return result.stdout
}

const manifest = z.object({
  name: z.string().optional(),
  main: z.string().optional(),
  exports: z.union([z.string(), z.record(z.string(), z.unknown())]).optional()
})

function aliases(tree: string, repo: string, rev: string): string[] {
  const flags: string[] = []
  const paths = execute("git", ["--no-replace-objects", "ls-tree", "-rz", "--name-only",
    rev, "--", "libraries"], repo).split("\0").filter(p => p.endsWith("/package.json"))
  for (const path of paths) {
    const file = join(tree, path)
    const pkg = decode(manifest, JSON.parse(readFileSync(file, "utf8")), path)
    if (!pkg.name?.startsWith("@visaris/")) continue
    const entries = typeof pkg.exports === "string" ? { ".": pkg.exports } : pkg.exports ?? { ".": pkg.main }
    for (const [key, entry] of Object.entries(entries)) {
      const target = typeof entry === "string" ? entry : z.object({ default: z.string() }).safeParse(entry).data?.default
      const name = key === "." ? pkg.name : pkg.name + key.slice(1)
      const stem = (target ?? "index").replace(/^\.?\/?dist\/(src\/)?/, "").replace(/\.js$/, "")
      if (stem.endsWith(".css")) {
        const css = join(dirname(file), "src", stem)
        if (existsSync(css)) flags.push("--alias:" + name + "=" + css)
        continue
      }
      const source = [stem].flatMap(s => ["ts", "tsx"].map(ext =>
        join(dirname(file), "src", s + "." + ext))).find(existsSync)
      if (source) flags.push("--alias:" + name + "=" + source)
    }
  }
  return flags
}

// Build from a committed Git tree. Test processes share immutable bundle files,
// including the adapter and compiler version in their cache keys.
export function production() {
  const repo = required("TEST_REPO")
  const revision = required("TEST_REVISION")
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(revision)) throw new BuildError("Expected a full Git object ID")
  const run = join(required("PROJECT_LOCAL_HOME"), "runs", revision)
  const tree = join(run, "conformance-source")
  const dir = join(run, "node")
  mkdirSync(dir, { recursive: true })
  if (!existsSync(tree)) {
    const temp = mkdtempSync(join(run, "stage-"))
    try {
      const archive = join(temp, "source.tar")
      const source = join(temp, "source")
      mkdirSync(source)
      execute("git", ["--no-replace-objects", "archive", "--format=tar", "--output=" + archive, revision], repo)
      execute("tar", ["-xf", archive], source)
      try { renameSync(source, tree) } catch (error) {
        if (!existsSync(tree)) throw error
      }
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  }

  let version: string | undefined
  let options: string[] | undefined
  function entry(code: string, fresh: boolean): object {
    version ??= execute("esbuild", ["--version"], tree).trim()
    const hash = createHash("sha256").update(readFileSync(import.meta.filename))
      .update(version).update(code).digest("hex")
    const out = join(dir, hash + ".cjs")
    if (!existsSync(out)) {
      const temp = mkdtempSync(join(dir, "build-"))
      try {
        options ??= aliases(tree, repo, revision)
        const compiled = join(temp, "module.cjs")
        const input = ["--loader=ts", "--sourcefile=bindings.mts"]
        execute("esbuild", [...input, "--bundle", "--platform=node", "--packages=external", "--jsx=automatic",
          "--format=cjs", "--target=node26", "--loader:.css=empty", "--loader:.svg=text", "--loader:.ttf=binary",
          '--define:import.meta.env={"DEV":true,"VITE_API_URL":"https://api.example.test","VITE_COGNITO_USER_POOL_ID":"us-east-1_local","VITE_COGNITO_APP_CLIENT_ID":"localclient"}', ...options, "--outfile=" + compiled], tree, code)
        renameSync(compiled, out)
      } finally {
        rmSync(temp, { recursive: true, force: true })
      }
    }
    if (fresh) delete require.cache[require.resolve(out)]
    try {
      const value: unknown = require(out)
      return record(value, "module namespace")
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "MODULE_NOT_FOUND") {
        throw new BuildError(error.message)
      }
      throw error
    }
  }
  const { operations: definitions, accountFormat, hierarchyFilters } = decode(configured, JSON.parse(required("TEST_BINDING")), "Production binding")
  const entries = Object.entries(definitions)
  if (entries.length === 0) throw new BuildError("No operations configured")
  const browser = entries.some(([, op]) => op.kind === "resource" && op.export === "document")
  const external = new Map<string, { source: string, symbol: string, kind: "command" | "resource" }>()
  const source = entries.map(([alias, operation]) => {
    const path = resolve(tree, operation.source)
    if (!path.startsWith(tree + "/")) throw new BuildError("Invalid source path")
    if (!existsSync(path)) throw new Failure("Missing " + operation.source)
    if (operation.kind === "command" || operation.kind === "resource") {
      external.set(alias, { source: path, symbol: operation.export, kind: operation.kind })
      return ""
    }
    if (operation.kind === "entry" && operation.export !== "<module>") throw new BuildError("Invalid entry binding")
    // A DOM entry is executed by the browser, never as part of the Node-side
    // API used to encode external service responses.
    if (browser && operation.kind === "entry") return ""
    return "export * as " + alias + " from " + JSON.stringify(path)
  }).filter(Boolean).join("\n")

  const used = new Set<string>()
  function operations(fresh = false) {
    const loaded = source ? entry(source, fresh) : {}
    const values = new Map<string, unknown>()
    for (const [alias, operation] of entries) {
      if (external.has(alias)) continue
      if (operation.kind === "entry") {
        if (!browser) used.add(alias)
        continue
      }
      const api = record(field(loaded, alias), alias)
      const name = operation.source + " / " + operation.export
      const value = Object.hasOwn(api, operation.export) ? field(api, operation.export) : undefined
      if (value == null) throw new Failure("Missing production export " + name)
      if (operation.kind === "function") callable(value, name)
      values.set(alias, value)
    }
    const value = (alias: string): unknown => {
      if (!values.has(alias)) throw new BuildError("Undeclared adapter operation " + alias)
      used.add(alias)
      return values.get(alias)
    }
    const location = (alias: string, kind: "command" | "resource") => {
      const binding = external.get(alias)
      if (!binding || binding.kind !== kind) throw new BuildError("Undeclared " + kind + " " + alias)
      used.add(alias)
      return binding
    }
    return { value, fn: (alias: string) => callable(value(alias), alias), location }
  }
  function verify() {
    for (const [alias] of entries) {
      if (!used.has(alias)) throw new BuildError("Unused production binding " + alias)
    }
  }
  return { operations: Object.assign(operations, {
    application(entryAlias: string, documentAlias: string) {
      const main = definitions[entryAlias]
      const html = external.get(documentAlias)
      if (main?.kind !== "entry" || html?.kind !== "resource" || html.symbol !== "document") {
        throw new BuildError("The browser adapter needs a document and a module entry")
      }
      const root = dirname(html.source)
      const script = resolve(tree, main.source)
      const page = readFileSync(html.source, "utf8")
      const path = page.match(/<script\b[^>]*\bsrc=["']([^"']+)["']/)?.[1]
      if (!path || resolve(root, path.replace(/^\//, "")) !== script) {
        throw new Failure("The application document does not load the configured entry")
      }
      used.add(entryAlias)
      used.add(documentAlias)
      version ??= execute("esbuild", ["--version"], tree).trim()
      const hash = createHash("sha256").update(readFileSync(import.meta.filename))
        .update(version).update(main.source).update(realpathSync(join(required("TEST_SPEC"), "node_modules"))).digest("hex")
      const bundle = join(dir, "browser-" + hash)
      if (!existsSync(bundle)) {
        const temp = mkdtempSync(join(dir, "browser-build-"))
        try {
          options ??= aliases(tree, repo, revision)
          execute("esbuild", [script, "--bundle", "--platform=browser", "--jsx=automatic", "--format=esm",
            "--define:global=globalThis", "--target=es2024", "--loader:.ttf=dataurl", "--loader:.svg=dataurl", "--external:*.svg?raw",
            '--define:import.meta.env={"DEV":false,"VITE_API_URL":"https://api.example.test","VITE_COGNITO_USER_POOL_ID":"us-east-1_local","VITE_COGNITO_APP_CLIENT_ID":"localclient"}',
            ...options, "--outfile=" + join(temp, "app.js")], tree)
          try { renameSync(temp, bundle) } catch (error) {
            if (!existsSync(bundle)) throw error
          }
        } finally { rmSync(temp, { recursive: true, force: true }) }
      }
      // Vite imports ending in ?raw are text, while ordinary brand assets are URLs.
      // Retain the revision's SVG bytes for the application's vector PDF renderer.
      const raw = (url: URL) => {
        if (url.search !== "?raw" || !/^\/libraries\/ui\/shared\/assets\/svg\/[a-zA-Z0-9_-]+\.svg$/.test(url.pathname)) return
        const source = join(tree, url.pathname)
        if (!existsSync(source)) throw new BuildError("Missing raw asset " + url.pathname)
        return "export default " + JSON.stringify(readFileSync(source, "utf8"))
      }
      const css = join(bundle, "app.css")
      return { page: existsSync(css) ? page.replace("</head>", '<link rel="stylesheet" href="/app.css"></head>') : page,
        raw, script: join(bundle, "app.js"), path: new URL(path, "https://admin.example.test").pathname, css }
    },
    nativeBindings() {
      const { location } = operations()
      return {
        scope: required("TEST_SCOPE"),
        legacy: accountFormat === "single-role",
        accountFormat,
        revision, run, tree, repo,
        commands: entries.filter(([, op]) => op.kind === "command").map(([alias]) => ({ alias, ...location(alias, "command") })),
      }
    },
    filterFormat(): "hierarchy" | "kind" {
      if (hierarchyFilters == null) throw new BuildError("This adapter requires an explicit filter format")
      return hierarchyFilters ? "hierarchy" : "kind"
    },
    accountFormat() {
      if (!accountFormat) throw new BuildError("This adapter requires an explicit account wire format")
      return accountFormat
    },
  }), verify }
}
export type Operations = ReturnType<typeof production>["operations"]
