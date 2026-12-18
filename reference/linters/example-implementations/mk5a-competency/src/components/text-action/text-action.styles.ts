import type { IStyle } from "../style/style.interfaces";
import {
    BODY2_SIZE_PX,
    DISABLED_OPACITY,
    FONT_STACK,
    VAR_ACCENT,
    VAR_TEXT_PRIMARY,
    VAR_SEVERITY_HIGH_FILL,
    WEIGHT_REGULAR,
    ZERO_PX,
} from "../tokens/tokens.consts";

const TEXT_DEFAULT: IStyle<string> = {
    backgroundColor: "transparent",
    borderStyle: "none",
    padding: ZERO_PX,
    cursor: "pointer",
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY2_SIZE_PX,
    fontFamily: FONT_STACK,
    textDecorationLine: "underline",
    fontWeight: WEIGHT_REGULAR,
};

const TEXT_APPROVE: IStyle<string> = {
    ...TEXT_DEFAULT,
    color: VAR_ACCENT,
};

const TEXT_DANGER: IStyle<string> = {
    ...TEXT_DEFAULT,
    color: VAR_SEVERITY_HIGH_FILL,
};

const TEXT_DEFAULT_DISABLED: IStyle<string> = {
    ...TEXT_DEFAULT,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

const TEXT_APPROVE_DISABLED: IStyle<string> = {
    ...TEXT_APPROVE,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

const TEXT_DANGER_DISABLED: IStyle<string> = {
    ...TEXT_DANGER,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

export {
    TEXT_APPROVE,
    TEXT_APPROVE_DISABLED,
    TEXT_DANGER,
    TEXT_DANGER_DISABLED,
    TEXT_DEFAULT,
    TEXT_DEFAULT_DISABLED,
};
