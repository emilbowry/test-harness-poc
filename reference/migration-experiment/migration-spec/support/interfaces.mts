import { AssertionError } from "node:assert"
import { z } from "zod"

export class BuildError extends Error { override name = "BuildError" }
export class Blocked extends Error { override name = "Blocked" }
export class Failure extends Error { override name = "Fail" }

export function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new BuildError("Missing " + name)
  return value
}

// Binding and fixture defects are build errors. Malformed answers from the
// implementation are conformance failures. Unexpected exceptions propagate.
export function decode<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new BuildError(label + " — " + result.error.message)
  return result.data
}

export function answer<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new Failure(label + " — " + result.error.message)
  return result.data
}

export function record(value: unknown, label: string): object {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Failure("Expected an object from " + label)
  }
  return value
}

export function field(source: object, key: string): unknown {
  return Reflect.get(source, key)
}

export type Call = (...args: unknown[]) => unknown

export function callable(value: unknown, name: string, receiver?: object): Call {
  if (typeof value !== "function") throw new Failure("Missing or non-callable operation " + name)
  return (...args) => Reflect.apply(value, receiver, args)
}

export function method(source: object, name: string): Call {
  return callable(field(source, name), name, source)
}

export function pending(value: unknown, name: string): Promise<unknown> {
  if (!(value instanceof Promise)) throw new Failure(name + " did not return a promise")
  return value
}

export function prototype(source: unknown, name: string): object {
  const constructor = field(record(source, name), name)
  if (typeof constructor !== "function") throw new BuildError("Missing external constructor " + name)
  return record(field(constructor, "prototype"), name + ".prototype")
}

function unimplemented(error: Error): boolean {
  return /^(?:NotImplemented|Unimplemented)Error$/.test(error.name) ||
    /^(?:(?:method|function|operation) )?(?:not implemented|unimplemented)[.!]?$/i.test(error.message)
}

export function atCase(error: unknown, index: number): never {
  if (error instanceof Error) {
    const message = "Case " + (index + 1) + " — " + error.message
    if (error instanceof AssertionError || unimplemented(error)) throw new Failure(message, { cause: error })
    error.message = message
  }
  throw error
}

export function outcome(error: unknown): number {
  if (error instanceof AssertionError || error instanceof Failure) return 10
  if (error instanceof BuildError || error instanceof SyntaxError) return 11
  if (error instanceof Blocked) return 13
  if (error instanceof Error && "code" in error && error.code === "ERR_ACCESS_DENIED" &&
      "permission" in error && /network|net/i.test(String(error.permission))) return 13
  if (error instanceof Error && unimplemented(error)) return 10
  return 70
}

export function diagnostic(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const cause = error.cause instanceof Error ? "\n" + (error.cause.stack ?? error.cause.message) : ""
  return (error.stack ?? error.message) + cause
}
