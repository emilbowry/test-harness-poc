import { spawnSync } from "node:child_process"
import { dirname, join } from "node:path"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs"
import { z } from "zod"
import { Blocked, BuildError, Failure, answer, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import type { Deployment } from "../../contracts/infra.mts"

const resource = z.object({ kind: z.string(), name: z.string(), arn: z.string(), inputs: z.record(z.string(), z.unknown()) })
export type Resource = z.infer<typeof resource>

function compile(cwd: string, revision: string): string {
  const proxy = process.env.MIGRATION_GO_PROXY
  if (!proxy?.startsWith("file:///nix/store/")) throw new Blocked("The Nix Go module closure is unavailable")
  const env = { ...process.env, GOPROXY: proxy, GOSUMDB: "off", GOTOOLCHAIN: "local", GOWORK: "off" }
  const go = (args: string[]) => {
    const result = spawnSync("go", args, { cwd, env, encoding: "utf8" })
    if (result.error?.message.includes("ENOENT")) throw new Blocked("Missing Go compiler")
    if (result.status !== 0) {
      const detail = result.error?.message ?? result.stderr
      if (/function main is undeclared|not a main package/.test(detail)) throw new Failure("No production main entry point")
      if (/reading file:.*no such file|module lookup disabled/.test(detail)) throw new Blocked(detail)
      throw new BuildError(detail)
    }
    return result.stdout
  }
  const key = createHash("sha256").update(cwd).update(go(["version"])).update(proxy).digest("hex")
  const target = join(required("PROJECT_LOCAL_HOME"), "runs", revision, "go")
  mkdirSync(target, { recursive: true })
  const file = join(target, key)
  if (!existsSync(file)) {
    const temp = file + "." + process.pid
    try {
      go(["build", "-mod=readonly", "-p", "6", "-o", temp, "."])
      renameSync(temp, file)
    } finally { rmSync(temp, { force: true }) }
  }
  return file
}

export function preview(input: Deployment, bindings: ReturnType<Operations>) {
  const program = bindings.location("plan", "command")
  if (program.symbol !== "main") throw new Failure("A Go application exports only main")
  const cwd = dirname(program.source)
  const revision = required("TEST_REVISION")
  const executable = compile(cwd, revision)
  const config = {
    "aws:region": "eu-west-2", "trial:hotBufferEndpointSegment": "local",
    "trial:telemetryDeployment": revision, "trial:workflowObservationImageDigest": "sha256:" + "f".repeat(64),
    ...input.minimum !== null && { "trial:observationMinimumCapacity": String(input.minimum) },
    ...input.keepWarm !== null && { "trial:hotBufferKeepWarm": String(input.keepWarm) },
  }
  const result = spawnSync("migration-monitor", [executable], { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
    env: { PATH: process.env.PATH, TMPDIR: process.env.TMPDIR, PROJECT_LOCAL_HOME: required("PROJECT_LOCAL_HOME"),
      PULUMI_STACK: input.stage, PULUMI_CONFIG: JSON.stringify(config) },
  })
  if (result.error?.message.includes("ENOENT")) throw new Blocked("Missing local Pulumi monitor")
  if (result.error || result.status !== 0) throw new Error(result.error?.message ?? result.stderr)
  const graph = answer(z.array(resource), JSON.parse(result.stdout), "Pulumi registrations")
  return { cwd, all: (kind: string) => graph.filter(r => r.kind === kind) }
}
