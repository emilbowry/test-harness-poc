const build = (...args: [number, boolean]): number => {
    if (args[1] === true) {
        return Math.random();
    }
    return args[0] + 1;
};

export { build };
