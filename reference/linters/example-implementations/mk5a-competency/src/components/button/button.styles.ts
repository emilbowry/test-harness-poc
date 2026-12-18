import { pillStyle } from "../pill-geometry/pill-geometry.styles";
import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    CONTROL_SM_REM,
    VAR_ACCENT,
    DISABLED_OPACITY,
    FONT_STACK,
    VAR_ON_ACCENT,
    VAR_SEVERITY_HIGH_FILL,
    VAR_SEVERITY_HIGH_TEXT,
    WEIGHT_SEMIBOLD,
} from "../tokens/tokens.consts";

const BUTTON_PRIMARY: IStyle<string> = {
    ...pillStyle(CONTROL_SM_REM),
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    backgroundColor: VAR_ACCENT,
    color: VAR_ON_ACCENT,
    borderStyle: "none",
    fontSize: BODY2_SIZE_PX,
    fontWeight: WEIGHT_SEMIBOLD,
    fontFamily: FONT_STACK,
    cursor: "pointer",
};

const BUTTON_DANGER: IStyle<string> = {
    ...BUTTON_PRIMARY,
    backgroundColor: VAR_SEVERITY_HIGH_FILL,
    color: VAR_SEVERITY_HIGH_TEXT,
};

const BUTTON_PRIMARY_DISABLED: IStyle<string> = {
    ...BUTTON_PRIMARY,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

const BUTTON_DANGER_DISABLED: IStyle<string> = {
    ...BUTTON_DANGER,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

export {
    BUTTON_DANGER,
    BUTTON_DANGER_DISABLED,
    BUTTON_PRIMARY,
    BUTTON_PRIMARY_DISABLED,
};
