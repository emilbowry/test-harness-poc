type TInput = readonly ["payload", () => string];

const build = (...args: [TInput]): string => args[0][0];

export { build };
