import type { IStyle } from "../style/style.interfaces";
import {
    HAIRLINE_PX,
    RADIUS_CARD,
    VAR_BG,
    VAR_BORDER,
    SPACING_SM,
    ZERO_PX,
} from "../tokens/tokens.consts";
import { PANEL_WIDTH, Z_INDEX } from "./dropdown-panel.consts";
import type { TFloatStyle } from "./dropdown-panel.types";

const ANCHOR: IStyle<string> = {
    display: "block",
    height: ZERO_PX,
};

const floatStyle: TFloatStyle = (...pos) => ({
    boxSizing: "border-box",
    position: "fixed",
    top: pos[0],
    left: pos[1],
    minWidth: PANEL_WIDTH,
    backgroundColor: VAR_BG,
    borderStyle: "solid",
    borderWidth: HAIRLINE_PX,
    borderColor: VAR_BORDER,
    borderRadius: RADIUS_CARD,
    padding: SPACING_SM,
    zIndex: Z_INDEX,
    animationName: "dropdown-panel-in",
    animationDuration: "160ms",
    animationTimingFunction: "ease",
});

export { ANCHOR, floatStyle };
