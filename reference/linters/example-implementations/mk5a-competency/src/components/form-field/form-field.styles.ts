import type { IStyle } from "../style/style.interfaces";
import {
    CAPTION_SIZE_PX,
    FONT_STACK,
    VAR_ACCENT,
    VAR_TEXT_PRIMARY,
    VAR_TEXT_SECONDARY,
    VAR_SEVERITY_HIGH_FILL,
    SPACING_XS,
    WEIGHT_SEMIBOLD,
} from "../tokens/tokens.consts";
import { MICRO_LABEL_TRACKING } from "./form-field.consts";

const stackStyle: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_XS,
};

const labelStyle: IStyle<string> = {
    display: "inline-flex",
    alignItems: "center",
    gap: SPACING_XS,
    fontSize: CAPTION_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    color: VAR_TEXT_PRIMARY,
    fontFamily: FONT_STACK,
    textTransform: "uppercase",
    letterSpacing: MICRO_LABEL_TRACKING,
};

const requiredStyle: IStyle<string> = {
    color: VAR_ACCENT,
};

const messageStyle: IStyle<string> = {
    fontSize: CAPTION_SIZE_PX,
    fontFamily: FONT_STACK,
};

const hintStyle: IStyle<string> = {
    ...messageStyle,
    color: VAR_TEXT_SECONDARY,
};

const errorStyle: IStyle<string> = {
    ...messageStyle,
    color: VAR_SEVERITY_HIGH_FILL,
};

export { errorStyle, hintStyle, labelStyle, requiredStyle, stackStyle };
