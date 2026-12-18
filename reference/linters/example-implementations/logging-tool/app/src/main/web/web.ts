import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCollector } from "../collector/collector.js";
import type { IRequest, IResponse, IHttpServer } from "./web.interfaces.js";
import type {
    TSession, TSessions, TWebState, TWebServer, TStartWebServer,
    TSendJson, TProgressFor, TReadBody, TSessionOf, TDispatch,
    TRequestHandlerFor, TServe, TCloseSession,
} from "./web.types.js";

const HOST = "127.0.0.1";
const COOKIE = "swr-session";
const MAX_BODY = 8192;
const SESSION_IDLE_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 32;
const STATIC_ROOT = fileURLToPath(new URL("../renderer/", import.meta.url));
const CONTENT_TYPES: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
};

const sendJson: TSendJson = (...input) => {
    input[0].writeHead(input[1], { "Content-Type": "application/json" });
    input[0].end(JSON.stringify(input[2]));
};

const progressFor: TProgressFor = (...outputs) => (progress) => {
    const message = `data: ${JSON.stringify(progress)}\n\n`;
    for (const response of outputs[0]) {
        response.write(message);
    }
};

const closeSession: TCloseSession = (...input) => {
    input[0][0][4]();
    for (const response of input[0][1]) {
        response.end();
    }
    input[0][1].clear();
};

const sessionOf: TSessionOf = (...input) => {
    const cookie = input[1].headers.cookie ?? "";
    const token = cookie.split("; ").find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    const existing = token === undefined ? undefined : input[0][0].get(token);
    if (existing !== undefined) {
        existing[3] = Date.now();
        return existing;
    }
    if (!input[3]) return undefined;
    if (input[0][0].size >= MAX_SESSIONS) throw new Error("Too many local sessions");
    const id = randomBytes(32).toString("hex");
    const outputs = new Set<IResponse>();
    const session: TSession = [createCollector(), outputs, progressFor(outputs), Date.now()];
    input[0][0].set(id, session);
    input[2].setHeader("Set-Cookie", `${COOKIE}=${id}; HttpOnly; SameSite=Strict; Path=/`);
    return session;
};

const readBody: TReadBody = async (...input) => {
    const chunks: Array<Buffer> = [];
    let length = 0;
    for await (const chunk of input[0]) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        length += buffer.length;
        if (length > MAX_BODY) throw new Error("Request too large");
        chunks.push(buffer);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
};

const dispatch: TDispatch = async (...input) => {
    const query = input[1];
    if (!Array.isArray(query)) throw new Error("Expected an operation argument list");
    const collector = input[2][0];
    const progress = input[2][2];
    switch (input[0]) {
        case "/api/login":
            if (query.length !== 2 || typeof query[0] !== "string" || typeof query[1] !== "string") {
                throw new Error("Expected username and password");
            }
            return collector[3](progress, [query[0], query[1]]);
        case "/api/configured":
            if (query.length !== 1 || query[0] !== "configured") throw new Error("Invalid query");
            return collector[0](progress, ["configured"]);
        case "/api/availability":
        case "/api/start":
            if (query.length !== 1 || typeof query[0] !== "number" || !Number.isSafeInteger(query[0]) || query[0] < 0) {
                throw new Error("Invalid device selection");
            }
            return input[0] === "/api/start"
                ? collector[2](progress, [query[0]])
                : collector[1](progress, [query[0]]);
        default:
            throw new Error("Unknown operation");
    }
};

const serve: TServe = async (...input) => {
    const [state, request, response] = input;
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    if (request.headers.host !== state[1]) {
        sendJson(response, 403, "Unrecognised host");
        return;
    }
    const url = new URL(request.url ?? "/", state[2]);
    if (url.pathname.startsWith("/api/")) {
        const origin = request.headers.origin;
        if ((origin !== undefined && origin !== state[2]) || request.headers["sec-fetch-site"] === "cross-site") {
            sendJson(response, 403, "Cross-origin access denied");
            return;
        }
        const session = sessionOf(state, request, response, false);
        if (session === undefined) {
            sendJson(response, 401, "Open the application to start a session");
            return;
        }
        if (request.method === "GET" && url.pathname === "/api/progress") {
            response.writeHead(200, { "Content-Type": "text/event-stream", Connection: "keep-alive" });
            response.write(": connected\n\n");
            session[1].add(response);
            response.on("close", () => session[1].delete(response));
            return;
        }
        if (request.method !== "POST" || request.headers["content-type"] !== "application/json" || origin !== state[2]) {
            sendJson(response, 403, "Expected a same-origin JSON request");
            return;
        }
        const body = await readBody(request);
        const result = await dispatch(url.pathname, body, session);
        sendJson(response, 200, result);
        return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
        sendJson(response, 405, "Method not allowed");
        return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const file = path.resolve(STATIC_ROOT, `.${pathname === "/" ? "/index.html" : pathname}`);
    if (!file.startsWith(STATIC_ROOT) || (pathname !== "/" && pathname !== "/index.html" && !pathname.startsWith("/assets/"))) {
        sendJson(response, 404, "Not found");
        return;
    }
    let bytes: Buffer;
    try {
        bytes = await readFile(file);
    } catch {
        sendJson(response, 404, "Not found");
        return;
    }
    if (pathname === "/" || pathname === "/index.html") sessionOf(state, request, response, true);
    response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : bytes);
};

const requestHandlerFor: TRequestHandlerFor = (...state) => (...input) => {
    serve(state[0], ...input).catch((error: unknown) => {
        if (!input[1].headersSent) sendJson(input[1], 400, error instanceof Error ? error.message : "Request failed");
        else input[1].end();
    });
};

const startWebServer: TStartWebServer = async (...options) => {
    const sessions: TSessions = new Map();
    const state: TWebState = [sessions, "", ""];
    const server: IHttpServer = createServer(requestHandlerFor(state));
    server.requestTimeout = 30_000;
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(options[0], HOST, () => {
            server.removeListener("error", reject);
            resolve();
        });
    });
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("Missing local server address");
    state[1] = `${HOST}:${address.port}`;
    state[2] = `http://${state[1]}`;
    const heartbeat = setInterval(() => {
        for (const [id, session] of sessions) {
            if (session[1].size > 0) {
                for (const response of session[1]) response.write(": heartbeat\n\n");
            } else if (Date.now() - session[3] > SESSION_IDLE_MS) {
                closeSession(session);
                sessions.delete(id);
            }
        }
    }, 15_000);
    heartbeat.unref();
    const close = () => {
        clearInterval(heartbeat);
        sessions.forEach(closeSession);
        sessions.clear();
        server.close();
        server.closeAllConnections();
    };
    const running: TWebServer = [server, state[2], close];
    return running;
};

export { startWebServer };
