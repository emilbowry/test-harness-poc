type TInput = { get value(): string };

const build = (...args: [TInput]): string => args[0].value;

export { build };
