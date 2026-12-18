import type { IStyle } from "../style/style.interfaces";
import {
    CAPTION_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    HEADING1_SIZE_PX,
    VAR_BG,
    VAR_SURFACE,
    VAR_TEXT_SECONDARY,
} from "../tokens/tokens.consts";

const stackStyle: IStyle<string> = {
    display: "inline-flex",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: `calc(${HEADING1_SIZE_PX} / 2)`,
};

const thumbStyle: IStyle<string> = {
    boxSizing: "border-box",
    width: HEADING1_SIZE_PX,
    height: HEADING1_SIZE_PX,
    borderRadius: `calc(${HEADING1_SIZE_PX} / 2)`,
    objectFit: "cover",
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BG,
    marginLeft: `calc(${HEADING1_SIZE_PX} / -2)`,
};

const overflowStyle: IStyle<string> = {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: HEADING1_SIZE_PX,
    height: HEADING1_SIZE_PX,
    borderRadius: `calc(${HEADING1_SIZE_PX} / 2)`,
    backgroundColor: VAR_SURFACE,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BG,
    color: VAR_TEXT_SECONDARY,
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
    marginLeft: `calc(${HEADING1_SIZE_PX} / -2)`,
};

export { overflowStyle, stackStyle, thumbStyle };
