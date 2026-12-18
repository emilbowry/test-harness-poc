type TList = readonly ["nil"] | readonly ["cons", string, TList];

const state: { value: string } = { value: "initial" };
const build = (...args: [TList]): string => {
    if (args[0][0] === "nil") {
        return "nil";
    }
    state.value = args[0][1];
    return "changed";
};

export { build };
