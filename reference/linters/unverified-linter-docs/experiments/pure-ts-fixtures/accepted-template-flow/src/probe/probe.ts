const same = (...args: [string]): string => args[0];
const build = (...args: [string, "left" | "right", string]): string[] => {
    const first = same(args[0]);
    return [args[1], first, args[1]];
};
const literalObject = (...args: []): { kind: "parameter"; index: 0 } => ({ kind: "parameter", index: 0 });
export { build, literalObject };
