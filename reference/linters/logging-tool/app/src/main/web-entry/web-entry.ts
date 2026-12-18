import { startWebServer } from "../web/web.js";

const port = Number(process.env.SWR_WEB_PORT ?? 4173);
if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new Error("SWR_WEB_PORT must be a port between 0 and 65535");
}
const running = await startWebServer(port);
console.log(`Remote File Collector: ${running[1]}`);
process.once("SIGINT", running[2]);
process.once("SIGTERM", running[2]);
