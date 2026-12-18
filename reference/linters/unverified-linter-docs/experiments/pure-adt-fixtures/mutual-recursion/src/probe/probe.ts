type TList = readonly ["nil"] | readonly ["cons", string, TList];

const first = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    return second(args[0][2]);
};

const second = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    return first(args[0][2]);
};

const build = (...args: [TList]): string => first(args[0]);

export { first, second, build };
