import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    BODY2_SIZE_PX,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    FONT_STACK,
    VAR_ACCENT,
    VAR_SURFACE,
    SPACING_MD,
    SPACING_SM,
    ZERO_PX,
} from "../tokens/tokens.consts";

const LIST: IStyle<string> = {
    listStyleType: "none",
    margin: ZERO_PX,
    paddingLeft: ZERO_PX,
    display: "flex",
    flexDirection: "column",
};

const OPTION_ROW: IStyle<string> = {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING_SM,
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    paddingTop: SPACING_SM,
    paddingBottom: SPACING_SM,
    width: FULL_WIDTH,
    borderStyle: "none",
    backgroundColor: "transparent",
    textAlign: "left",
    cursor: "pointer",
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
};

const MULTI_ROW: IStyle<string> = {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: SPACING_SM,
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    paddingTop: SPACING_SM,
    paddingBottom: SPACING_SM,
    width: FULL_WIDTH,
    borderStyle: "none",
    backgroundColor: "transparent",
    textAlign: "left",
    cursor: "pointer",
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
};

const OPTION_ROW_ON: IStyle<string> = {
    ...OPTION_ROW,
    backgroundColor: VAR_SURFACE,
};

const MULTI_ROW_ON: IStyle<string> = {
    ...MULTI_ROW,
    backgroundColor: VAR_SURFACE,
};

const TRIGGER_SET: IStyle<string> = {
    color: VAR_TEXT_PRIMARY,
};

const TRIGGER_EMPTY: IStyle<string> = {
    color: VAR_TEXT_SECONDARY,
};

const CHECK: IStyle<string> = {
    color: VAR_ACCENT,
};

export {
    CHECK,
    LIST,
    MULTI_ROW,
    MULTI_ROW_ON,
    OPTION_ROW,
    OPTION_ROW_ON,
    TRIGGER_EMPTY,
    TRIGGER_SET,
};
