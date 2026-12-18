import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { defineAdapter } from "../adapter.mts"
import { answer, Blocked, Failure, required } from "../interfaces.mts"
import type { Contract } from "../specification.mts"
import { compile, type Domain } from "./ios/build.mts"

export function nativeAdapter<I, O>(contract: Contract<I, O>, domain: Domain) {
  let binary: ReturnType<typeof compile> | undefined
  return defineAdapter(contract, (input, load) => {
    binary ??= compile(load.nativeBindings(), domain)
    return answer(contract.output, observeNative(binary, contract.name, input), contract.name)
  })
}

export function observeNative(binary: ReturnType<typeof compile>, name: string, input: unknown): unknown {
  const dir = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "native-case-"))
  try {
    const output = join(dir, "result.json")
    const result = spawnSync(binary.executable, [name, output], {
      cwd: dir, encoding: "utf8", timeout: 45000, input: JSON.stringify(input),
      env: { ...binary.env, HOME: dir, CFFIXED_USER_HOME: dir, TMPDIR: dir, PROJECT_LOCAL_HOME: dir },
    })
    if (result.error) throw result.error
    const message = result.stdout.trim() || result.stderr.trim() || "Native runtime stopped " + (result.signal ?? result.status)
    if (result.status === 10) throw new Failure(message)
    if (result.status === 13) throw new Blocked(message)
    if (result.status !== 0) throw new Error(message)
    return JSON.parse(readFileSync(output, "utf8"))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
