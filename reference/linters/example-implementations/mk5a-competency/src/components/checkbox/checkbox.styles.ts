import type { IStyle } from "../style/style.interfaces";
import {
    CONTROL_SIZE_PX,
    VAR_ACCENT,
    HAIRLINE_PX,
    VAR_BORDER,
    VAR_BG,
    VAR_ON_ACCENT,
    RADIUS_CONTROL_PX,
    ZERO_PX,
} from "../tokens/tokens.consts";

const CHECKBOX_OFF: IStyle<string> = {
    width: CONTROL_SIZE_PX,
    height: CONTROL_SIZE_PX,
    borderRadius: RADIUS_CONTROL_PX,
    backgroundColor: VAR_BG,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    cursor: "pointer",
    padding: ZERO_PX,
};

const CHECKBOX_ON: IStyle<string> = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: VAR_ON_ACCENT,
    width: CONTROL_SIZE_PX,
    height: CONTROL_SIZE_PX,
    borderRadius: RADIUS_CONTROL_PX,
    backgroundColor: VAR_ACCENT,
    borderStyle: "none",
    cursor: "pointer",
    padding: ZERO_PX,
};

export { CHECKBOX_OFF, CHECKBOX_ON };
