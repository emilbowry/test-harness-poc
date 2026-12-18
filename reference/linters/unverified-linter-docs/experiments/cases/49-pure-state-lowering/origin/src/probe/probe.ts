import type { TBuild } from "./probe.types.ts";

const build: TBuild = (...args) => ({
    kind: "perform",
    resource: "counter",
    operation: "write",
    input: { kind: "literal", value: { tag: "Int", value: args[0] } },
    bind: "written",
    next: {
        kind: "perform",
        resource: "counter",
        operation: "read",
        input: { kind: "literal", value: { tag: "Unit" } },
        bind: "observed",
        next: { kind: "return", value: { kind: "ref", name: "observed" } },
    },
});

export { build };
