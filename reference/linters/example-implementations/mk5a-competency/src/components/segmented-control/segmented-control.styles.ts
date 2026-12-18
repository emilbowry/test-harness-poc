import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    RADIUS_CONTROL_PX,
    SPACING_MD,
    SPACING_XS,
    VAR_ACCENT,
    VAR_BORDER,
    VAR_ON_ACCENT,
    VAR_TEXT_PRIMARY,
    WEIGHT_SEMIBOLD,
} from "../tokens/tokens.consts";

const SEG_ROW: IStyle<string> = {
    display: "inline-flex",
    flexDirection: "row",
    alignSelf: "flex-start",
    boxSizing: "border-box",
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    borderRadius: RADIUS_CONTROL_PX,
    overflow: "hidden",
};

const SEG_OFF: IStyle<string> = {
    borderStyle: "none",
    backgroundColor: "transparent",
    color: VAR_TEXT_PRIMARY,
    paddingTop: SPACING_XS,
    paddingBottom: SPACING_XS,
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    cursor: "pointer",
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    fontWeight: WEIGHT_SEMIBOLD,
};

const SEG_ON: IStyle<string> = {
    ...SEG_OFF,
    backgroundColor: VAR_ACCENT,
    color: VAR_ON_ACCENT,
};

export { SEG_OFF, SEG_ON, SEG_ROW };
