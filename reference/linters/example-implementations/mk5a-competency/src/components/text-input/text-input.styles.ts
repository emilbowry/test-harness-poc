import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    CONTROL_HEIGHT,
    VAR_TEXT_PRIMARY,
    DISABLED_OPACITY,
    FONT_STACK,
    HAIRLINE_PX,
    VAR_SURFACE,
    VAR_BORDER,
    VAR_BG,
    RADIUS_CONTROL_PX,
    SPACING_MD,
    SPACING_SM,
} from "../tokens/tokens.consts";
import { FULL_WIDTH } from "./text-input.consts";

const TIN_BASE: IStyle<string> = {
    ...pillStyle(CONTROL_HEIGHT),
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    boxSizing: "border-box",
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
    width: FULL_WIDTH,
};

const TIN_OUTLINE: IStyle<string> = {
    ...TIN_BASE,
    backgroundColor: VAR_BG,
};

const TIN_OUTLINE_OFF: IStyle<string> = {
    ...TIN_OUTLINE,
    opacity: DISABLED_OPACITY,
    cursor: "not-allowed",
};

const TIN_FILLED: IStyle<string> = {
    ...TIN_BASE,
    backgroundColor: VAR_SURFACE,
};

const TIN_FILLED_OFF: IStyle<string> = {
    ...TIN_FILLED,
    opacity: DISABLED_OPACITY,
    cursor: "not-allowed",
};

const TIN_AREA_BASE: IStyle<string> = {
    borderRadius: RADIUS_CONTROL_PX,
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    paddingTop: SPACING_SM,
    paddingBottom: SPACING_SM,
    boxSizing: "border-box",
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
    width: FULL_WIDTH,
    resize: "none",
};

const TIN_AREA_OUTLINE: IStyle<string> = {
    ...TIN_AREA_BASE,
    backgroundColor: VAR_BG,
};

const TIN_AREA_OUTLINE_OFF: IStyle<string> = {
    ...TIN_AREA_OUTLINE,
    opacity: DISABLED_OPACITY,
    cursor: "not-allowed",
};

const TIN_AREA_FILLED: IStyle<string> = {
    ...TIN_AREA_BASE,
    backgroundColor: VAR_SURFACE,
};

const TIN_AREA_FILLED_OFF: IStyle<string> = {
    ...TIN_AREA_FILLED,
    opacity: DISABLED_OPACITY,
    cursor: "not-allowed",
};

export {
    TIN_AREA_FILLED,
    TIN_AREA_FILLED_OFF,
    TIN_AREA_OUTLINE,
    TIN_AREA_OUTLINE_OFF,
    TIN_FILLED,
    TIN_FILLED_OFF,
    TIN_OUTLINE,
    TIN_OUTLINE_OFF,
};
