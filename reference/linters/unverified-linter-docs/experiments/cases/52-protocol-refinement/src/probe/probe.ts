import type { TBuild } from "./probe.types.ts";

const positive: TBuild = (...args) => ({
    kind: "perform",
    resource: "audit",
    operation: "emit",
    input: { kind: "literal", value: { tag: "Text", value: "accepted" } },
    bind: "first",
    next: {
        kind: "return",
        value: { kind: "literal", value: { tag: "Int", value: args[0] } },
    },
});

const duplicate: TBuild = (...args) => ({
    kind: "perform",
    resource: "audit",
    operation: "emit",
    input: { kind: "literal", value: { tag: "Text", value: "accepted" } },
    bind: "first",
    next: {
        kind: "perform",
        resource: "audit",
        operation: "emit",
        input: { kind: "literal", value: { tag: "Text", value: "accepted" } },
        bind: "second",
        next: {
            kind: "return",
            value: { kind: "literal", value: { tag: "Int", value: args[0] } },
        },
    },
});

const omitted: TBuild = (...args) => ({
    kind: "return",
    value: { kind: "literal", value: { tag: "Int", value: args[0] } },
});

const wrongPayload: TBuild = (...args) => ({
    kind: "perform",
    resource: "audit",
    operation: "emit",
    input: { kind: "literal", value: { tag: "Text", value: "other" } },
    bind: "first",
    next: {
        kind: "return",
        value: { kind: "literal", value: { tag: "Int", value: args[0] } },
    },
});

const wrongResult: TBuild = (...args) => ({
    kind: "perform",
    resource: "audit",
    operation: "emit",
    input: { kind: "literal", value: { tag: "Text", value: "accepted" } },
    bind: "first",
    next: {
        kind: "return",
        value: { kind: "literal", value: { tag: "Int", value: "0" } },
    },
});

export { positive, duplicate, omitted, wrongPayload, wrongResult };
