// These validators also determine the argument and return types checked by tsc.
// No package-specific code or expected results belong in this consumer.
type Guard<T> = (x: unknown) => x is T;
type Value<G> = G extends Guard<infer T> ? T : never;
type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
type Checked<T, G> = 0 extends (1 & T) ? never : DeepReadonly<Value<G>>;

const text = (x: unknown): x is string => typeof x === "string";
const integer = (x: unknown): x is number => Number.isSafeInteger(x);
const flag = (x: unknown): x is boolean => typeof x === "boolean";
const nil = (x: unknown): x is null => x === null;
const missing = (x: unknown): x is undefined => x === undefined;

function literal<T extends string | boolean | number>(v: T): Guard<T> {
    return (x): x is T => x === v;
}

function union<G extends Guard<unknown>[]>(...guards: G): Guard<Value<G[number]>> {
    return (x): x is Value<G[number]> => guards.some(matches => matches(x));
}

function plain(x: unknown): x is Record<string, unknown> {
    if (typeof x !== "object" || x === null || Array.isArray(x)) return false;
    const proto = Object.getPrototypeOf(x);
    return (proto === null || proto === Object.prototype) && Reflect.ownKeys(x).every(key => {
        const prop = Object.getOwnPropertyDescriptor(x, key);
        return typeof key === "string" && prop?.enumerable === true && Object.hasOwn(prop, "value");
    });
}

function dense(x: unknown): x is unknown[] {
    if (!Array.isArray(x) || Object.getPrototypeOf(x) !== Array.prototype
        || Reflect.ownKeys(x).length !== x.length + 1) return false;
    for (let i = 0; i < x.length; i++) {
        const prop = Object.getOwnPropertyDescriptor(x, i);
        if (!prop?.enumerable || !Object.hasOwn(prop, "value")) return false;
    }
    return true;
}

function list<T>(item: Guard<T>): Guard<T[]> {
    return (x): x is T[] => dense(x) && x.every(item);
}

function dictionary<T>(item: Guard<T>): Guard<Record<string, T>> {
    return (x): x is Record<string, T> =>
        plain(x) && !Object.hasOwn(x, "$") && Object.values(x).every(item);
}

type Tuple<G> = { [K in keyof G]: Value<G[K]> };
function tuple<G extends Guard<unknown>[]>(...guards: G): Guard<Tuple<G>> {
    return (x): x is Tuple<G> =>
        dense(x) && x.length === guards.length && guards.every((check, i) => check(x[i]));
}

type Fields = Record<string, Guard<unknown>>;
type Shape<R, O> = { [K in keyof R]: Value<R[K]> } & { [K in keyof O]?: Value<O[K]> };
function shape<R extends Fields, O extends Fields>(required: R, optional: O): Guard<Shape<R, O>> {
    return (x): x is Shape<R, O> =>
        plain(x)
        && Object.keys(x).every(k => Object.hasOwn(required, k) || Object.hasOwn(optional, k))
        && Object.entries(required).every(([key, check]) => Object.hasOwn(x, key) && check(x[key]))
        && Object.entries(optional).every(([key, check]) => !Object.hasOwn(x, key) || check(x[key]));
}

// Integers are mathematical values. Neither side of the wire carries a sign on zero.
function decode(x: unknown): unknown {
    if (x === 0) return 0;
    if (Array.isArray(x)) return x.map(decode);
    if (!plain(x)) return x;
    if (Object.hasOwn(x, "$")) {
        if (Object.keys(x).length === 1 && x.$ === "undefined") return undefined;
        throw new Error("malformed undefined sentinel");
    }
    // fromEntries defines own data properties, including constructor and __proto__.
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, decode(v)]));
}

// Encode immediately after validating each native result. Retain present undefined
// properties, which would otherwise disappear during JSON.stringify.
function encode(x: unknown): unknown {
    if (x === 0) return 0;
    if (x === undefined) return { $: "undefined" };
    if (Array.isArray(x)) return x.map(encode);
    if (plain(x)) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, encode(v)]));
    return x;
}

// Only opt-in operations capture native errors. Wire decoding, validation
// and observation projection run outside the catch in either mode.
type Outcome<T> = {kind: "return"; value: T} | {kind: "throw"; name: string; message: string};
async function attempt<T>(call: () => T): Promise<Outcome<Awaited<T>>> {
    let value: Awaited<T>;
    try {
        value = await call();
    } catch (error) {
        if (!(error instanceof Error)) throw error;
        return {kind: "throw", name: error.name, message: error.message};
    }
    return {kind: "return", value};
}

declare const process: {
    stdin: { setEncoding(encoding: "utf8"): AsyncIterable<string> };
    stdout: { write(json: string): void };
};

async function main(): Promise<void> {
    let raw = "";
    for await (const chunk of process.stdin.setEncoding("utf8")) raw += chunk;
    const requests: unknown = JSON.parse(raw);
    if (!dense(requests) || !requests.length) throw new Error("empty or invalid request batch");
    const seen = new Set<string>();
    const observations = [];
    for (const row of requests) {
        if (!plain(row) || Object.keys(row).length !== 3 || !text(row.id) || !row.id
            || !text(row.operation) || !Object.hasOwn(row, "input")) throw new Error("malformed request");
        if (seen.has(row.id)) throw new Error("duplicate case " + row.id);
        seen.add(row.id);
        try {
            const actual = await invoke(row.operation, decode(row.input));
            observations.push({id: row.id, actual: encode(actual)});
        } catch (error) {
            throw new Error("case " + row.id + " (" + row.operation + ") failed", {cause: error});
        }
    }
    process.stdout.write(JSON.stringify(observations));
}
