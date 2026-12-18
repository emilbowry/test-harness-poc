type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    return build(args[0]);
};

export { build };
