const build = (...args: [number]): Promise<number> => Promise.resolve(args[0]);

export { build };
