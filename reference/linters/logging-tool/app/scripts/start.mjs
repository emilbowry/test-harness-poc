import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { spawn } from "node:child_process";

if (existsSync(".env")) loadEnvFile(".env");
const mode = process.argv[2] ?? process.env.SWR_DEPLOYMENT ?? "electron";
if (mode !== "electron" && mode !== "web") {
  throw new Error("SWR_DEPLOYMENT must be electron or web");
}
const executable = mode === "web" ? process.execPath : (await import("electron")).default;
const args = mode === "web" ? ["dist/web/index.mjs"] : ["."];
const child = spawn(executable, args, { stdio: "inherit", env: process.env });
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
