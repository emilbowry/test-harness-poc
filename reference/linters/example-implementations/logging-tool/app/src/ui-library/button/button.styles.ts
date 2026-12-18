import type { IStyle } from "../style/style.interfaces.js";
import {
    COLOR_ACCENT,
    COLOR_SURFACE,
    DISABLED_OPACITY,
    FONT_STACK,
} from "../tokens/tokens.consts.js";

const BUTTON: IStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    minHeight: 40,
    paddingTop: 10,
    paddingRight: 16,
    paddingBottom: 10,
    paddingLeft: 16,
    borderStyle: "none",
    borderRadius: 20,
    backgroundColor: COLOR_ACCENT,
    color: COLOR_SURFACE,
    fontFamily: FONT_STACK,
    fontWeight: 600,
    cursor: "pointer",
};

const BUTTON_DISABLED: IStyle = {
    ...BUTTON,
    cursor: "not-allowed",
    pointerEvents: "none",
    opacity: DISABLED_OPACITY,
};

export { BUTTON, BUTTON_DISABLED };
