import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { TStyleFactory } from "../style/style.types";
import {
    CAPTION_SIZE_PX,
    VAR_TEXT_PRIMARY,
    FONT_STACK,
    FONT_WEIGHT_MEDIUM,
    VAR_SURFACE,
} from "../tokens/tokens.consts";

const labelStyle: TStyleFactory = (...args) => ({
    ...pillStyle(args[0]),
    display: "inline-flex",
    alignItems: "center",
    backgroundColor: VAR_SURFACE,
    color: VAR_TEXT_PRIMARY,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: FONT_WEIGHT_MEDIUM,
    fontFamily: FONT_STACK,
    whiteSpace: "nowrap",
});

export { labelStyle };
