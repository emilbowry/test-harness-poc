const state: { value: number } = { value: 0 };

const build = (...args: [number, boolean]): number => {
    if (args[1] === true) {
        state.value = args[0];
        return args[0];
    }
    return args[0] + 1;
};

export { build };
