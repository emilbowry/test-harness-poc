import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    BODY2_SIZE_PX,
    CAPTION_SIZE_PX,
    CONTROL_HEIGHT,
    FONT_STACK,
    FONT_WEIGHT_MEDIUM,
    HAIRLINE_PX,
    RADIUS_CONTROL_PX,
    VAR_BG,
    VAR_BORDER,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    SPACING_SM,
} from "../tokens/tokens.consts";
import { FILTER_HEIGHT } from "./dropdown-trigger.consts";

const FILTER_TRIGGER: IStyle<string> = {
    ...pillStyle(FILTER_HEIGHT),
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    gap: SPACING_SM,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    backgroundColor: VAR_BG,
    color: VAR_TEXT_PRIMARY,
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
    fontWeight: FONT_WEIGHT_MEDIUM,
    cursor: "pointer",
    whiteSpace: "nowrap",
};

const SELECT_TRIGGER: IStyle<string> = {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: SPACING_SM,
    width: FULL_WIDTH,
    height: CONTROL_HEIGHT,
    paddingLeft: SPACING_SM,
    paddingRight: SPACING_SM,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    borderRadius: RADIUS_CONTROL_PX,
    backgroundColor: VAR_BG,
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    fontWeight: FONT_WEIGHT_MEDIUM,
    cursor: "pointer",
};

const CHEVRON: IStyle<string> = {
    display: "inline-flex",
    alignItems: "center",
    color: VAR_TEXT_SECONDARY,
    transition: "transform 160ms ease",
};

export { CHEVRON, FILTER_TRIGGER, SELECT_TRIGGER };
