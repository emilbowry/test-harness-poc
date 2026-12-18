import type { TCopy, TBuild } from "./probe.types.ts";

const echo: TCopy = (...args) => args[0];

const build: TBuild = (...args) => {
    const value: string = echo(args[0]);
    return { kind: "return", value: { kind: "literal", value: { tag: "Text", value: value } } };
};

export { echo, build };
