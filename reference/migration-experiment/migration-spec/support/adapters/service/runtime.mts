import { Failure, method, pending, record } from "../../interfaces.mts"

export function instance(value: unknown, ...args: unknown[]): object {
  if (typeof value !== "function") throw new Failure("The configured constructor is absent")
  return record(Reflect.construct(value, args), "Service instance")
}
export function call(value: object, name: string, ...args: unknown[]) {
  return pending(method(value, name)(...args), name)
}
