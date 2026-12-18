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

// The adapter only transports data. The external verifier owns the oracle.
import {readFile} from "node:fs/promises";
import {createRequire, isBuiltin} from "node:module";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {types} from "node:util";
import {createContext, Script, runInContext} from "node:vm";

const bindings = JSON.parse(await readFile(new URL("bindings.json", import.meta.url), "utf8"));
const bundles = new Map();
const commonJS = createRequire(import.meta.url).cache;
async function load(binding, first) {
    if (!binding.global) {
        const specifier = binding.module ?? pathToFileURL(join(import.meta.dirname, "source", binding.file)).href;
        if (isBuiltin(specifier)) throw new Error("expected a staged module");
        const namespace = await import(specifier);
        // Named exports can be synthesised for CJS. Use the real exports object
        // for the method receiver. Never invent a named ESM export from a default.
        const cached = commonJS[fileURLToPath(import.meta.resolve(specifier))];
        return first !== "default" && cached && cached.exports === namespace.default
            ? cached.exports : namespace;
    }
    const file = join(import.meta.dirname, "source", binding.file);
    if (!bundles.has(file)) {
        // One script realm per bundle. This is a loader for trusted artefacts,
        // not a security boundary. No host ports or application setup are supplied.
        const context = createContext({TextEncoder, TextDecoder, URL, URLSearchParams});
        objects.add(runInContext("Object.prototype", context));
        arrays.add(runInContext("Array.prototype", context));
        const script = new Script(await readFile(file, "utf8"), {filename: file});
        script.runInContext(context, {timeout: 5000});
        bundles.set(file, context);
    }
    return field(bundles.get(file), binding.global);
}

async function bind(binding) {
    const keys = Array.isArray(binding.export) ? binding.export : [binding.export];
    let owner = await load(binding, keys[0]);
    for (const key of keys.slice(0, -1)) owner = field(owner, key);
    const operation = field(owner, keys.at(-1));
    if (typeof operation !== "function") throw new Error("export is not callable");
    return async (...args) => {
        let result;
        try {
            result = await Reflect.apply(operation, owner, args);
        } catch (error) {
            if (!binding.outcome || !types.isNativeError(error)) throw error;
            return {kind: "throw", name: error.name, message: error.message};
        }
        const value = (binding.observe ?? []).reduce(field, result);
        return binding.outcome ? {kind: "return", value} : value;
    };
}

export async function run(tests) {
    let raw = "";
    for await (const chunk of process.stdin.setEncoding("utf8")) raw += chunk;
    const operations = new Map();
    const observations = [];
    for (const row of requests(raw, bindings, tests)) {
        const name = row.operation;
        try {
            const input = prepare(bindings[name], decode(row.input));
            if (!operations.has(name)) operations.set(name, await bind(bindings[name]));
            const actual = await tests.get(name)(input, operations.get(name));
            observations.push({id: row.id, actual: encode(actual, types.isProxy)});
        } catch (error) {
            throw new Error("case " + row.id + " (" + name + ") failed", {cause: error});
        }
    }
    process.stdout.write(JSON.stringify(observations));
}
