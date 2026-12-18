type TKey = "left" | "right";
type TRecord = { readonly [K in TKey]: string };

const select = (...args: [TRecord, "left" | "right"]): string => {
    if (args[1] === "left") {
        return args[0].left;
    }
    return args[0]["right"];
};

const build = (...args: [TRecord, "left" | "right"]): readonly ["selected", string] => ["selected", select(args[0], args[1])];

export { select, build };
