import type { IStyle } from "../style/style.interfaces";
import {
    BODY1_SIZE_PX,
    FONT_STACK,
    HAIRLINE_PX,
    RADIUS_CONTROL_PX,
    SPACING_MD,
    SPACING_SM,
    SPACING_XL,
    SPACING_XS,
    VAR_BG,
    VAR_BORDER,
    VAR_TEXT_PRIMARY,
    ZERO_PX,
} from "../tokens/tokens.consts";
import type { TGrowOf } from "../bar-chart/bar-chart.types";
import { FULL_WIDTH } from "../text-input/text-input.consts";

const PANEL: IStyle<string> = {
    height: FULL_WIDTH,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: SPACING_MD,
    padding: SPACING_XL,
    backgroundColor: VAR_BG,
    borderRightStyle: "solid",
    borderRightWidth: HAIRLINE_PX,
    borderRightColor: VAR_BORDER,
};

const NAV_LIST: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    gap: SPACING_XS,
};

const NAV_ITEM: IStyle<string> = {
    textAlign: "left",
    backgroundColor: "transparent",
    borderStyle: "none",
    borderRadius: RADIUS_CONTROL_PX,
    cursor: "pointer",
    padding: SPACING_SM,
    color: VAR_TEXT_PRIMARY,
    fontSize: BODY1_SIZE_PX,
    fontFamily: FONT_STACK,
};

const BURGER: IStyle<string> = {
    display: "inline-flex",
    alignItems: "center",
    backgroundColor: "transparent",
    borderStyle: "none",
    cursor: "pointer",
    padding: SPACING_XS,
    color: VAR_TEXT_PRIMARY,
};

const GRIP: IStyle<string> = {
    position: "absolute",
    top: ZERO_PX,
    right: ZERO_PX,
    bottom: ZERO_PX,
    width: SPACING_SM,
    padding: ZERO_PX,
    borderStyle: "none",
    backgroundColor: "transparent",
    cursor: "col-resize",
    touchAction: "none",
};

const GRIP_LEFT: IStyle<string> = {
    position: "absolute",
    top: ZERO_PX,
    left: ZERO_PX,
    bottom: ZERO_PX,
    width: SPACING_SM,
    padding: ZERO_PX,
    borderStyle: "none",
    backgroundColor: "transparent",
    cursor: "col-resize",
    touchAction: "none",
};

const wideOf: TGrowOf = (...args) => ({
    position: "fixed",
    top: ZERO_PX,
    left: ZERO_PX,
    bottom: ZERO_PX,
    minWidth: args[1],
    width: `min(${String(args[0])}px, 60vw)`,
});

export {
    GRIP,
    GRIP_LEFT,
    wideOf, BURGER, NAV_ITEM, NAV_LIST, PANEL };
