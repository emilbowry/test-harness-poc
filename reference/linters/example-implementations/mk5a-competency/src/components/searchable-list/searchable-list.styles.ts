import type { IStyle } from "../style/style.interfaces";
import { FULL_WIDTH } from "../text-input/text-input.consts";
import {
    BODY2_SIZE_PX,
    VAR_TEXT_PRIMARY,
    FONT_STACK,
    HAIRLINE_PX,
    VAR_BG,
    VAR_BORDER,
    VAR_TEXT_SECONDARY,
    SPACING_MD,
    SPACING_SM,
    SPACING_XL,
} from "../tokens/tokens.consts";

const SHELL: IStyle<string> = {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    width: FULL_WIDTH,
    backgroundColor: VAR_BG,
};

const TOOLBAR: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_SM,
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    paddingTop: SPACING_SM,
    paddingBottom: SPACING_SM,
};

const BODY: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
};

const ROW: IStyle<string> = {
    boxSizing: "border-box",
    paddingLeft: SPACING_MD,
    paddingRight: SPACING_MD,
    paddingTop: SPACING_SM,
    paddingBottom: SPACING_SM,
    borderBottomStyle: "solid",
    borderBottomWidth: HAIRLINE_PX,
    borderBottomColor: VAR_BORDER,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_PRIMARY,
};

const EMPTY_STATE: IStyle<string> = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING_XL,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    color: VAR_TEXT_SECONDARY,
};

export { BODY, EMPTY_STATE, ROW, SHELL, TOOLBAR };
