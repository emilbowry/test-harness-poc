import { mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { defineAdapter } from "../../adapter.mts"
import { androidHandoffIntent, androidTokenDelivery, type AndroidHandoffIntentInput } from "../../contracts/androidHandoff.mts"
import { answer, required } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { compileBridge, runBridge } from "../android/kotlin.mts"

const encodeBase64 = (value: string) => Buffer.from(value, "utf8").toString("base64")

function serializeInput(input: AndroidHandoffIntentInput): string {
  if (!input.present) return "null\n"
  const lines = ["present"]
  for (const [key, extra] of Object.entries(input.extras)) {
    const raw = extra.kind === "int" ? String(extra.value) : extra.value
    lines.push([encodeBase64(key), extra.kind, encodeBase64(raw)].join("\t"))
  }
  return lines.join("\n") + "\n"
}

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const stage = mkdtempSync(join(required("PROJECT_LOCAL_HOME"), "android-handoff-"))
  try {
    if (name === androidTokenDelivery.name) {
      const { tool, args } = compileBridge(operations, {
        aliases: ["registration"], driverFile: "../handoff/ObserveTokenDelivery.kt",
        mainClass: "com.visaris.inspect.ObserveTokenDeliveryKt",
      }, stage)
      return await defineAdapter(androidTokenDelivery, input => {
        const data = [input.installationId, input.initialToken, ...input.refreshedTokens].join("\n") + "\n"
        return answer(androidTokenDelivery.output, runBridge(tool, args, stage, data), name)
      })(name, inputs, operations)
    }
    const { tool, args } = compileBridge(operations, {
      aliases: ["openHandoffIntent"], driverFile: "../handoff/ObserveHandoffIntent.kt",
      fixtures: ["../handoff/Intent.kt", "../handoff/Bundle.kt"],
      mainClass: "com.visaris.inspect.ObserveHandoffIntentKt",
    }, stage)
    return await defineAdapter(androidHandoffIntent, input =>
      answer(androidHandoffIntent.output, runBridge(tool, args, stage, serializeInput(input)), name)
    )(name, inputs, operations)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
