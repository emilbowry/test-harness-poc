import type { TStyleFactory } from "../style/style.types";
import { VAR_BORDER, ZERO_PX } from "../tokens/tokens.consts";

const ruleStyle: TStyleFactory = (...args) => ({
    borderStyle: "none",
    borderTopStyle: "solid",
    borderTopWidth: args[0],
    borderTopColor: VAR_BORDER,
    margin: ZERO_PX,
});

const columnStyle: TStyleFactory = (...args) => ({
    width: args[0],
    alignSelf: "stretch",
    backgroundColor: VAR_BORDER,
    margin: ZERO_PX,
});

export { columnStyle, ruleStyle };
