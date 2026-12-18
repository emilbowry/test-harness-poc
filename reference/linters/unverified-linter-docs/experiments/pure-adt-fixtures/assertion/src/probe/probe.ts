type TList = readonly ["nil"] | readonly ["cons", string, TList];

const build = (...args: [TList]): TList => args[0] as TList;

export { build };
