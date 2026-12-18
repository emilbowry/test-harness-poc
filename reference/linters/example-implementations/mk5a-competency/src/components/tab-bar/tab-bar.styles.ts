import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    CONTROL_HEIGHT,
    FONT_STACK,
    FONT_WEIGHT_MEDIUM,
    VAR_ACCENT,
    VAR_SURFACE,
    VAR_TEXT_SECONDARY,
    SPACING_MD,
    SPACING_SM,
    SPACING_XS,
    WEIGHT_SEMIBOLD,
} from "../tokens/tokens.consts";

const barStyle: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    gap: SPACING_XS,
    padding: SPACING_SM,
    overflowX: "auto",
};

const TAB_BASE: IStyle<string> = {
    ...pillStyle(CONTROL_HEIGHT),
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    borderStyle: "none",
    backgroundColor: "transparent",
    cursor: "pointer",
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    whiteSpace: "nowrap",
};

const TAB_ON: IStyle<string> = {
    ...TAB_BASE,
    backgroundColor: VAR_SURFACE,
    color: VAR_ACCENT,
    fontWeight: WEIGHT_SEMIBOLD,
};

const TAB_OFF: IStyle<string> = {
    ...TAB_BASE,
    color: VAR_TEXT_SECONDARY,
    fontWeight: FONT_WEIGHT_MEDIUM,
};

export { TAB_BASE, TAB_OFF, TAB_ON, barStyle };
