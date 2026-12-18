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
