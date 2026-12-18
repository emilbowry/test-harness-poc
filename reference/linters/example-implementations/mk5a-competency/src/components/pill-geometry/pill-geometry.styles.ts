import type { TStyleFactory } from "../style/style.types";

const pillStyle: TStyleFactory = (...args) => ({
    height: args[0],
    lineHeight: args[0],
    borderRadius: `calc(${args[0]} / 2)`,
    paddingLeft: `calc(${args[0]} / 2)`,
    paddingRight: `calc(${args[0]} / 2)`,
});

export { pillStyle };
