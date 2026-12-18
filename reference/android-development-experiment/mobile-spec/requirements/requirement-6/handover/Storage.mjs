import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

export function commands() {
    let db = {};
    // RESP array replies contain only strings, numbers and nested arrays.
    // Lua CJSON encodes an empty table as an object.
    const unpack = v => Array.isArray(v) ? v.map(unpack) :
        v && typeof v === "object" && !Object.keys(v).length ? [] : v;
    return {
        async eval(script, count, ...args) {
            const input = JSON.stringify({db, script, keys:args.slice(0,count), argv:args.slice(count).map(String)});
            const result = JSON.parse(execFileSync("lua", [fileURLToPath(new URL("./Commands.lua", import.meta.url))], {input}));
            db = result.db;
            return unpack(result.reply);
        }
    };
}

// Opaque bytes only. The production archive store owns key selection,
// completion indexing, lookup, partitioning and restart.
export function objects() {
    const files = new Map();
    let generation = 0;
    function put({key,bytes}) { files.set(key, {bytes:bytes.slice(), etag:String(++generation)}); }
    return {
        put,
        putIfUnchanged(object, etag) {
            if ((files.get(object.key)?.etag ?? null) !== etag) return false;
            put(object);
            return true;
        },
        contains:key => files.has(key),
        getWithTagIfPresent:key => files.get(key) ?? null,
        getIfPresent:key => files.get(key)?.bytes ?? null,
        keysUnder:prefix => [...files.keys()].filter(k => k.startsWith(prefix))
    };
}
