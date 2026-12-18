type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList, TList]): string => {
    if (args[0][0] === "cons") {
        return build(args[0][2], args[0]);
    }
    if (args[1][0] === "cons") {
        return build(args[1], args[1][2]);
    }
    return "nil";
};

export { build };
