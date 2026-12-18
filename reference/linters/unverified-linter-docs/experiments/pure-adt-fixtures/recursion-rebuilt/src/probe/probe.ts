type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    return build(["cons", args[0][1], args[0][2]]);
};

export { build };
