// The contract and composer are real. The handler uses the in-process ports below.
import {decodeFeedbackRequest} from "@visaris/contracts/api-contract";
import {feedbackMessage} from "./services/feedback/src/report.ts";

const compose = report => feedbackMessage(
    report, "worker-1", "worker@example.invalid", new Date("2026-01-02T03:04:05.000Z")
);

function attempt(call) {
    try {
        return call();
    } catch (error) {
        // The pinned contract signals bad input with Error. A TypeError,
        // missing export or runtime fault must still stop the observation.
        const validation = /^(?:Check the (?:name|title|description|steps|expected|actual|client) field|Attach at most five photos|Attach JPEG, PNG or WebP photos|Photos exceed the attachment limit|An attachment is not a supported image)\.$/;
        if (error?.constructor !== Error || !validation.test(error.message)) throw error;
        return null;
    }
}

export function observeField({kind, field, variant, unit, count, space}) {
    const report = {kind, name: "Worker", title: "Work", description: "Select item",
                    steps: "Open", expected: "Ready", actual: "Waiting",
                    client: "2.0 (17); TestOS", photos: []};
    switch (variant) {
        case "text": report[field] = unit.repeat(count) + (space ? " " : ""); break;
        case "null": report[field] = null; break;
        case "number": report[field] = 2; break;
        case "omit": delete report[field]; break;
        default: throw new Error("Unknown stimulus");
    }
    const decoded = attempt(() => decodeFeedbackRequest(structuredClone(report)));
    const message = attempt(() => compose(report));
    return {decoded: decoded !== null, composed: message !== null && message.bytes.length > 0,
            retained: decoded === null ? -1 : decoded[field].length};
}

export function observeReport(report) {
    const received = decodeFeedbackRequest(structuredClone(report));
    const mime = compose(report).bytes.toString("utf8");
    const boundary = /boundary="([^"]+)"/i.exec(mime)?.[1];
    if (!boundary) throw new Error("Missing MIME boundary");
    const attachments = [];
    for (const part of mime.split("--" + boundary).slice(1)) {
        const [header, body] = part.split(/\r?\n\r?\n/);
        if (!/^Content-Disposition:\s*attachment\b/im.test(header)) continue;
        if (!/^Content-Transfer-Encoding:\s*base64\b/im.test(header)) {
            throw new Error("Unrecognised MIME attachment encoding");
        }
        attachments.push(Buffer.from(body, "base64").toString("base64"));
    }
    return {received, attachments};
}

// Byte values and zero runs come from the stimulus independently of its
// declared media type. Invalid Base64 goes to the contract verbatim.
function materializePhoto({unit, count, contentType, octets, padding, raw}) {
    const base64 = raw ?? Buffer.concat([Buffer.from(octets), Buffer.alloc(padding)]).toString("base64");
    return {name: unit.repeat(count), contentType, base64};
}

export function observeAttachments(photos) {
    const report = {
        kind: "general", name: "Worker", title: "Work", description: "Attachment check",
        steps: "", expected: "", actual: "", client: "2.0 (17)", photos: photos.map(materializePhoto)
    };
    const decoded = attempt(() => decodeFeedbackRequest(structuredClone(report)));
    const message = attempt(() => compose(report));
    return {
        decoded: decoded !== null,
        composed: message !== null && message.bytes.length > 0,
        count: decoded === null ? -1 : decoded.photos.length
    };
}

// Keep the handler and its local report import intact. Route only its
// external gateway, telemetry and mail dependencies to in-memory ports.
// Never resolve a real transport even if one is installed on this host.
import {registerHooks} from "node:module";
import {mail} from "./Boundary.mjs";

const entry = new URL("./services/feedback/src/index.ts", import.meta.url);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (context.parentURL !== entry.href) return next(name, context);
        switch (name) {
            case "./report.js": return {url: new URL("./report.ts", entry).href, shortCircuit: true};
            case "@aws-sdk/client-ses":
            case "@visaris/telemetry":
            case "@visaris/telemetry/service":
            case "@visaris/api-gateway-boundary":
                return {url: new URL("./Boundary.mjs", import.meta.url).href, shortCircuit: true};
            default: throw new Error("Unbound handler dependency " + name);
        }
    }
});
const {handler} = await import(entry.href).finally(() => hooks.deregister());

export async function observeBody({units, malformed}) {
    const report = {kind: "general", name: "😀", title: "Test", description: "Envelope",
                    steps: "", expected: "", actual: "", client: "test", photos: []};
    const body = (malformed ? "{" : JSON.stringify(report)).padEnd(units, " ");
    const before = mail.length;
    const response = await handler({body});
    return {status: response.statusCode, calls: mail.length - before, message: response.body.message ?? ""};
}
