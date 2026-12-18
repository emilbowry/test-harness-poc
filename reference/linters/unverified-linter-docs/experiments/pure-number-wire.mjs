// Universal tagged data transport. Only parseWire(text) is an ingress boundary.
// encodeWire/stringifyWire receive already-admitted plain data or harness-owned
// values; they do not certify arbitrary host objects, proxies, or their purity.
const limits = Object.freeze({ textCodeUnits: 1048576, dataNodes: 100000, dataDepth: 256 });
const badKeys = new Set(["__proto__", "constructor", "prototype"]);
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const freeze = value => { if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
export const NUMBER_WIRE_VERSION = "number-wire-v1";
export const NUMBER_WIRE_LIMITS = limits;

export function numberAtom(value) {
    if (typeof value !== "number") fail("WIRE_NUMBER", "Number atom encoder requires a primitive Number");
    if (Number.isNaN(value)) return "NaN";
    if (Object.is(value, -0)) return "-0";
    return String(value);
}

export function numberFromAtom(atom) {
    if (typeof atom !== "string") fail("WIRE_NUMBER", "Number atoms must be primitive text");
    if (atom === "NaN") return NaN;
    if (atom === "-0") return -0;
    if (atom === "Infinity") return Infinity;
    if (atom === "-Infinity") return -Infinity;
    const value = Number(atom);
    if (!Number.isFinite(value) || numberAtom(value) !== atom) fail("WIRE_NUMBER", "Finite Number atom must be its canonical round-tripping spelling");
    return value;
}

const budget = (state, depth) => {
    if (++state.nodes > limits.dataNodes || depth > limits.dataDepth) fail("RESOURCE_LIMIT", "Wire data exceeds the node/depth resource policy; this is not schema nonmembership");
};

export function encodeWire(value) {
    const state = { nodes: 0 };
    const ancestors = new Set();
    function encode(current, depth) {
        budget(state, depth);
        if (current === null) return ["null"];
        if (typeof current === "boolean") return ["boolean", current];
        if (typeof current === "string") return ["text", current];
        if (typeof current === "number") return ["number", numberAtom(current)];
        if (typeof current !== "object") fail("WIRE_VALUE", "Only primitive scalars and plain finite data are encodable");
        if (ancestors.has(current)) fail("WIRE_VALUE", "Wire data must be acyclic");
        if (Object.getOwnPropertySymbols(current).length) fail("WIRE_VALUE", "Symbol fields are outside the wire grammar");
        const descriptors = Object.getOwnPropertyDescriptors(current);
        for (const descriptor of Object.values(descriptors)) if (!Object.hasOwn(descriptor, "value")) fail("WIRE_VALUE", "Accessors are outside the wire grammar");
        ancestors.add(current);
        try {
            if (Array.isArray(current)) {
                const keys = Object.keys(descriptors).filter(key => key !== "length");
                if (keys.length !== current.length || keys.some((key, index) => key !== String(index))) fail("WIRE_VALUE", "Wire tuples must be dense arrays without extra properties");
                return ["tuple", keys.map(key => encode(descriptors[key].value, depth + 1))];
            }
            const prototype = Object.getPrototypeOf(current);
            if (prototype !== Object.prototype && prototype !== null) fail("WIRE_VALUE", "Wire records must have an ordinary or null prototype");
            const keys = Object.keys(descriptors).sort();
            if (keys.some(key => badKeys.has(key) || !descriptors[key].enumerable)) fail("WIRE_VALUE", "Prototype-sensitive or hidden record fields are excluded");
            return ["record", keys.map(key => [key, encode(descriptors[key].value, depth + 1)])];
        } finally { ancestors.delete(current); }
    }
    return freeze(encode(value, 0));
}

export function stringifyWire(value) {
    const text = JSON.stringify(encodeWire(value));
    if (text.length > limits.textCodeUnits) fail("RESOURCE_LIMIT", "Wire text exceeds the input resource policy");
    return text;
}

export function parseWire(text) {
    if (typeof text !== "string") fail("WIRE_TEXT", "Wire ingress requires primitive text; host coercion is forbidden");
    if (text.length > limits.textCodeUnits) fail("RESOURCE_LIMIT", "Wire text exceeds the input resource policy");
    let raw;
    try { raw = JSON.parse(text); } catch { fail("WIRE_GRAMMAR", "Invalid wire JSON text"); }
    const state = { nodes: 0 };
    function decode(node, depth) {
        budget(state, depth);
        if (!Array.isArray(node)) fail("WIRE_GRAMMAR", "Every wire value needs its explicit tag");
        const tag = node[0];
        if (tag === "null" && node.length === 1) return null;
        if (node.length !== 2) fail("WIRE_GRAMMAR", "Wire node has the wrong arity");
        if (tag === "boolean" && typeof node[1] === "boolean") return node[1];
        if (tag === "text" && typeof node[1] === "string") return node[1];
        if (tag === "number") return numberFromAtom(node[1]);
        if (tag === "tuple" && Array.isArray(node[1])) return Object.freeze(node[1].map(item => decode(item, depth + 1)));
        if (tag === "record" && Array.isArray(node[1])) {
            const keys = new Set();
            const entries = node[1].map(entry => {
                if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || badKeys.has(entry[0]) || keys.has(entry[0])) fail("WIRE_GRAMMAR", "Record entries require distinct ordinary text keys");
                keys.add(entry[0]);
                return [entry[0], decode(entry[1], depth + 1)];
            });
            return Object.freeze(Object.fromEntries(entries));
        }
        fail("WIRE_GRAMMAR", "Unknown tag or wrong wire payload");
    }
    return decode(raw, 0);
}
