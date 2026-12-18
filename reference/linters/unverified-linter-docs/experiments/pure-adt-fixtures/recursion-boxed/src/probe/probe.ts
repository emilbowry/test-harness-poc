type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    const box: readonly [TList] = [args[0]];
    return build(box[0]);
};

export { build };
