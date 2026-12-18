type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList]): number => {
    if (args[0][0] === "nil") {
        return 0;
    }
    return Date.now();
};

export { build };
