type TList = readonly ["nil"] | readonly ["cons", string, TList];

const copy = (...args: [TList]): TList => {
    if (args[0][0] === "nil") {
        return ["nil"];
    }
    return ["cons", args[0][1], copy(args[0][2])];
};

const copyAlias = (...args: [TList]): TList => {
    if (args[0][0] === "nil") {
        return ["nil"];
    }
    const tail = args[0][2];
    return ["cons", args[0][1], copyAlias(tail)];
};

const build = (...args: [TList]): TList => copyAlias(copy(args[0]));

export { copy, copyAlias, build };
