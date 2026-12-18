import type { TGrowOf } from "../bar-chart/bar-chart.types";
import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    HAIRLINE_PX,
    SPACING_MD,
    SPACING_XL,
    VAR_BG,
    VAR_BORDER,
    ZERO_PX,
} from "../tokens/tokens.consts";

const SLIDEOVER: IStyle<string> = {
    height: FULL_WIDTH,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: SPACING_MD,
    padding: SPACING_XL,
    backgroundColor: VAR_BG,
    borderLeftStyle: "solid",
    borderLeftWidth: HAIRLINE_PX,
    borderLeftColor: VAR_BORDER,
};

const slideOf: TGrowOf = (...args) => ({
    position: "fixed",
    top: ZERO_PX,
    right: ZERO_PX,
    bottom: ZERO_PX,
    minWidth: args[1],
    width: `min(${String(args[0])}px, 60vw)`,
});

export { SLIDEOVER, slideOf };
