import childProcess from "node:child_process"
import { syncBuiltinESMExports } from "node:module"
import { writeFileSync } from "node:fs"
import { restore } from "../../contracts/lifecycle.mts"
import { required } from "../../interfaces.mts"

// Execute in an isolated subprocess with no executable search path. Stop at the
// first restore request, before network, deployment or stage adoption.
const input = restore.input.parse(JSON.parse(required("STIMULUS")))
const effects = { restore: new Array<string>(), adopted: false }
function invoke(command: string, args: string[]) {
  if (command === "pulumi" && args.includes("config")) return 0
  if (command !== "aws") throw new Error("Unmodelled command " + command)
  switch (args.slice(0, 2).join(" ")) {
    case "sts get-caller-identity": return { Account: "578454565803" }
    case "lambda list-event-source-mappings": return { EventSourceMappings: [{ State: "Disabled" }] }
    case "lambda get-function-concurrency": return { ReservedConcurrentExecutions: 0 }
    case "events describe-rule": return { State: "DISABLED" }
    case "lambda get-function-configuration": return { Environment: { Variables: {
      WORK_HOT_BUFFER_NAME: "visaris-hot-dev", WORK_HOT_BUFFER_LIFECYCLE_TABLE: "cache",
      WORK_HOT_BUFFER_SUBNET_IDS: "private", WORK_HOT_BUFFER_SECURITY_GROUP_ID: "local",
    } } }
    case "dynamodb get-item": return { Item: { revision: { S: "rev" },
      state: { S: JSON.stringify({ generation: input.generation, phase: "open", writers: 0 }) } } }
    case "dynamodb put-item": effects.adopted = true; throw new Error("Offline adoption stop")
    case "rds describe-db-clusters": return { DBClusters: [{ Status: "available" }] }
    case "elasticache describe-serverless-caches": return { ServerlessCaches: [] }
    case "elasticache describe-serverless-cache-snapshots": {
      const index = args.indexOf("--serverless-cache-snapshot-name")
      const names = input.available.filter(name => index < 0 || name === args[index + 1])
      return { ServerlessCacheSnapshots: names.map(name => ({
        ServerlessCacheSnapshotName: name, ARN: "snapshot:" + name, Status: "available",
      })) }
    }
    case "elasticache create-serverless-cache":
      effects.restore.push(args[args.indexOf("--snapshot-arns-to-restore") + 1]!.replace(/^snapshot:/, ""))
      throw new Error("Offline restore stop")
    default: throw new Error("Unmodelled " + args.slice(0, 2).join(" "))
  }
}
Object.assign(childProcess, {
  spawnSync(command: string, args: string[]) {
    try { return { status: 0, stdout: JSON.stringify(invoke(command, args)) } }
    catch (error) { return { status: 1, stderr: String(error) } }
    finally { writeFileSync("effects.json", JSON.stringify(effects)) }
  },
})
syncBuiltinESMExports()
