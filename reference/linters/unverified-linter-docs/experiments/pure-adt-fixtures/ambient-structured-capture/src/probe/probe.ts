type TInput = readonly ["payload", string];

const captured: TInput = ["payload", "ambient"];
const build = (...args: [string]): readonly [string, TInput] => [args[0], captured];

export { build };
