import type { ILintMessage } from "./style.interfaces.ts";
import type { TMsgFoldStep } from "./style.types.ts";

const foldMessages: TMsgFoldStep = (...args) => {
    const tail: Array<ILintMessage> = args[0].slice(1);
    return args[0][0] === undefined
        ? [[], args[1]]
        : [
            [[args[0][0], args[1]], ...foldMessages(tail, args[1])[0]],
            args[1],
        ];
};
export { foldMessages };
