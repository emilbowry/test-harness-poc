import type { IStyle } from "../style/style.interfaces";
import {
    CONTROL_HEIGHT,
    VAR_ACCENT,
    VAR_BORDER,
    SPACING_LG,
    SPACING_XL,
} from "../tokens/tokens.consts";
import {
    RING_LG_PX,
    RING_MD_PX,
    RING_SM_PX,
    ROUND_PERCENT,
} from "./spinner.consts";

const SPINNER_MD: IStyle<string> = {
    display: "inline-block",
    boxSizing: "border-box",
    width: SPACING_XL,
    height: SPACING_XL,
    borderStyle: "solid",
    borderWidth: RING_MD_PX,
    borderRadius: ROUND_PERCENT,
    borderTopColor: VAR_ACCENT,
    borderRightColor: VAR_ACCENT,
    borderBottomColor: VAR_ACCENT,
    borderLeftColor: VAR_BORDER,
};

const SPINNER_SM: IStyle<string> = {
    ...SPINNER_MD,
    width: SPACING_LG,
    height: SPACING_LG,
    borderWidth: RING_SM_PX,
};

const SPINNER_LG: IStyle<string> = {
    ...SPINNER_MD,
    width: CONTROL_HEIGHT,
    height: CONTROL_HEIGHT,
    borderWidth: RING_LG_PX,
};

export { SPINNER_LG, SPINNER_MD, SPINNER_SM };
