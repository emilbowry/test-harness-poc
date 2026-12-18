import { spawn } from "node:child_process"
import { once } from "node:events"
import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { Blocked, method, required } from "../../interfaces.mts"
import { call, instance } from "../service/runtime.mts"

export async function withCache<T>(perform: (connection: object) => Promise<T>) {
  const dir = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "cohort-"))
  const original = process.cwd()
  const server = spawn("valkey-server", ["--port", "0", "--unixsocket", "cache.sock", "--unixsocketperm", "700",
    "--save", "", "--appendonly", "no", "--dir", dir], { cwd: dir, stdio: "ignore" })
  const exit = once(server, "close").catch(() => {})
  let client: object | undefined
  try {
    // Use a relative path so long checkout names cannot exceed sockaddr_un.
    process.chdir(dir)
    for (let i = 0; i < 200 && !existsSync("cache.sock") && server.exitCode === null; i++) await delay(10)
    if (!existsSync("cache.sock")) throw new Blocked("Valkey could not open its private socket")
    client = instance(createRequire(import.meta.url)("ioredis"), { path: "cache.sock", lazyConnect: true, retryStrategy: () => null })
    await call(client, "connect")
    process.chdir(original)
    return await perform(client)
  } finally {
    if (client) method(client, "disconnect")()
    process.chdir(original)
    if (server.exitCode === null) server.kill()
    await exit
    rmSync(dir, { recursive: true, force: true })
  }
}
