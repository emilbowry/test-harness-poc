// Wire representation shared by Node and the synchronous host engines.
const objects = new Set([null, Object.prototype]);
const arrays = new Set([Array.prototype]);

export function field(value, key) {
    if (value == null || !Object.hasOwn(value, key)) throw new Error("missing property " + key);
    return value[key];
}

function decode(x) {
    if (typeof x === "number" && !Number.isSafeInteger(x)) throw new Error("unsafe input number");
    if (x === 0) return 0;
    if (x === null || typeof x !== "object") return x;
    if (Array.isArray(x)) return x.map(decode);
    if (Object.hasOwn(x, "$")) {
        if (x.$ === "undefined" && Object.keys(x).length === 1) return undefined;
        throw new Error("invalid wire sentinel");
    }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, decode(v)]));
}

// Preserve observations JSON.stringify would silently change or drop. Never
// invoke a target's toJSON or accessors while collecting a data value.
function encode(x, isProxy, active = new Set()) {
    if (x === undefined) return {$: "undefined"};
    if (x === null || typeof x === "boolean" || typeof x === "string") return x;
    if (typeof x === "number") {
        if (!Number.isSafeInteger(x)) return {$: "number", value: String(x)};
        return x === 0 ? 0 : x;
    }
    if (typeof x !== "object" || isProxy?.(x) || active.has(x)) {
        throw new Error("unsupported or cyclic observation");
    }
    const array = Array.isArray(x);
    if (!(array ? arrays : objects).has(Object.getPrototypeOf(x))) {
        throw new Error("expected a plain data value");
    }
    active.add(x);
    const entries = [];
    for (const key of Reflect.ownKeys(x)) {
        if (array && key === "length") continue;
        const property = Object.getOwnPropertyDescriptor(x, key);
        if (typeof key !== "string" || key === "$" || !property.enumerable
            || !Object.hasOwn(property, "value") || (array && key !== String(entries.length))) {
            throw new Error("unsupported property in observation");
        }
        entries.push([key, encode(property.value, isProxy, active)]);
    }
    active.delete(x);
    if (array && x.length !== entries.length) throw new Error("sparse observation");
    return array ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}

function prepare(binding, input) {
    if (!binding.arguments && !binding.addFields) return input;
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("expected a record input");
    }
    if (binding.arguments && Object.keys(input).length !== binding.arguments.length) {
        throw new Error("missing or extra argument field");
    }
    // Each input is freshly decoded. Copy additions per invocation as well,
    // so a target cannot change the next fixture by retaining a nested object.
    for (const [key, extra] of Object.entries(binding.addFields ?? {})) {
        const record = field(input, key);
        if (!record || typeof record !== "object" || Array.isArray(record)
            || Object.keys(extra).some(k => Object.hasOwn(record, k))) {
            throw new Error("expected disjoint native fields");
        }
        input[key] = {...record, ...decode(extra)};
    }
    return input;
}

function requests(raw, bindings, tests) {
    const names = Object.keys(bindings);
    if (tests.size !== names.length || names.some(name => !tests.has(name))) {
        throw new Error("generated operations and bindings differ");
    }
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || !rows.length) throw new Error("empty or invalid request batch");
    const seen = new Set();
    for (const row of rows) {
        if (!row || typeof row.id !== "string" || !row.id || typeof row.operation !== "string"
            || !Object.hasOwn(row, "input") || Object.keys(row).length !== 3) throw new Error("malformed request");
        if (seen.has(row.id)) throw new Error("duplicate case " + row.id);
        seen.add(row.id);
        if (!tests.has(row.operation)) throw new Error("unknown operation " + row.operation);
    }
    return rows;
}

// The neutral bundle imports public package functions and this transport.
// Only synchronous, receiver-independent calls returning plain data are
// supported. Neither engine exposes Node's native proxy detection.
import bindings from "./bindings.json";

export function run(tests) {
    const raw = typeof std === "undefined" ? readline() : std.in.readAsString();
    const observations = [];
    for (const {operation, id, input} of requests(raw, bindings, tests)) {
        const value = prepare(bindings[operation], decode(input));
        const actual = tests.get(operation)(value);
        observations.push({id, actual: encode(actual)});
    }
    print(JSON.stringify(observations));
}
