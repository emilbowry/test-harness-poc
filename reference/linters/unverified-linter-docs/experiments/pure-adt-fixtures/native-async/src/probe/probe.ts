type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = async (...args: [TList]): Promise<TList> => args[0];

export { build };
